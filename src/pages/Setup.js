import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

const API = 'http://localhost:3001'

const inputStyle = {
  width: '100%', background: '#16213e', border: '1px solid #2d4a7a',
  color: '#e0e0f0', borderRadius: 10, padding: '12px 16px',
  fontSize: 16, boxSizing: 'border-box', fontFamily: 'system-ui',
  outline: 'none', resize: 'vertical'
}

function Field({ label, textarea, ...props }) {
  return (
    <div style={{ marginBottom: 20 }}>
      <label style={{ display: 'block', color: '#c4b5fd', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>{label}</label>
      {textarea ? <textarea {...props} rows={3} style={inputStyle} /> : <input {...props} style={inputStyle} />}
    </div>
  )
}

export default function Setup() {
  const navigate = useNavigate()
  const [loading, setLoading] = useState(false)
  const [form, setForm] = useState({
    parent_name: 'Ammamma', child_name: 'Kiran', city: 'Narasaraopet, Andhra Pradesh',
    caretaker_name: 'Lakshmi', call_schedule: 'Sunday evenings',
    daily_routine: 'Morning prayer 7am, Breakfast 8am, Lunch 1pm, Evening walk 5pm, Dinner 7pm',
    memories: 'Family trip to Tirupati, Kiran\'s swimming competitions, making sweets on festivals',
    confusion_triggers: 'Asks where she is, asks about deceased relatives, forgets meals',
    illness: '',
    medicine_times: '08:00, 14:00, 20:00', meal_times: '08:00, 13:00, 19:00',
  })

  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }))

  const submit = async () => {
    setLoading(true)
    try {
      const res = await fetch(`${API}/api/setup`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form)
      })
      const data = await res.json()
      if (data.family_id) {
        localStorage.setItem('family_id', data.family_id)
        localStorage.setItem('family', JSON.stringify(data.family))
        navigate('/dashboard')
      } else alert(data.error || 'Setup failed')
    } catch {
      localStorage.setItem('family_id', 'demo')
      localStorage.setItem('family', JSON.stringify(form))
      navigate('/dashboard')
    }
    setLoading(false)
  }

  return (
    <div style={{ minHeight: '100vh', background: 'linear-gradient(135deg, #0f0f1a 0%, #1a1a3e 100%)', padding: '40px 20px 100px', fontFamily: 'system-ui' }}>
      <div style={{ maxWidth: 600, margin: '0 auto' }}>
        <div style={{ textAlign: 'center', marginBottom: 40 }}>
          <div style={{ fontSize: 48 }}>🧠</div>
          <h1 style={{ color: '#fff', fontSize: 32, fontWeight: 800, margin: '8px 0 0' }}>MemoryBridge</h1>
          <p style={{ color: '#a0a0c0', fontSize: 16, marginTop: 8 }}>Set up care for your loved one</p>
        </div>
        <div style={{ background: 'rgba(255,255,255,0.04)', borderRadius: 20, padding: '32px 28px', border: '1px solid #1e3a5f' }}>
          <h2 style={{ color: '#e0e0f0', fontSize: 16, fontWeight: 700, marginTop: 0 }}>👨‍👩‍👧 Family Details</h2>
          <Field label="Patient's Name *" value={form.parent_name} onChange={set('parent_name')} placeholder="e.g. Ammamma" />
          <Field label="Your Name *" value={form.child_name} onChange={set('child_name')} placeholder="Family Member Name" />
          <Field label="City Where Patient Lives" value={form.city} onChange={set('city')} placeholder="e.g. Narasaraopet, Andhra Pradesh" />
          <Field label="Caretaker Name" value={form.caretaker_name} onChange={set('caretaker_name')} placeholder="e.g. Lakshmi" />
          <Field label="Your Call Schedule" value={form.call_schedule} onChange={set('call_schedule')} placeholder="e.g. Sunday evenings" />

          <h2 style={{ color: '#e0e0f0', fontSize: 16, fontWeight: 700, marginTop: 28 }}>🧠 Memory & Routine</h2>
          <Field label="Daily Routine" textarea value={form.daily_routine} onChange={set('daily_routine')} />
          <Field label="Important Memories & Stories" textarea value={form.memories} onChange={set('memories')} />
          <Field label="Known Confusion Triggers" textarea value={form.confusion_triggers} onChange={set('confusion_triggers')} />

          <h2 style={{ color: '#e0e0f0', fontSize: 16, fontWeight: 700, marginTop: 28 }}>🏥 Health Information</h2>
          <Field label="Illness / Medical Conditions" textarea value={form.illness} onChange={set('illness')} placeholder="e.g. Dementia (early stage), Type 2 Diabetes, Hypertension..." />

          <h2 style={{ color: '#e0e0f0', fontSize: 16, fontWeight: 700, marginTop: 28 }}>⏰ Reminders</h2>
          <Field label="Medicine Times (HH:MM, comma separated)" value={form.medicine_times} onChange={set('medicine_times')} placeholder="08:00, 14:00, 20:00" />
          <Field label="Meal Times (HH:MM, comma separated)" value={form.meal_times} onChange={set('meal_times')} placeholder="08:00, 13:00, 19:00" />

          <button onClick={submit} disabled={loading} style={{
            marginTop: 24, width: '100%', padding: 18,
            background: loading ? '#374151' : 'linear-gradient(135deg, #7c3aed, #4f46e5)',
            color: '#fff', border: 'none', borderRadius: 14, fontSize: 18,
            fontWeight: 700, cursor: 'pointer', boxShadow: '0 8px 30px rgba(124,58,237,0.3)'
          }}>
            {loading ? 'Setting up...' : 'Set Up Care →'}
          </button>
        </div>
      </div>
    </div>
  )
}
