# MemoryBridge

24/7 AI companion for elderly parents with dementia — built for NRI families.

## Live Demo
**[Click to experience and play with Memory Bridge](https://MemoryBridgeKiranOguri.replit.app)]**

## Setup

### 1. Run SQL schema in InsForge
Go to InsForge → Memory_Bridge project → SQL Editor → paste `schema.sql` → Run

### 2. Fill .env.local
```
INSFORGE_URL=your-insforge-project-url
INSFORGE_API_KEY=your-insforge-api-key
INSFORGE_ANON_KEY=your-insforge-anon-key
INSFORGE_GATEWAY_URL=https://openrouter.ai/api/v1
INSFORGE_GATEWAY_KEY=sk-or-v1-your-key
YOU_API_KEY=your-youcom-api-key
TAVILY_API_KEY=your-tavily-api-key
TAVUS_API_KEY=your-tavus-api-key
TAVUS_PERSONA_ID=your-tavus-persona-id
NEXT_PUBLIC_TAVUS_PERSONA_ID=your-tavus-persona-id
```

### 3. Run backend (Terminal 1)
```bash
node server/index.js
```

### 4. Run frontend (Terminal 2)
```bash
npm start
```

### 5. Open in browser
- Setup: http://localhost:3000/setup
- Patient view (open on phone): http://localhost:3000/parent
- Dashboard: http://localhost:3000/dashboard

## Tech Stack
- **InsForge** — DB (families, conversations, alerts, medication, meals) + model gateway (OpenRouter → claude-haiku)
- **You.com** — Real-time dementia care research grounding on every AI response
- **Tavily** — Caretaker tips fetched when any alert fires
- **Tavus** — AI video avatar with child's face for patient companion
- **Web Speech API** — Voice input + output on patient screen
- **getUserMedia + Canvas** — Silent motion detection, local only, no data leaves device
- **Geolocation API** — Location tracking vs safe zone

## Demo flow
1. Open /setup, fill Ammamma's details, set medicine reminder 2 min from now
2. Open /parent on phone browser
3. Reminder fires — tune plays, voice speaks
4. Talk to AI — "I miss my family"
5. Tap "See Kiran" — Tavus video opens
6. Walk phone outside safe zone — dashboard goes red
7. Open /dashboard on laptop — see alerts, meds, summary
