# MemoryBridge — Project Context for Trae

## What We Are Building

A 24/7 AI companion for elderly parents with dementia/memory loss, built for NRI families where children live abroad and parents live alone or with a caretaker back home. Two domains: one for the patient and caretaker, one for the child abroad.

---

## Team Split

| Person | Owns |
|---|---|
| Teammate 1 | InsForge DB tables + all API route shells |
| Teammate 2 | Camera motion detection + fall alert component |
| Teammate 3 | UI/UX for both domains (parent + dashboard) |
| Kiran (you) | You.com integration, Tavily integration, agent core `/api/chat`, Tavus video, connecting everything |

**Sync at 2pm. Demo dry run at 4:30pm. Submit by 5pm.**

---

## Core Features

### 1. Melodious Reminder System
- Scheduled reminders for medicine and meals
- Soft YouTube audio tune plays first to catch attention gently
- Web Speech API speaks the reminder aloud after 5 seconds
- Large warm reminder card shown on screen
- Child sets reminder schedule during onboarding

### 2. AI Companion Conversation
- Parent speaks in English via mic
- Web Speech API captures voice, converts to text
- Agent responds using family context + You.com grounded dementia care research
- Response spoken aloud via Web Speech API
- Every conversation saved to InsForge DB
- Last 20 exchanges retrieved and injected into every new conversation (persistent memory)
- AI never says "I don't remember" — always has full context

### 3. Tavus Video Face (Key Feature)
- Child records a 2-minute video of themselves
- Tavus clones their face and voice into an AI avatar
- Patient sees and talks to their child's face on screen
- Makes the patient feel their child is present
- Initiated from child dashboard or runs on schedule

### 4. Family Photo Slideshow
- Child uploads family photos during onboarding
- Stored in InsForge Storage
- Shown as rotating slideshow when parent screen is idle (5+ min no activity)
- Each photo has a caption written by the child
- AI occasionally speaks the caption aloud softly

### 5. Movement Detection + Safety Alert
- Phone/tablet camera runs silently in background
- Pixel difference comparison every 10 seconds between frames
- If no movement for 10 consecutive checks (10 minutes) → fire alert
- Alert written to InsForge DB
- Child dashboard shows alert instantly
- Movement resumes → alert auto-resolved
- Camera never stored, never uploaded, 100% local processing

### 6. Medication Tracking
- Caretaker marks medicine as given/not given
- If missed → alert fires → You.com searches best approach for missed medicine reminder
- Child dashboard shows medication history per day

### 7. Meal Tracking
- Caretaker marks meals as eaten/skipped
- If skipped → You.com searches dementia patient food refusal strategies
- Tavily fetches caretaker tip → shown on dashboard

### 8. Child Dashboard (Real-time)
- Live status: last movement time, current mood score
- Medication tracker: taken / missed / pending per day
- Meal tracker: ate / skipped per meal
- Alert feed with Tavily caretaker tips attached
- Memory moments: positive things parent said today
- Daily AI summary paragraph
- Button to start Tavus video call with parent

---

## Tech Stack — Exact Usage

| Tool | Exactly Used For |
|---|---|
| Next.js | All pages and API routes, keeps API keys server-side |
| InsForge DB | Tables: families, conversations, alerts, reminders, medication_log, meal_log |
| InsForge Model Gateway | All LLM calls via OpenRouter endpoint |
| InsForge Storage | Family photos uploaded by child |
| You.com API | Grounds every agent response + medication tip + meal tip in real dementia research |
| Tavily | Fetches caretaker tip when any alert fires |
| Tavus | AI video avatar with child's face shown to patient |
| Web Speech API | Voice input from parent, voice output of AI responses and reminders |
| Web Audio + YouTube embed | Melodious tune before every reminder |
| getUserMedia + Canvas | Camera feed, local motion detection frame comparison |
| AgentOS | Traces every agent step, shown live during demo |
| Replit | Public deployment, phone accesses parent domain via URL |

---

## File Structure

