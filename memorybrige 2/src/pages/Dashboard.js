import { useState, useEffect, useCallback, useRef } from 'react'
import { MapContainer, TileLayer, Marker, Circle, Popup, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

// Fix leaflet default marker icons
delete L.Icon.Default.prototype._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
})

const API = 'http://localhost:3001'
const DEFAULT_LAT = 16.2345
const DEFAULT_LNG = 80.1234
const DEFAULT_RADIUS = 200

const card = { background: '#16213e', borderRadius: 16, padding: 24, border: '1px solid #1e3a5f', marginBottom: 20 }
const badge = (color, bg) => ({ background: bg, color, borderRadius: 20, padding: '3px 10px', fontSize: 12, fontWeight: 600, display: 'inline-block' })

function RecenterMap({ lat, lng }) {
  const map = useMap()
  useEffect(() => { if (lat && lng) map.setView([lat, lng], 16) }, [lat, lng, map])
  return null
}

function LiveFeed({ patientName, location, safeZoneRadius }) {
  const videoRef = useRef(null)
  const [hasCamera, setHasCamera] = useState(false)
  const [outOfZone, setOutOfZone] = useState(false)

  useEffect(() => {
    navigator.mediaDevices.getUserMedia({ video: true, audio: false })
      .then(stream => {
        if (videoRef.current) { videoRef.current.srcObject = stream; setHasCamera(true) }
      }).catch(() => setHasCamera(false))
  }, [])

  // Simulate out-of-zone detection based on location data
  useEffect(() => {
    if (!location?.current_lat) return
    const lat = location.current_lat
    const lng = location.current_lng
    const centerLat = location.safe_zone_lat || DEFAULT_LAT
    const centerLng = location.safe_zone_lng || DEFAULT_LNG
    const radius = safeZoneRadius || DEFAULT_RADIUS
    const R = 6371000
    const dLat = (lat - centerLat) * Math.PI / 180
    const dLng = (lng - centerLng) * Math.PI / 180
    const a = Math.sin(dLat/2)**2 + Math.cos(centerLat*Math.PI/180) * Math.cos(lat*Math.PI/180) * Math.sin(dLng/2)**2
    const dist = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a))
    setOutOfZone(dist > radius)
  }, [location, safeZoneRadius])

  return (
    <div style={{ position: 'relative', borderRadius: 12, overflow: 'hidden', background: '#0d1b2a', height: 240 }}>
      {hasCamera ? (
        <video ref={videoRef} autoPlay muted playsInline style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      ) : (
        <div style={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
          <div style={{ fontSize: 40 }}>📷</div>
          <div style={{ color: '#4b5563', fontSize: 14 }}>Camera feed from {patientName}'s device</div>
          <div style={{ color: '#374151', fontSize: 12 }}>Connect patient device to enable live view</div>
        </div>
      )}

      {/* Safe zone overlay */}
      <div style={{
        position: 'absolute', top: 12, left: 12, right: 12,
        display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start'
      }}>
        <div style={{
          background: outOfZone ? 'rgba(220,38,38,0.9)' : 'rgba(4,120,87,0.9)',
          borderRadius: 8, padding: '4px 10px', fontSize: 12, fontWeight: 600,
          color: '#fff', backdropFilter: 'blur(4px)'
        }}>
          {outOfZone ? '🔴 Outside Safe Zone' : '🟢 In Safe Zone'}
        </div>
        {hasCamera && (
          <div style={{ background: 'rgba(0,0,0,0.6)', borderRadius: 8, padding: '4px 10px', fontSize: 11, color: '#e0e0f0', backdropFilter: 'blur(4px)' }}>
            ● LIVE
          </div>
        )}
      </div>

      {/* Safe zone boundary indicator on feed */}
      {hasCamera && (
        <div style={{
          position: 'absolute', bottom: 12, left: 12, right: 12,
          background: 'rgba(0,0,0,0.6)', borderRadius: 8, padding: '6px 12px',
          display: 'flex', alignItems: 'center', gap: 8, backdropFilter: 'blur(4px)'
        }}>
          <div style={{ width: 10, height: 10, borderRadius: '50%', border: '2px solid #34d399', background: 'transparent' }} />
          <span style={{ color: '#a0a0c0', fontSize: 11 }}>Safe zone boundary · {safeZoneRadius || DEFAULT_RADIUS}m radius</span>
        </div>
      )}

      {outOfZone && (
        <div style={{
          position: 'absolute', inset: 0, border: '3px solid #ef4444',
          borderRadius: 12, pointerEvents: 'none',
          animation: 'pulse-border 1s ease-in-out infinite alternate'
        }} />
      )}
    </div>
  )
}

