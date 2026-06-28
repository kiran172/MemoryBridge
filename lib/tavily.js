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