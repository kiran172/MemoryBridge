import { insforge as supabase } from '@/lib/insforge'

export async function POST(req) {
  const body = await req.json()

  const { data, error } = await supabase
    .from('families')
    .insert([body])
    .select()

  if (error) {
    return Response.json({ error: error.message }, { status: 500 })
  }

  return Response.json(data[0])
}