export default function Dashboard() {
  const family = JSON.parse(localStorage.getItem('family') || '{}')
  const family_id = localStorage.getItem('family_id') || 'demo'
  const patientName = family.parent_name || 'Ammamma'

  const [alerts, setAlerts] = useState([])
  const [meds, setMeds] = useState([])
  const [meals, setMeals] = useState([])
  const [summary, setSummary] = useState('')
  const [summaryLoading, setSummaryLoading] = useState(false)
  const [location, setLocation] = useState(null)
  const [allClear, setAllClear] = useState(true)
  const [lastUpdate, setLastUpdate] = useState('')

  const safeZoneRadius = DEFAULT_RADIUS
  const patLat = location?.current_lat || DEFAULT_LAT
  const patLng = location?.current_lng || DEFAULT_LNG

  const fetchAll = useCallback(async () => {
    try {
      const [alertsRes, medsRes, mealsRes, locRes] = await Promise.all([
        fetch(`${API}/api/alerts?family_id=${family_id}`),
        fetch(`${API}/api/medication?family_id=${family_id}`),
        fetch(`${API}/api/meals?family_id=${family_id}`),
        fetch(`${API}/api/location?family_id=${family_id}`)
      ])
      const [a, m, ml, l] = await Promise.all([alertsRes.json(), medsRes.json(), mealsRes.json(), locRes.json()])
      setAlerts(Array.isArray(a) ? a : [])
      setMeds(Array.isArray(m) ? m : [])
      setMeals(Array.isArray(ml) ? ml : [])
      setLocation(l)
      setAllClear((Array.isArray(a) ? a.filter(x => !x.seen) : []).length === 0)
      setLastUpdate(new Date().toLocaleTimeString())
    } catch { /* server not running */ }
  }, [family_id])

  useEffect(() => { fetchAll(); const t = setInterval(fetchAll, 15000); return () => clearInterval(t) }, [fetchAll])

  const markSeen = async (id) => {
    await fetch(`${API}/api/alerts/${id}/seen`, { method: 'PATCH' }).catch(() => {})
    fetchAll()
  }

  const generateSummary = async () => {
    setSummaryLoading(true)
    try {
      const res = await fetch(`${API}/api/summary`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ family_id })
      })
      const data = await res.json()
      setSummary(data.summary || 'Summary not available.')
    } catch { setSummary('Could not generate summary — server not connected.') }
    setSummaryLoading(false)
  }

  const unseenCount = alerts.filter(a => !a.seen).length
  const alertIcon = (type) => ({ location: '📍', distress: '🔴', no_movement: '⚠️', missed_medicine: '💊', missed_meal: '🍽️' }[type] || '🔔')
  const medStatus = (m) => {
    if (m.taken) return <span style={badge('#4caf50', '#0d2818')}>✅ Taken {m.logged_at ? new Date(m.logged_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}</span>
    return <span style={badge('#fbbf24', '#2d2000')}>⏳ Pending</span>
  }

  const medicineTimes = (family.medicine_times || '08:00, 14:00, 20:00').split(',').map(t => t.trim())
  const mealTimes = [
    { name: 'Breakfast', time: (family.meal_times || '').split(',')[0]?.trim() || '08:00' },
    { name: 'Lunch', time: (family.meal_times || '').split(',')[1]?.trim() || '13:00' },
    { name: 'Dinner', time: (family.meal_times || '').split(',')[2]?.trim() || '19:00' }
  ]

  const mealsEaten = mealTimes.filter(m => meals.find(ml => ml.meal_type === m.name.toLowerCase() && ml.eaten))
  const moodLabel = unseenCount === 0 ? 'Calm 😌' : unseenCount < 3 ? 'Needs attention 😟' : 'Urgent 🔴'

  return (
    <div style={{ minHeight: '100vh', background: '#0a0a14', fontFamily: 'system-ui', padding: '0 0 100px', color: '#e0e0f0' }}>
      <style>{`
        @keyframes pulse-border { from { opacity: 1; } to { opacity: 0.3; } }
        .leaflet-container { border-radius: 12px; }
      `}</style>

      {/* Header */}
      <div style={{ background: '#0f0f1a', borderBottom: '1px solid #1e3a5f', padding: '16px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ color: '#fff', fontSize: 20, fontWeight: 800 }}>🧠 MemoryBridge</span>
        <span style={{ color: '#6b7280', fontSize: 13 }}>{patientName}'s Dashboard · {lastUpdate || 'loading...'}</span>
      </div>

      {/* Status banner */}
      <div style={{ margin: '16px 20px', padding: '14px 20px', borderRadius: 12, background: allClear ? '#0d2818' : '#2d0a0a', border: `1px solid ${allClear ? '#1a5c2e' : '#7f1d1d'}`, color: allClear ? '#4caf50' : '#f87171', fontWeight: 600, fontSize: 15 }}>
        {allClear ? `✅ All Clear — ${patientName} is safe and on track` : `🔴 Needs Attention — ${unseenCount} unresolved alert${unseenCount !== 1 ? 's' : ''}`}
      </div>

      <div style={{ padding: '0 20px' }}>

        {/* Monitoring Feed */}
        <div style={card}>
          <div style={{ color: '#6b7280', fontSize: 12, fontWeight: 600, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 16 }}>
            📹 Live Monitoring — {patientName}
          </div>
          <LiveFeed patientName={patientName} location={location} safeZoneRadius={safeZoneRadius} />
        </div>

        {/* Map with safe zone + red zone */}
        <div style={card}>
          <div style={{ color: '#6b7280', fontSize: 12, fontWeight: 600, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 16 }}>
            🗺️ Location & Safe Zone
          </div>
          <MapContainer
            center={[patLat, patLng]}
            zoom={16}
            style={{ height: 280, width: '100%' }}
            scrollWheelZoom={false}
          >
            <TileLayer
              attribution='&copy; OpenStreetMap contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <RecenterMap lat={patLat} lng={patLng} />
            {/* Safe zone — green */}
            <Circle
              center={[patLat, patLng]}
              radius={safeZoneRadius}
              pathOptions={{ color: '#34d399', fillColor: '#34d399', fillOpacity: 0.1, weight: 2 }}
            />
            {/* Red zone — outside safe zone boundary */}
            <Circle
              center={[patLat, patLng]}
              radius={safeZoneRadius * 2}
              pathOptions={{ color: '#ef4444', fillColor: '#ef4444', fillOpacity: 0.05, weight: 1, dashArray: '6 4' }}
            />
            {/* Patient marker */}
            <Marker position={[patLat, patLng]}>
              <Popup>{patientName} — last seen here<br/>{location?.current_location_updated_at ? new Date(location.current_location_updated_at).toLocaleTimeString() : 'No data yet'}</Popup>
            </Marker>
          </MapContainer>
          <div style={{ display: 'flex', gap: 20, marginTop: 12, fontSize: 12, color: '#6b7280' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ width: 12, height: 12, borderRadius: '50%', background: '#34d399', display: 'inline-block' }} /> Safe zone ({safeZoneRadius}m)
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ width: 12, height: 12, borderRadius: '50%', background: '#ef4444', display: 'inline-block' }} /> Alert zone (outside)
            </span>
          </div>
        </div>

        {/* Alerts */}
        <div style={card}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
            <div style={{ color: '#6b7280', fontSize: 12, fontWeight: 600, letterSpacing: 1, textTransform: 'uppercase' }}>🔔 Alerts</div>
            {unseenCount > 0 && <span style={{ background: '#7f1d1d', color: '#f87171', borderRadius: 20, padding: '2px 10px', fontSize: 11, fontWeight: 600 }}>{unseenCount} new</span>}
          </div>
          {alerts.length === 0 && <div style={{ color: '#4b5563', fontSize: 14, textAlign: 'center', padding: 20 }}>No alerts today 🎉</div>}
          {alerts.map((a) => (
            <div key={a.id} style={{ borderLeft: `3px solid ${a.seen ? '#374151' : '#f87171'}`, paddingLeft: 14, marginBottom: 16, opacity: a.seen ? 0.6 : 1 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: a.seen ? '#6b7280' : '#f87171' }}>
                    {alertIcon(a.type)} {a.message}
                  </div>
                  <div style={{ fontSize: 12, color: '#4b5563', marginTop: 2 }}>
                    {new Date(a.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </div>
                </div>
                {!a.seen && (
                  <button onClick={() => markSeen(a.id)} style={{ background: 'transparent', border: '1px solid #374151', color: '#6b7280', borderRadius: 6, padding: '3px 10px', fontSize: 11, cursor: 'pointer', whiteSpace: 'nowrap', marginLeft: 12 }}>
                    Mark seen
                  </button>
                )}
              </div>
              {a.tavily_tip && (
                <div style={{ background: '#0f0f1a', borderRadius: 8, padding: '10px 12px', marginTop: 10, fontSize: 13, color: '#fca5a5', lineHeight: 1.5 }}>
                  💡 <strong>Caretaker tip:</strong> {a.tavily_tip.slice(0, 200)}{a.tavily_tip.length > 200 ? '...' : ''}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Medicine tracker */}
        <div style={card}>
          <div style={{ color: '#6b7280', fontSize: 12, fontWeight: 600, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 16 }}>💊 Medicine Today</div>
          {medicineTimes.map((time, i) => {
            const log = meds.find(m => m.scheduled_time === time)
            return (
              <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 0', borderBottom: i < medicineTimes.length - 1 ? '1px solid #1e3a5f' : 'none' }}>
                <span style={{ fontSize: 15, color: '#e0e0f0' }}>{time} — Medicine dose {i + 1}</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  {log ? medStatus(log) : <span style={badge('#fbbf24', '#2d2000')}>⏳ Pending</span>}
                  {!log && (
                    <button onClick={async () => {
                      await fetch(`${API}/api/medication`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ family_id, medicine_name: `Dose ${i+1}`, scheduled_time: time, taken: true }) }).catch(() => {})
                      fetchAll()
                    }} style={{ background: '#0d2818', color: '#4caf50', border: '1px solid #1a5c2e', borderRadius: 6, padding: '4px 10px', fontSize: 12, cursor: 'pointer' }}>
                      Mark taken
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>

        {/* Meals */}
        <div style={card}>
          <div style={{ color: '#6b7280', fontSize: 12, fontWeight: 600, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 16 }}>🍽️ Meals Today</div>
          {mealTimes.map((meal, i) => {
            const log = meals.find(m => m.meal_type === meal.name.toLowerCase())
            return (
              <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 0', borderBottom: i < 2 ? '1px solid #1e3a5f' : 'none' }}>
                <span style={{ fontSize: 15, color: '#e0e0f0' }}>{meal.name} · {meal.time}</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  {log?.eaten ? <span style={badge('#4caf50', '#0d2818')}>✅ Eaten</span> : <span style={badge('#fbbf24', '#2d2000')}>⏳ Pending</span>}
                  {!log && (
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button onClick={async () => {
                        await fetch(`${API}/api/meals`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ family_id, meal_type: meal.name.toLowerCase(), eaten: true }) }).catch(() => {})
                        fetchAll()
                      }} style={{ background: '#0d2818', color: '#4caf50', border: '1px solid #1a5c2e', borderRadius: 6, padding: '4px 10px', fontSize: 12, cursor: 'pointer' }}>Ate</button>
                      <button onClick={async () => {
                        await fetch(`${API}/api/meals`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ family_id, meal_type: meal.name.toLowerCase(), eaten: false }) }).catch(() => {})
                        fetchAll()
                      }} style={{ background: '#2d0a0a', color: '#f87171', border: '1px solid #7f1d1d', borderRadius: 6, padding: '4px 10px', fontSize: 12, cursor: 'pointer' }}>Skipped</button>
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>

        {/* Summary view */}
        <div style={card}>
          <div style={{ color: '#6b7280', fontSize: 12, fontWeight: 600, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 16 }}>📝 Today's Summary</div>

          {/* Quick stats */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginBottom: 20 }}>
            <div style={{ background: '#0d1b2a', borderRadius: 12, padding: 16, textAlign: 'center', border: '1px solid #1e3a5f' }}>
              <div style={{ fontSize: 24, marginBottom: 4 }}>🍽️</div>
              <div style={{ color: '#4caf50', fontSize: 20, fontWeight: 700 }}>{mealsEaten.length}/{mealTimes.length}</div>
              <div style={{ color: '#6b7280', fontSize: 11, marginTop: 2 }}>Meals eaten</div>
            </div>
            <div style={{ background: '#0d1b2a', borderRadius: 12, padding: 16, textAlign: 'center', border: '1px solid #1e3a5f' }}>
              <div style={{ fontSize: 24, marginBottom: 4 }}>💊</div>
              <div style={{ color: meds.filter(m => m.taken).length > 0 ? '#4caf50' : '#fbbf24', fontSize: 20, fontWeight: 700 }}>{meds.filter(m => m.taken).length}/{medicineTimes.length}</div>
              <div style={{ color: '#6b7280', fontSize: 11, marginTop: 2 }}>Meds taken</div>
            </div>
            <div style={{ background: '#0d1b2a', borderRadius: 12, padding: 16, textAlign: 'center', border: '1px solid #1e3a5f' }}>
              <div style={{ fontSize: 24, marginBottom: 4 }}>😌</div>
              <div style={{ color: unseenCount === 0 ? '#4caf50' : '#f87171', fontSize: 14, fontWeight: 700, marginTop: 4 }}>{moodLabel}</div>
              <div style={{ color: '#6b7280', fontSize: 11, marginTop: 2 }}>Mood</div>
            </div>
          </div>

          {/* Meals detail */}
          <div style={{ marginBottom: 16 }}>
            <div style={{ color: '#a0a0c0', fontSize: 13, fontWeight: 600, marginBottom: 8 }}>Meals</div>
            {mealTimes.map((meal, i) => {
              const log = meals.find(m => m.meal_type === meal.name.toLowerCase())
              return (
                <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: '#6b7280', padding: '4px 0', borderBottom: i < 2 ? '1px solid #1a2a40' : 'none' }}>
                  <span>{meal.name}</span>
                  <span style={{ color: log?.eaten ? '#4caf50' : log?.eaten === false ? '#f87171' : '#fbbf24' }}>
                    {log?.eaten ? '✅ Eaten' : log?.eaten === false ? '❌ Skipped' : '⏳ Pending'}
                  </span>
                </div>
              )
            })}
          </div>

          {/* Alerts summary */}
          {alerts.length > 0 && (
            <div style={{ marginBottom: 16 }}>
              <div style={{ color: '#a0a0c0', fontSize: 13, fontWeight: 600, marginBottom: 8 }}>Alerts</div>
              {alerts.slice(0, 3).map((a, i) => (
                <div key={i} style={{ display: 'flex', gap: 8, fontSize: 13, color: a.seen ? '#4b5563' : '#f87171', padding: '4px 0' }}>
                  <span>{alertIcon(a.type)}</span>
                  <span style={{ flex: 1 }}>{a.message}</span>
                  <span style={{ color: '#374151', whiteSpace: 'nowrap' }}>{new Date(a.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                </div>
              ))}
            </div>
          )}

          <button onClick={generateSummary} disabled={summaryLoading} style={{
            background: summaryLoading ? '#374151' : 'linear-gradient(135deg, #6366f1, #8b5cf6)',
            color: '#fff', border: 'none', borderRadius: 10, padding: '12px 24px',
            fontSize: 15, fontWeight: 600, cursor: 'pointer', width: '100%'
          }}>
            {summaryLoading ? 'Generating...' : '✨ Generate AI Summary'}
          </button>
          {summary && (
            <div style={{ background: '#0d0b1e', borderRadius: 12, padding: 16, marginTop: 16, color: '#c4b5fd', fontSize: 15, lineHeight: 1.7 }}>
              {summary}
            </div>
          )}
        </div>

      </div>
    </div>
  )
}
