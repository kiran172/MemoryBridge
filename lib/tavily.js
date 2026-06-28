export const searchTavily = async (query) => {
  try {
    const res = await fetch('https://api.tavily.com/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        api_key: process.env.TAVILY_API_KEY,
        query,
        max_results: 1
      })
    })
    if (!res.ok) return ''
    const data = await res.json()
    return data.results?.[0]?.content || ''
  } catch {
    return ''
  }
}
