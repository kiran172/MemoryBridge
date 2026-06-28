export const scoreDistress = async (exchange) => {
  try {
    const res = await fetch(`${process.env.INSFORGE_GATEWAY_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.INSFORGE_GATEWAY_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'anthropic/claude-haiku',
        messages: [{
          role: 'user',
          content: `Rate this conversation exchange for an elderly dementia patient.
Return ONLY valid JSON, no explanation, no markdown.
Exchange: ${JSON.stringify(exchange)}
Format: {"confusion": 0-10, "distress": 0-10, "reason": "one sentence"}`
        }]
      })
    })
    const data = await res.json()
    const text = data.choices?.[0]?.message?.content || '{}'
    return JSON.parse(text.replace(/```json|```/g, '').trim())
  } catch {
    return { confusion: 0, distress: 0, reason: 'parse error' }
  }
}
