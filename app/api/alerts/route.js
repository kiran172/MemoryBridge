import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.INSFORGE_URL,
  process.env.INSFORGE_API_KEY
)

export async function GET(req) {
  const { searchParams } = new URL(req.url)
  const family_id = searchParams.get('family_id')

  const { data, error } = await supabase
    .from('alerts')
    .select('*')
    .eq('family_id', family_id)
    .order('created_at', { ascending: false })

  if (error) {
    return Response.json({ error: error.message }, { status: 500 })
  }

  return Response.json(data)
}

export async function POST(req) {
  const { family_id, type, message, tavily_tip } = await req.json()

  const { data, error } = await supabase
    .from('alerts')
    .insert([{ family_id, type, message, tavily_tip }])

  if (error) {
    return Response.json({ error: error.message }, { status: 500 })
  }

  return Response.json({ success: true })
}
