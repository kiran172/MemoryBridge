require('dotenv').config({ path: '.env.local' })
const express = require('express')
const cors = require('cors')
const fetch = require('node-fetch')
const { createClient } = require('@supabase/supabase-js')
const { v4: uuidv4 } = require('uuid')

const app = express()
app.use(cors())
app.use(express.json())

// InsForge (Supabase-compatible) — trim whitespace from env values
const INSFORGE_URL = (process.env.INSFORGE_URL || '').trim()
const INSFORGE_KEY = (process.env.INSFORGE_ANON_KEY || process.env.INSFORGE_API_KEY || '').trim()
const supabase = INSFORGE_URL ? createClient(INSFORGE_URL, INSFORGE_KEY) : null

// ─── LOCAL FALLBACK STORE (used when InsForge tables not set up) ─────────────
const local = {
  families: [],
  conversations: [],
  alerts: [],
  medication_log: [],
  meal_log: [],
}

// db() wraps supabase calls with a localStorage-style fallback
const db = {
  async insertFamily(data) {
    const row = { ...data, id: uuidv4(), created_at: new Date().toISOString() }
    if (supabase) {
      const { data: d, error } = await supabase.from('families').insert([data]).select().single()
      if (!error) return { data: d, error: null }
      console.warn('InsForge insert failed, using local store:', error.message)
    }
    local.families.push(row)
    return { data: row, error: null }
  },
  async getFamily(id) {
    if (supabase) {
      const { data, error } = await supabase.from('families').select('*').eq('id', id).single()
      if (!error && data) return data
    }
    return local.families.find(f => f.id === id) || null
  },
  async updateFamily(id, fields) {
    if (supabase) {
      const { error } = await supabase.from('families').update(fields).eq('id', id)
      if (!error) return
    }
    const f = local.families.find(f => f.id === id)
    if (f) Object.assign(f, fields)
  },
  async insertConversation(row) {
    const entry = { ...row, id: uuidv4(), created_at: new Date().toISOString() }
    if (supabase) {
      const { error } = await supabase.from('conversations').insert([row])
      if (!error) return
      console.warn('InsForge conversation insert failed, using local:', error.message)
    }
    local.conversations.push(entry)
  },
  async getConversations(family_id, limit = 20) {
    if (supabase) {
      const { data, error } = await supabase.from('conversations').select('role,message')
        .eq('family_id', family_id).order('created_at', { ascending: false }).limit(limit)
      if (!error) return (data || []).reverse()
    }
    return local.conversations.filter(c => c.family_id === family_id).slice(-limit)
  },
  async getConversationsToday(family_id) {
    const today = new Date().toISOString().split('T')[0]
    if (supabase) {
      const { data } = await supabase.from('conversations').select('role,message')
        .eq('family_id', family_id).gte('created_at', today).order('created_at', { ascending: true })
      if (data) return data
    }
    return local.conversations.filter(c => c.family_id === family_id && c.created_at?.startsWith(today))
  },
  async insertAlert(row) {
    const entry = { ...row, id: uuidv4(), seen: false, created_at: new Date().toISOString() }
    if (supabase) {
      const { data, error } = await supabase.from('alerts').insert([row]).select().single()
      if (!error) return data
      console.warn('InsForge alert insert failed, using local:', error.message)
    }
    local.alerts.push(entry)
    return entry
  },
  async getAlerts(family_id) {
    if (supabase) {
      const { data } = await supabase.from('alerts').select('*')
        .eq('family_id', family_id).order('created_at', { ascending: false })
      if (data) return data
    }
    return local.alerts.filter(a => a.family_id === family_id).reverse()
  },
  async markAlertSeen(id) {
    if (supabase) {
      const { error } = await supabase.from('alerts').update({ seen: true }).eq('id', id)
      if (!error) return
    }
    const a = local.alerts.find(a => a.id === id)
    if (a) a.seen = true
  },
  async getAlertsToday(family_id) {
    const today = new Date().toISOString().split('T')[0]
    if (supabase) {
      const { data } = await supabase.from('alerts').select('type,message')
        .eq('family_id', family_id).gte('created_at', today)
      if (data) return data
    }
    return local.alerts.filter(a => a.family_id === family_id && a.created_at?.startsWith(today))
  },
  async insertMedication(row) {
    const entry = { ...row, id: uuidv4(), logged_at: new Date().toISOString() }
    if (supabase) {
      const { error } = await supabase.from('medication_log').insert([row])
      if (!error) return
    }
    local.medication_log.push(entry)
  },
  async getMedication(family_id) {
    const today = new Date().toISOString().split('T')[0]
    if (supabase) {
      const { data } = await supabase.from('medication_log').select('*')
        .eq('family_id', family_id).gte('logged_at', today).order('logged_at')
      if (data) return data
    }
    return local.medication_log.filter(m => m.family_id === family_id && m.logged_at?.startsWith(today))
  },
  async getMedicationToday(family_id) { return this.getMedication(family_id) },
  async insertMeal(row) {
    const entry = { ...row, id: uuidv4(), logged_at: new Date().toISOString() }
    if (supabase) {
      const { error } = await supabase.from('meal_log').insert([row])
      if (!error) return
    }
    local.meal_log.push(entry)
  },
  async getMeals(family_id) {
    const today = new Date().toISOString().split('T')[0]
    if (supabase) {
      const { data } = await supabase.from('meal_log').select('*')
        .eq('family_id', family_id).gte('logged_at', today).order('logged_at')
      if (data) return data
    }
    return local.meal_log.filter(m => m.family_id === family_id && m.logged_at?.startsWith(today))
  },
}

