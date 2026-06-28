import { insforge as supabase } from '@/lib/insforge'

export async function GET(req) {
  const { searchParams } = new URL(req.url)
  const family_id = searchParams.get('family_id')

  const { data, error } = await supabase
    .from('families')
    .select('*')
    .eq('id', family_id)
    .single()

  if (error) {
    return Response.json({ error: error.message }, { status: 500 })
  }

  return Response.json(data)
}
