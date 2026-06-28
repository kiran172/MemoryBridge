export const searchYouCom = async (query) => {
  const res = await fetch(
    `https://api.ydc-index.io/search?query=${encodeURIComponent(query)}`,
    { headers: { 'X-API-Key': process.env.YOU_API_KEY } }
  )
  const data = await res.json()
  return data.hits?.[0]?.snippets?.[0] || ''
}