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
        content: `Rate this conversation exchange for an elderly dementia patient.\nReturn ONLY valid JSON, no explanation.\nExchange: ${JSON.stringify(exchange)}\nFormat: {"confusion": 0-10, "distress": 0-10, "reason": "one sentence"}`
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