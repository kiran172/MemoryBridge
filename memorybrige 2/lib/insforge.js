import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.INSFORGE_URL,
  process.env.INSFORGE_API_KEY
)

export default supabase

export const saveFamily = async (data) => {
  const { data: row, error } = await supabase.from('families').insert([data]).select().single()
  if (error) throw error
  return row
}

export const getFamily = async (family_id) => {
  const { data, error } = await supabase.from('families').select('*').eq('id', family_id).single()
  if (error) throw error
  return data
}

export const saveConversation = async (family_id, role, message, confusion_score = 0, distress_score = 0) => {
  const { error } = await supabase.from('conversations').insert([{
    family_id, role, message, confusion_score, distress_score
  }])
  if (error) throw error
}

export const getConversations = async (family_id, limit = 20) => {
  const { data, error } = await supabase
    .from('conversations')
    .select('role, message, created_at')
    .eq('family_id', family_id)
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) throw error
  return (data || []).reverse()
}

export const saveAlert = async (family_id, type, message, tavily_tip = '') => {
  const { data, error } = await supabase.from('alerts').insert([{
    family_id, type, message, tavily_tip
  }]).select().single()
  if (error) throw error
  return data
}

export const getAlerts = async (family_id) => {
  const { data, error } = await supabase
    .from('alerts')
    .select('*')
    .eq('family_id', family_id)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data || []
}

export const markAlertSeen = async (alert_id) => {
  const { error } = await supabase.from('alerts').update({ seen: true }).eq('id', alert_id)
  if (error) throw error
}

export const saveMedicationLog = async (family_id, medicine_name, scheduled_time, taken) => {
  const { error } = await supabase.from('medication_log').insert([{
    family_id, medicine_name, scheduled_time, taken
  }])
  if (error) throw error
}

export const getMedicationLog = async (family_id) => {
  const today = new Date().toISOString().split('T')[0]
  const { data, error } = await supabase
    .from('medication_log')
    .select('*')
    .eq('family_id', family_id)
    .gte('logged_at', today)
    .order('logged_at', { ascending: true })
  if (error) throw error
  return data || []
}

export const saveMealLog = async (family_id, meal_type, eaten) => {
  const { error } = await supabase.from('meal_log').insert([{
    family_id, meal_type, eaten
  }])
  if (error) throw error
}

export const getMealLog = async (family_id) => {
  const today = new Date().toISOString().split('T')[0]
  const { data, error } = await supabase
    .from('meal_log')
    .select('*')
    .eq('family_id', family_id)
    .gte('logged_at', today)
    .order('logged_at', { ascending: true })
  if (error) throw error
  return data || []
}

export const updateLocation = async (family_id, lat, lng) => {
  const { error } = await supabase
    .from('families')
    .update({ current_lat: lat, current_lng: lng, current_location_updated_at: new Date().toISOString() })
    .eq('id', family_id)
  if (error) throw error
}

export const getLocation = async (family_id) => {
  const { data, error } = await supabase
    .from('families')
    .select('current_lat, current_lng, current_location_updated_at, safe_zone_lat, safe_zone_lng, safe_zone_radius_meters')
    .eq('id', family_id)
    .single()
  if (error) throw error
  return data
}