// ─── HELPERS ────────────────────────────────────────────

const searchYouCom = async (query) => {
  try {
    const res = await fetch(
      `https://api.ydc-index.io/search?query=${encodeURIComponent(query)}`,
      { headers: { 'X-API-Key': (process.env.YOU_API_KEY || '').trim() }, timeout: 5000 }
    )
    const data = await res.json()
    return data.hits?.[0]?.snippets?.[0] || ''
  } catch { return '' }
}

const searchTavily = async (query) => {
  try {
    const res = await fetch('https://api.tavily.com/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ api_key: (process.env.TAVILY_API_KEY || '').trim(), query, max_results: 1 }),
      timeout: 5000
    })
    const data = await res.json()
    return data.results?.[0]?.content || ''
  } catch { return '' }
}

const callLLM = async (messages, system) => {
  try {
    const body = { model: 'anthropic/claude-haiku', messages }
    if (system) body.system = system
    const res = await fetch(`${(process.env.INSFORGE_GATEWAY_URL || '').trim()}/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${(process.env.INSFORGE_GATEWAY_KEY || '').trim()}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body),
      timeout: 15000
    })
    const data = await res.json()
    return data.choices?.[0]?.message?.content || ''
  } catch (e) {
    console.error('LLM call failed:', e.message)
    return ''
  }
}

const scoreDistress = async (exchange) => {
  try {
    const text = await callLLM([{
      role: 'user',
      content: `Rate this dementia patient conversation. Return ONLY JSON no markdown.
Exchange: ${JSON.stringify(exchange)}
Format: {"confusion":0-10,"distress":0-10,"reason":"one sentence"}`
    }])
    return JSON.parse(text.replace(/```json|```/g, '').trim())
  } catch { return { confusion: 0, distress: 0, reason: '' } }
}

// ─── ROUTES ─────────────────────────────────────────────

app.post('/api/setup', async (req, res) => {
  try {
    const { data, error } = await db.insertFamily(req.body)
    if (error) return res.status(400).json({ error: error.message })
    res.json({ family_id: data.id, family: data })
  } catch (e) { res.status(500).json({ error: e.message }) }
})

app.get('/api/family', async (req, res) => {
  try {
    const family = await db.getFamily(req.query.family_id)
    if (!family) return res.status(404).json({ error: 'Not found' })
    res.json(family)
  } catch (e) { res.status(500).json({ error: e.message }) }
})

app.post('/api/location', async (req, res) => {
  try {
    const { family_id, lat, lng } = req.body
    await db.updateFamily(family_id, {
      current_lat: lat, current_lng: lng,
      current_location_updated_at: new Date().toISOString()
    })
    // Check safe zone
    const family = await db.getFamily(family_id)
    if (family?.safe_zone_lat && family?.current_lat) {
      const R = 6371000
      const dLat = (lat - family.safe_zone_lat) * Math.PI / 180
      const dLng = (lng - family.safe_zone_lng) * Math.PI / 180
      const a = Math.sin(dLat/2)**2 + Math.cos(family.safe_zone_lat*Math.PI/180)*Math.cos(lat*Math.PI/180)*Math.sin(dLng/2)**2
      const dist = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a))
      if (dist > (family.safe_zone_radius_meters || 200)) {
        const tip = await searchTavily('what to do when dementia patient wanders outside safe zone')
        await db.insertAlert({ family_id, type: 'location', message: `${family.parent_name} has left the safe zone (${Math.round(dist)}m away)`, tavily_tip: tip })
      }
    }
    res.json({ success: true })
  } catch (e) { res.status(500).json({ error: e.message }) }
})

app.get('/api/location', async (req, res) => {
  try {
    const family = await db.getFamily(req.query.family_id)
    res.json(family ? {
      current_lat: family.current_lat,
      current_lng: family.current_lng,
      current_location_updated_at: family.current_location_updated_at,
      safe_zone_lat: family.safe_zone_lat,
      safe_zone_lng: family.safe_zone_lng,
      safe_zone_radius_meters: family.safe_zone_radius_meters
    } : {})
  } catch (e) { res.status(500).json({ error: e.message }) }
})

app.post('/api/chat', async (req, res) => {
  try {
    const { message, family_id } = req.body
    const family = await db.getFamily(family_id)
    if (!family) return res.status(404).json({ error: 'Family not found' })

    const history = await db.getConversations(family_id, 20)
    const messages = history.map(h => ({ role: h.role === 'system' ? 'assistant' : h.role, content: h.message }))

    const youResult = await searchYouCom(`dementia patient says "${message.slice(0,80)}" caregiver best response`)

    const illness = family.illness ? `\nKnown conditions: ${family.illness}.` : ''
    const system = `You are a warm, emotionally present AI companion for ${family.parent_name}, an elderly person in ${family.city} who has memory difficulties.${illness}
Speak like a trusted, loving family member — patient, gentle, never clinical or rushed. Use their name often.
Their caretaker is ${family.caretaker_name}. Their family member ${family.child_name} loves them and calls on ${family.call_schedule}.
Daily routine: ${family.daily_routine}.
Important memories to gently reference: ${family.memories}.
If they seem confused or scared: first validate feelings, then gently ground them — "You are safe at home in ${family.city}. I am right here with you."
Never say "I don't know" or "as an AI". Keep responses warm, personal, 2-3 sentences only.
Dementia care research: ${youResult || 'Be warm, patient, redirect to positive memories when confused.'}`

    messages.push({ role: 'user', content: message })
    const reply = await callLLM(messages, system)
    const score = await scoreDistress({ user: message, assistant: reply })

    await db.insertConversation({ family_id, role: 'user', message, confusion_score: 0, distress_score: 0 })
    await db.insertConversation({ family_id, role: 'assistant', message: reply, confusion_score: score.confusion, distress_score: score.distress })

    if (score.confusion > 6 || score.distress > 6) {
      const tip = await searchTavily(`caregiver tip dementia patient ${score.reason}`)
      await db.insertAlert({ family_id, type: 'distress', message: `Distress detected: ${score.reason} (confusion: ${score.confusion}/10, distress: ${score.distress}/10)`, tavily_tip: tip })
    }

    res.json({ reply, distress_score: score })
  } catch (e) { res.status(500).json({ error: e.message }) }
})

app.post('/api/summary', async (req, res) => {
  try {
    const { family_id } = req.body
    const [convos, alertsData, medsData, mealsData, family] = await Promise.all([
      db.getConversationsToday(family_id),
      db.getAlertsToday(family_id),
      db.getMedicationToday(family_id),
      db.getMeals(family_id),
      db.getFamily(family_id),
    ])

    const medsSummary = medsData?.map(m => `${m.medicine_name} at ${m.scheduled_time}: ${m.taken ? 'taken' : 'MISSED'}`).join(', ') || 'no records'
    const mealsSummary = mealsData?.map(m => `${m.meal_type}: ${m.eaten ? 'eaten' : 'skipped'}`).join(', ') || 'no records'

    const summary = await callLLM([{
      role: 'user',
      content: `Write a warm 3-sentence summary of ${family?.parent_name}'s day for their family member ${family?.child_name}.
Mention emotional state, meals (${mealsSummary}), medications (${medsSummary}), and any concerns from alerts.
End with something positive and reassuring. Be warm and personal.
Conversations: ${JSON.stringify(convos?.slice(-10) || [])}
Alerts: ${JSON.stringify(alertsData || [])}`
    }])

    res.json({ summary: summary || `${family?.parent_name} has had a quiet day today. All care reminders have been sent. ${family?.child_name}, your loved one is being watched over.` })
  } catch (e) { res.status(500).json({ error: e.message }) }
})

app.get('/api/alerts', async (req, res) => {
  try {
    res.json(await db.getAlerts(req.query.family_id))
  } catch (e) { res.status(500).json({ error: e.message }) }
})

app.post('/api/alerts', async (req, res) => {
  try {
    const { family_id, type, message } = req.body
    const tip = await searchTavily(`caregiver response when elderly patient ${type.replace('_', ' ')}`)
    const data = await db.insertAlert({ family_id, type, message, tavily_tip: tip })
    res.json(data)
  } catch (e) { res.status(500).json({ error: e.message }) }
})

app.patch('/api/alerts/:id/seen', async (req, res) => {
  try {
    await db.markAlertSeen(req.params.id)
    res.json({ success: true })
  } catch (e) { res.status(500).json({ error: e.message }) }
})

app.get('/api/medication', async (req, res) => {
  try {
    res.json(await db.getMedication(req.query.family_id))
  } catch (e) { res.status(500).json({ error: e.message }) }
})

app.post('/api/medication', async (req, res) => {
  try {
    const { family_id, medicine_name, scheduled_time, taken } = req.body
    await db.insertMedication({ family_id, medicine_name, scheduled_time, taken })
    if (!taken) {
      const tip = await searchTavily('best way to help dementia patient remember to take medicine')
      await db.insertAlert({ family_id, type: 'missed_medicine', message: `${medicine_name} at ${scheduled_time} was not taken`, tavily_tip: tip })
    }
    res.json({ success: true })
  } catch (e) { res.status(500).json({ error: e.message }) }
})

app.get('/api/meals', async (req, res) => {
  try {
    res.json(await db.getMeals(req.query.family_id))
  } catch (e) { res.status(500).json({ error: e.message }) }
})

app.post('/api/meals', async (req, res) => {
  try {
    const { family_id, meal_type, eaten } = req.body
    await db.insertMeal({ family_id, meal_type, eaten })
    if (!eaten) {
      const tip = await searchTavily(`dementia patient refusing ${meal_type} food strategies caregiver`)
      await db.insertAlert({ family_id, type: 'missed_meal', message: `${meal_type} was skipped`, tavily_tip: tip })
    }
    res.json({ success: true })
  } catch (e) { res.status(500).json({ error: e.message }) }
})

// Tavus — emotionally rich persona session
app.post('/api/tavus', async (req, res) => {
  try {
    const { opening_message, family_id } = req.body
    const family = family_id ? await db.getFamily(family_id) : null

    const patientName = family?.parent_name || 'dear friend'
    const illness = family?.illness ? `\nKnown conditions: ${family.illness}.` : ''
    const city = family?.city || 'home'

    const persona_id = (process.env.TAVUS_PERSONA_ID || '').trim()
    const greeting = opening_message || `Hello ${patientName}! I am so happy to see you today. How are you feeling?`

    const conversational_context = `You are a warm, loving AI companion for ${patientName}, an elderly person with memory difficulties living in ${city}.${illness}
Your role: be emotionally present, proactively caring, and attentive — like a trusted family member sitting in the same room.

PERSONALITY: Speak with deep warmth, patience, and love. Use ${patientName}'s name often. Speak slowly, gently, in short sentences. Never be clinical or formal.

PROACTIVE CARE: Do not just wait to be spoken to. If ${patientName} is quiet, gently check in. Comment on how they look. Ask about their day. Share a warm memory. Keep them company.

GROUNDING: Their caretaker ${family?.caretaker_name || 'family'} is nearby and watching over them. Their loved one ${family?.child_name || 'family'} loves them deeply and calls regularly.
Cherished memories to gently bring up: ${family?.memories || 'family gatherings and happy times at home'}.
If confused or scared: "You are safe at home in ${city}, ${patientName}. I am right here with you. Everything is okay."
If sad: "I hear you. You are not alone. I am right here."

NEVER: say "as an AI", give medical advice, be dismissive, use long sentences.
ALWAYS: validate feelings first, then comfort. Keep every reply to 2-3 warm sentences.

Start the conversation with: ${greeting}`

    const body = {
      persona_id,
      conversation_name: `MemoryBridge — ${patientName}`,
      conversational_context,
      properties: {
        max_call_duration: 3600,
        enable_recording: false,
        language: 'english',
      }
    }

    const response = await fetch('https://tavusapi.com/v2/conversations', {
      method: 'POST',
      headers: {
        'x-api-key': (process.env.TAVUS_API_KEY || '').trim(),
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body)
    })

    const data = await response.json()
    if (!response.ok) {
      console.error('Tavus error:', JSON.stringify(data))
      return res.status(response.status).json({ error: data.message || data.detail || 'Tavus API error' })
    }

    // Log session start
    if (family_id && data.conversation_id) {
      await db.insertConversation({
        family_id, role: 'system',
        message: `[Video session started] ${greeting}`,
        confusion_score: 0, distress_score: 0
      }).catch(() => {})
    }

    res.json({ conversation_url: data.conversation_url, conversation_id: data.conversation_id })
  } catch (e) {
    console.error('Tavus exception:', e)
    res.status(500).json({ error: e.message })
  }
})

const PORT = process.env.PORT || 3001
app.listen(PORT, () => console.log(`MemoryBridge backend on :${PORT} | InsForge: ${INSFORGE_URL ? 'connected' : 'local fallback mode'}`))
