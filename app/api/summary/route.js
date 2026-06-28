import { insforge as supabase } from '@/lib/insforge'

export async function POST(req) {
  const { family_id } = await req.json()

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const { data: conversations, error: convosError } = await supabase
    .from('conversations')
    .select('message, distress_score, confusion_score')
    .eq('family_id', family_id)
    .gte('created_at', today.toISOString())

  const { data: alerts, error: alertsError } = await supabase
    .from('alerts')
    .select('message')
    .eq('family_id', family_id)
    .gte('created_at', today.toISOString())

  if (convosError || alertsError) {
    return Response.json({ error: convosError?.message || alertsError?.message }, { status: 500 })
  }

  const context = `
    Today's conversations:
    ${conversations.map(c => `- ${c.message} (Distress: ${c.distress_score}, Confusion: ${c.confusion_score})`).join('\n')}

    Today's alerts:
    ${alerts.map(a => `- ${a.message}`).join('\n')}
  `

  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.INSFORGE_GATEWAY_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: 'anthropic/claude-haiku',
      messages: [
        {
          role: 'system',
          content: 'You are a helpful assistant that summarizes the day for a caregiver of a dementia patient. Provide a one-paragraph summary in plain English.'
        },
        {
          role: 'user',
          content: `Please summarize the following information about the patient's day:\n\n${context}`
        }
      ]
    })
  })

  const aiData = await res.json()
  const summary = aiData.choices[0].message.content

  return Response.json({ summary })
}
