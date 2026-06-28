import { useState, useEffect, useRef, useCallback } from 'react'

const API = 'http://localhost:3001'

export default function Parent() {
  const family = JSON.parse(localStorage.getItem('family') || '{"parent_name":"Ammamma","child_name":"Kiran","city":"Narasaraopet","medicine_times":"08:00,14:00,20:00","meal_times":"08:00,13:00,19:00","memories":"Family trip to Tirupati"}')
  const family_id = localStorage.getItem('family_id') || 'demo'
  const patientName = family.parent_name || 'Ammamma'

  const [tavusUrl, setTavusUrl] = useState('')
  const [tavusLoading, setTavusLoading] = useState(true)
  const [tavusError, setTavusError] = useState('')
  const [motionActive, setMotionActive] = useState(false)
  const [tuneActive, setTuneActive] = useState(false)
  const [time, setTime] = useState('')
  const [date, setDate] = useState('')

  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const prevFrameRef = useRef(null)
  const noMovementCountRef = useRef(0)
  const firedRemindersRef = useRef(new Set())
  const lastMotionTimeRef = useRef(Date.now())
  const connectedRef = useRef(false)

  // Clock
  useEffect(() => {
    const tick = () => {
      const now = new Date()
      setTime(now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }))
      setDate(now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }))
    }
    tick()
    const t = setInterval(tick, 1000)
    return () => clearInterval(t)
  }, [])

  // Connect to Tavus ONCE — never restart mid-session
  useEffect(() => {
    if (connectedRef.current) return
    connectedRef.current = true

    const connect = async () => {
      setTavusLoading(true)
      setTavusError('')
      try {
        const res = await fetch(`${API}/api/tavus`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            family_id,
            opening_message: `Hello ${patientName}! I am so happy to see you today. How are you feeling?`
          })
        })
        const data = await res.json()
        if (data.conversation_url) {
          setTavusUrl(data.conversation_url)
        } else {
          setTavusError(data.error || 'Companion unavailable right now')
        }
      } catch {
        setTavusError('Could not reach server')
      }
      setTavusLoading(false)
    }

    connect()
  }, [family_id, patientName])

  // Reminders — log to backend and play audio only, never touch the Tavus session
  const fireReminder = useCallback((message, type) => {
    if (type === 'medicine' || type === 'meal') {
      setTuneActive(true)
      setTimeout(() => setTuneActive(false), 6000)
    }
    fetch(`${API}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: `[SYSTEM: ${type}] ${message}`, family_id })
    }).catch(() => {})
  }, [family_id])

  // Time-based reminders
  useEffect(() => {
    const check = () => {
      const now = new Date()
      const hh = now.getHours()
      const mm = now.getMinutes()
      const hhmm = `${String(hh).padStart(2,'0')}:${String(mm).padStart(2,'0')}`

      const meds = (family.medicine_times || '').split(',').map(t => t.trim()).filter(Boolean)
      meds.forEach(t => {
        const k = `${hhmm}-med-${t}`
        if (t === hhmm && !firedRemindersRef.current.has(k)) {
          firedRemindersRef.current.add(k)
          fireReminder(`${patientName}, it is time for your medicine!`, 'medicine')
          fetch(`${API}/api/medication`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ family_id, medicine_name: 'Daily medicine', scheduled_time: t, taken: false })
          }).catch(() => {})
        }
      })

      const meals = (family.meal_times || '').split(',').map(t => t.trim()).filter(Boolean)
      const mealNames = ['breakfast', 'lunch', 'dinner']
      meals.forEach((t, i) => {
        const k = `${hhmm}-meal-${t}`
        if (t === hhmm && !firedRemindersRef.current.has(k)) {
          firedRemindersRef.current.add(k)
          fireReminder(`${patientName}, it is ${mealNames[i] || 'meal'} time!`, 'meal')
        }
      })
    }
    const interval = setInterval(check, 30000)
    check()
    return () => clearInterval(interval)
  }, [family, family_id, patientName, fireReminder])

  // Camera motion detection — alerts only, no Tavus interaction
  useEffect(() => {
    navigator.mediaDevices.getUserMedia({ video: true, audio: false })
      .then(stream => {
        if (videoRef.current) { videoRef.current.srcObject = stream; setMotionActive(true) }
      }).catch(() => setMotionActive(false))

    const interval = setInterval(() => {
      if (!videoRef.current || !canvasRef.current) return
      const ctx = canvasRef.current.getContext('2d')
      ctx.drawImage(videoRef.current, 0, 0, 160, 120)
      const frame = ctx.getImageData(0, 0, 160, 120)
      if (prevFrameRef.current) {
        let diff = 0
        for (let i = 0; i < frame.data.length; i += 4)
          diff += Math.abs(frame.data[i] - prevFrameRef.current[i])
        const avg = diff / (160 * 120)
        if (avg > 12) {
          lastMotionTimeRef.current = Date.now()
          noMovementCountRef.current = 0
        } else {
          noMovementCountRef.current += 1
          if (noMovementCountRef.current === 60) {
            fetch(`${API}/api/alerts`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ family_id, type: 'no_movement', message: `No movement near ${patientName} for 20 minutes` })
            }).catch(() => {})
            noMovementCountRef.current = 0
          }
        }
      }
      prevFrameRef.current = frame.data.slice()
    }, 10000)
    return () => clearInterval(interval)
  }, [family_id, patientName])

  // Location tracking
  useEffect(() => {
    if (!navigator.geolocation) return
    const watcher = navigator.geolocation.watchPosition(
      pos => fetch(`${API}/api/location`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ family_id, lat: pos.coords.latitude, lng: pos.coords.longitude })
      }).catch(() => {}),
      () => {},
      { enableHighAccuracy: true, timeout: 15000 }
    )
    return () => navigator.geolocation.clearWatch(watcher)
  }, [family_id])

  return (
    <div style={{ position: 'fixed', inset: 0, background: '#000', overflow: 'hidden', fontFamily: 'system-ui' }}>

      {/* Hidden: motion detection camera */}
      <video ref={videoRef} autoPlay muted playsInline style={{ display: 'none' }} />
      <canvas ref={canvasRef} width={160} height={120} style={{ display: 'none' }} />

      {/* Hidden: reminder tune */}
      {tuneActive && (
        <iframe
          src="https://www.youtube.com/embed/3n3d0DjubV0?autoplay=1&mute=0"
          style={{ display: 'none' }}
          title="reminder"
          allow="autoplay"
        />
      )}

      {/* Loading screen */}
      {tavusLoading && (
        <div style={{
          position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center',
          background: 'linear-gradient(135deg, #0f0f1a, #1a1a3e)'
        }}>
          <div style={{ fontSize: 72, marginBottom: 24 }}>🌸</div>
          <div style={{ color: '#fff', fontSize: 26, fontWeight: 700, marginBottom: 12 }}>
            Starting your companion...
          </div>
          <div style={{ color: '#a0a0c0', fontSize: 16 }}>Please wait a moment, {patientName}</div>
          <div style={{
            marginTop: 36, width: 48, height: 48,
            border: '4px solid #7c3aed', borderTopColor: 'transparent',
            borderRadius: '50%', animation: 'spin 1s linear infinite'
          }} />
        </div>
      )}

      {/* Tavus video companion — fullscreen, stays connected */}
      {tavusUrl && !tavusLoading && (
        <iframe
          key={tavusUrl}
          src={tavusUrl}
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 'none' }}
          allow="camera; microphone; autoplay; display-capture"
          title="AI Companion"
        />
      )}

      {/* Error screen — shown only when Tavus fails, no chat fallback */}
      {!tavusLoading && tavusError && (
        <div style={{
          position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center',
          background: 'linear-gradient(135deg, #0f0f1a, #1a1a3e)', padding: 40
        }}>
          <div style={{ fontSize: 64, marginBottom: 20 }}>💙</div>
          <div style={{ color: '#fff', fontSize: 24, fontWeight: 700, textAlign: 'center', marginBottom: 12 }}>
            {patientName}, your companion will be right with you
          </div>
          <div style={{ color: '#a0a0c0', fontSize: 16, textAlign: 'center', maxWidth: 360, lineHeight: 1.6 }}>
            We are getting things ready. Please sit comfortably — your family is watching over you.
          </div>
          <div style={{ marginTop: 24, color: '#6b7280', fontSize: 13 }}>{time} · {date}</div>
        </div>
      )}

      {/* Clock overlay on active Tavus session */}
      {tavusUrl && !tavusLoading && (
        <div style={{
          position: 'absolute', top: 0, left: 0, right: 0, pointerEvents: 'none',
          background: 'linear-gradient(to bottom, rgba(0,0,0,0.55) 0%, transparent 100%)',
          padding: '14px 22px',
          display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start'
        }}>
          <div>
            <div style={{ color: '#fff', fontSize: 26, fontWeight: 700, textShadow: '0 2px 8px rgba(0,0,0,0.8)' }}>{time}</div>
            <div style={{ color: 'rgba(255,255,255,0.75)', fontSize: 13, marginTop: 2, textShadow: '0 1px 4px rgba(0,0,0,0.8)' }}>{date}</div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <div style={{ width: 8, height: 8, borderRadius: '50%', background: motionActive ? '#4caf50' : '#6b7280' }} />
            <div style={{ color: 'rgba(255,255,255,0.6)', fontSize: 12, textShadow: '0 1px 4px rgba(0,0,0,0.8)' }}>
              {motionActive ? 'Monitoring' : 'Camera off'}
            </div>
          </div>
        </div>
      )}

      {/* Reminder toast */}
      {tuneActive && (
        <div style={{
          position: 'absolute', bottom: 40, left: '50%', transform: 'translateX(-50%)',
          background: 'rgba(0,0,0,0.8)', backdropFilter: 'blur(12px)',
          borderRadius: 50, padding: '14px 32px',
          color: '#fbbf24', fontSize: 18, fontWeight: 600,
          display: 'flex', alignItems: 'center', gap: 10,
          boxShadow: '0 4px 24px rgba(0,0,0,0.4)'
        }}>
          🎵 Reminder
        </div>
      )}

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  )
}
