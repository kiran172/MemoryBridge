export const searchYouCom = async (query) => {
  try {
    const res = await fetch(
      `https://api.ydc-index.io/search?query=${encodeURIComponent(query)}`,
      { headers: { 'X-API-Key': process.env.YOU_API_KEY } }
    )
    if (!res.ok) return ''
    const data = await res.json()
    return data.hits?.[0]?.snippets?.[0] || ''
  } catch {
    return ''
  }
}