```
memorybrige/
├── app/
│   ├── setup/
│   │   └── page.jsx            ← onboarding: family details, reminders, photo upload
│   ├── parent/
│   │   └── page.jsx            ← patient + caretaker domain
│   ├── dashboard/
│   │   └── page.jsx            ← child domain
│   └── api/
│       ├── chat/
│       │   └── route.js        ← agent core (Kiran owns)
│       ├── alerts/
│       │   └── route.js        ← alert writer + reader (Kiran owns)
│       ├── summary/
│       │   └── route.js        ← daily summary generator
│       ├── reminders/
│       │   └── route.js        ← reminder scheduler
│       ├── medication/
│       │   └── route.js        ← log medicine taken/missed
│       ├── meals/
│       │   └── route.js        ← log meal eaten/skipped
│       └── tavus/
│           └── route.js        ← create Tavus conversation session (Kiran owns)
├── components/
│   ├── MotionDetector.jsx      ← Teammate 2 owns
│   ├── ReminderCard.jsx        ← reminder UI card
│   ├── PhotoSlideshow.jsx      ← family photo slideshow
│   └── TavusEmbed.jsx          ← Tavus video embed
├── lib/
│   ├── insforge.js             ← DB + storage client (Teammate 1 owns)
│   ├── youcom.js               ← You.com search wrapper (Kiran owns)
│   ├── tavily.js               ← Tavily search wrapper (Kiran owns)
│   └── detector.js             ← distress scorer (Kiran owns)
├── .env.local                  ← shared via WhatsApp, never push to GitHub
└── package.json
```

---

## Database Tables (InsForge SQL Editor)

```sql
create table families (
  id uuid default gen_random_uuid() primary key,
  parent_name text,
  child_name text,
  city text,
  caretaker_name text,
  call_schedule text,
  daily_routine text,
  memories text,
  confusion_triggers text,
  medicine_times text,
  meal_times text,
  created_at timestamp default now()
);

create table conversations (
  id uuid default gen_random_uuid() primary key,
  family_id uuid references families(id),
  role text,
  message text,
  confusion_score int default 0,
  distress_score int default 0,
  created_at timestamp default now()
);

create table alerts (
  id uuid default gen_random_uuid() primary key,
  family_id uuid references families(id),
  type text,
  message text,
  tavily_tip text,
  seen boolean default false,
  created_at timestamp default now()
);

create table reminders (
  id uuid default gen_random_uuid() primary key,
  family_id uuid references families(id),
  type text,
  time text,
  message text,
  created_at timestamp default now()
);

create table medication_log (
  id uuid default gen_random_uuid() primary key,
  family_id uuid references families(id),
  medicine_name text,
  scheduled_time text,
  taken boolean default false,
  logged_at timestamp default now()
);

create table meal_log (
  id uuid default gen_random_uuid() primary key,
  family_id uuid references families(id),
  meal_type text,
  eaten boolean default false,
  logged_at timestamp default now()
);
```

---

## Environment Variables (.env.local)

```
INSFORGE_URL=xxx
INSFORGE_API_KEY=xxx
INSFORGE_ANON_KEY=xxx
INSFORGE_GATEWAY_URL=https://openrouter.ai/api/v1
INSFORGE_GATEWAY_KEY=sk-or-v1-xxx
YOU_API_KEY=xxx
TAVILY_API_KEY=xxx
TAVUS_API_KEY=xxx
```

---

## Kiran's Files to Build

### lib/youcom.js

