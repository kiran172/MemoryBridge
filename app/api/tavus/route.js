export async function POST(req) {
  const { replic_id } = await req.json()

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