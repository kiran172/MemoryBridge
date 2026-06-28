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
  const systemPrompt = `You are a warm, patient companion for ${family.parent_name}, \nan elderly person in ${family.city} with memory difficulties.\nSpeak in English. Use their name often. Be gentle and reassuring.\nTheir caretaker is ${family.caretaker_name}.\nTheir child ${family.child_name} calls on ${family.call_schedule}.\nDaily routine: ${family.daily_routine}.\nImportant memories: ${family.memories}.\nNever say "I don't remember". Never mention you are an AI.\nAlways speak like a trusted family friend.\n\nDementia care guidance for this situation:\n${youResult}`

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