```javascript
export const searchYouCom = async (query) => {
  const res = await fetch(
    `https://api.ydc-index.io/search?query=${encodeURIComponent(query)}`,
    { headers: { 'X-API-Key': process.env.YOU_API_KEY } }
  )
  const data = await res.json()
  return data.hits?.[0]?.snippets?.[0] || ''
}
```

### lib/tavily.js

```javascript
export const searchTavily = async (query) => {
  const res = await fetch('https://api.tavily.com/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      api_key: process.env.TAVILY_API_KEY,
      query,
      max_results: 1
    })
  })
  const data = await res.json()
  return data.results?.[0]?.content || ''
}
```

### lib/detector.js

```javascript
export const scoreDistress = async (exchange, gatewayKey) => {
  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${gatewayKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: 'anthropic/claude-haiku',
      messages: [{
        role: 'user',
        content: `Rate this conversation exchange for an elderly dementia patient.
Return ONLY valid JSON, no explanation.
Exchange: ${JSON.stringify(exchange)}
Format: {"confusion": 0-10, "distress": 0-10, "reason": "one sentence"}`
      }]
    })
  })
  const data = await res.json()
  try {
    return JSON.parse(data.choices[0].message.content)
  } catch {
    return { confusion: 0, distress: 0, reason: 'parse error' }
  }
}
```

### app/api/chat/route.js

```javascript
import { searchYouCom } from '@/lib/youcom'
import { searchTavily } from '@/lib/tavily'
import { scoreDistress } from '@/lib/detector'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.INSFORGE_URL,
  process.env.INSFORGE_API_KEY
)

export async function POST(req) {
  const { message, family_id } = await req.json()

  // 1. Get family context
  const { data: family } = await supabase
    .from('families')
    .select('*')
    .eq('id', family_id)
    .single()

  // 2. Get last 20 conversations
  const { data: history } = await supabase
    .from('conversations')
    .select('role, message')
    .eq('family_id', family_id)
    .order('created_at', { ascending: false })
    .limit(20)

  // 3. You.com search
  const youResult = await searchYouCom(
    `dementia patient says "${message}" caregiver best response`
  )

  // 4. Build system prompt
  const systemPrompt = `You are a warm, patient companion for ${family.parent_name}, 
an elderly person in ${family.city} with memory difficulties.
Speak in English. Use their name often. Be gentle and reassuring.
Their caretaker is ${family.caretaker_name}.
Their child ${family.child_name} calls on ${family.call_schedule}.
Daily routine: ${family.daily_routine}.
Important memories: ${family.memories}.
Never say "I don't remember". Never mention you are an AI.
Always speak like a trusted family friend.

Dementia care guidance for this situation:
${youResult}`

  // 5. Call InsForge model gateway
  const messages = [
    ...(history || []).reverse().map(h => ({ role: h.role, content: h.message })),
    { role: 'user', content: message }
  ]

  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.INSFORGE_GATEWAY_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: 'anthropic/claude-haiku',
      messages,
      system: systemPrompt
    })
  })

  const aiData = await res.json()
  const reply = aiData.choices[0].message.content

  // 6. Score distress
  const score = await scoreDistress({ user: message, assistant: reply },
    process.env.INSFORGE_GATEWAY_KEY)

  // 7. Save conversation
  await supabase.from('conversations').insert([
    { family_id, role: 'user', message },
    { family_id, role: 'assistant', message: reply,
      confusion_score: score.confusion, distress_score: score.distress }
  ])

  // 8. Fire alert if distress high
  if (score.confusion > 6 || score.distress > 6) {
    const tip = await searchTavily(
      `caregiver tip when dementia patient ${score.reason}`
    )
    await supabase.from('alerts').insert([{
      family_id,
      type: 'distress',
      message: `${score.reason} (confusion: ${score.confusion}, distress: ${score.distress})`,
      tavily_tip: tip
    }])
  }

  return Response.json({ reply })
}
```

### app/api/tavus/route.js

```javascript
export async function POST(req) {
  const { replica_id } = await req.json()

  const res = await fetch('https://tavusapi.com/v2/conversations', {
    method: 'POST',
    headers: {
      'x-api-key': process.env.TAVUS_API_KEY,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      replica_id,
      conversation_name: 'MemoryBridge Family Call'
    })
  })

  const data = await res.json()
  return Response.json({ conversation_url: data.conversation_url })
}
```

---

## Motion Detection (Teammate 2 reference)

```javascript
// components/MotionDetector.jsx
const videoRef = useRef(null)
const canvasRef = useRef(null)
const noMovementCount = useRef(0)
const prevFrameData = useRef(null)
const THRESHOLD = 15
const ALERT_COUNT = 60 // 60 × 10s = 10 minutes

