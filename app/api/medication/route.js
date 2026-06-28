import { createClient } from '@supabase/supabase-js'
import { searchYouCom } from '@/lib/youcom'

const supabase = createClient(
  process.env.INSFORGE_URL,
  process.env.INSFORGE_API_KEY
)

export async function GET(req) {
  const { searchParams } = new URL(req.url)
  const family_id = searchParams.get('family_id')

  const { data, error } = await supabase
    .from('medication_log')
    .select('*')
    .eq('family_id', family_id)
    .order('scheduled_time', { ascending: false })

  if (error) {
    return Response.json({ error: error.message }, { status: 500 })
  }

  return Response.json(data)
}

export async function POST(req) {
  const { family_id, medicine_name, scheduled_time, taken } = await req.json()

  const { data, error } = await supabase
    .from('medication_log')
    .insert([{ family_id, medicine_name, scheduled_time, taken }])

  if (error) {
    return Response.json({ error: error.message }, { status: 500 })
  }

  if (!taken) {
    const tip = await searchYouCom('best way to remind dementia patient missed medicine')
    await supabase.from('alerts').insert([{
      family_id,
      type: 'medication_missed',
      message: `Missed medicine: ${medicine_name}`,
      tavily_tip: tip
    }])
  }

  return Response.json({ success: true })
}
