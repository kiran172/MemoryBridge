import { createClient } from '@supabase/supabase-js'
import { searchTavily } from '@/lib/tavily'
import { searchYouCom } from '@/lib/youcom'

const supabase = createClient(
  process.env.INSFORGE_URL,
  process.env.INSFORGE_API_KEY
)

export async function GET(req) {
  const { searchParams } = new URL(req.url)
  const family_id = searchParams.get('family_id')

  const { data, error } = await supabase
    .from('meal_log')
    .select('*')
    .eq('family_id', family_id)
    .order('logged_at', { ascending: false })

  if (error) {
    return Response.json({ error: error.message }, { status: 500 })
  }

  return Response.json(data)
}

export async function POST(req) {
  const { family_id, meal_type, eaten } = await req.json()

  const { data, error } = await supabase
    .from('meal_log')
    .insert([{ family_id, meal_type, eaten }])

  if (error) {
    return Response.json({ error: error.message }, { status: 500 })
  }

  if (!eaten) {
    const youResult = await searchYouCom('dementia patient refusing food strategies caregiver')
    const tip = await searchTavily(`dementia patient refusing food strategies caregiver: ${youResult}`)
    await supabase.from('alerts').insert([{
      family_id,
      type: 'meal_skipped',
      message: `Skipped meal: ${meal_type}`,
      tavily_tip: tip
    }])
  }

  return Response.json({ success: true })
}