useEffect(() => {
  navigator.mediaDevices.getUserMedia({ video: true })
    .then(stream => { videoRef.current.srcObject = stream })
  const interval = setInterval(checkMotion, 10000)
  return () => clearInterval(interval)
}, [])

const checkMotion = () => {
  const canvas = canvasRef.current
  const ctx = canvas.getContext('2d')
  ctx.drawImage(videoRef.current, 0, 0, 320, 240)
  const currentFrame = ctx.getImageData(0, 0, 320, 240)
  if (prevFrameData.current) {
    let diff = 0
    for (let i = 0; i < currentFrame.data.length; i += 4) {
      diff += Math.abs(currentFrame.data[i] - prevFrameData.current[i])
    }
    const avgDiff = diff / (320 * 240)
    if (avgDiff < THRESHOLD) {
      noMovementCount.current += 1
      if (noMovementCount.current >= ALERT_COUNT) {
        fireAlert()
        noMovementCount.current = 0
      }
    } else {
      noMovementCount.current = 0
    }
  }
  prevFrameData.current = currentFrame.data
}
```

---

## You.com Usage — 3 Places

| Where | Query pattern | Why |
|---|---|---|
| `/api/chat` | `dementia patient says "[message]" caregiver best response` | Grounds every AI reply in real clinical guidance |
| `/api/medication` | `best way to remind dementia patient missed medicine` | Tips when medicine is skipped |
| `/api/meals` | `dementia patient refusing food strategies caregiver` | Tips when meal is skipped |

---

## Demo Script (2 minutes)

1. Open `/setup` — fill Ammamma, city Narasaraopet, caretaker Lakshmi, child Kiran
2. Set medicine reminder for demo time (set 2 minutes from now)
3. Open `/parent` on phone — show warm fullscreen UI
4. Wait — tune plays, voice says "Time to take your heart medicine"
5. Speak to AI — "I miss my family"
6. AI responds warmly, references a family memory, grounded by You.com
7. Show Tavus video — child's face appears on screen
8. Cover camera — no movement alert fires
9. Switch to dashboard on laptop — show alert with Tavily tip
10. Show medication log, meal log, daily summary
11. Pull up AgentOS traces in second tab

---

## Pitch (Memorize)

"20 million NRI families have an aging parent back home with dementia. They hire a caretaker, but the parent is lonely and confused. The child can't be there — wrong timezone, wrong country.

MemoryBridge is a 24/7 AI companion that reminds, remembers, and reassures. It tracks medicine, meals, and movement. And when the parent misses their child — they see their face.

I built this because this problem is real. And no product solves it for NRI families.

We used You.com to ground every AI response in real dementia care research. InsForge as our agent gateway and memory store. Tavus to clone the child's face. AgentOS to trace every agent step."

---

## Hour Plan

| Time | Who | What |
|---|---|---|
| 11:00 | All | Clone repo, npm install, paste .env.local |
| 11:15 | Kiran | Write youcom.js, tavily.js, detector.js |
| 11:15 | T1 | Run SQL in InsForge, write insforge.js |
| 11:15 | T2 | Build MotionDetector.jsx |
| 11:15 | T3 | Build parent/page.jsx and dashboard/page.jsx shells |
| 12:00 | Kiran | Write /api/chat/route.js |
| 12:30 | Kiran | Write /api/alerts, /api/medication, /api/meals |
| 13:00 | Kiran | Tavus integration /api/tavus + TavusEmbed.jsx |
| 14:00 | All | Integration sync — connect all pieces |
| 15:00 | All | Fix broken connections |
| 16:00 | All | Full demo dry run |
| 16:30 | All | Polish |
| 17:00 | Kiran | Submit |
