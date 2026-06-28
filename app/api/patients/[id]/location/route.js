import { insforge as supabase } from '@/lib/insforge'

export async function GET(req, { params }) {
  const { id } = params

  const { data, error } = await supabase
    .from('families')
    .select('current_lat, current_lng, current_location_updated_at')
    .eq('id', id)
    .single()

  if (error) {
    return Response.json({ error: error.message }, { status: 500 })
  }

  return Response.json(data)
}

export async function POST(req, { params }) {
  const { id } = params
  const { lat, lng } = await req.json()

  const { data, error } = await supabase
    .from('families')
    .update({ current_lat: lat, current_lng: lng, current_location_updated_at: new Date().toISOString() })
    .eq('id', id)

  if (error) {
    return Response.json({ error: error.message }, { status: 500 })
  }

  // Check if outside safe zone
  const { data: family, error: familyError } = await supabase
    .from('families')
    .select('safe_zone_lat, safe_zone_lng, safe_zone_radius_meters')
    .eq('id', id)
    .single()

  if (familyError) {
    return Response.json({ error: familyError.message }, { status: 500 })
  }

  const distance = getDistanceFromLatLonInMeters(lat, lng, family.safe_zone_lat, family.safe_zone_lng)

  if (distance > family.safe_zone_radius_meters) {
    await supabase.from('alerts').insert([{
      family_id: id,
      type: 'location',
      message: 'Patient has left the safe zone'
    }])
  }

  return Response.json({ success: true })
}

function getDistanceFromLatLonInMeters(lat1, lon1, lat2, lon2) {
  const R = 6371e3 // metres
  const φ1 = lat1 * Math.PI/180 // φ, λ in radians
  const φ2 = lat2 * Math.PI/180
  const Δφ = (lat2-lat1) * Math.PI/180
  const Δλ = (lon2-lon1) * Math.PI/180

  const a = Math.sin(Δφ/2) * Math.sin(Δφ/2) +
          Math.cos(φ1) * Math.cos(φ2) *
          Math.sin(Δλ/2) * Math.sin(Δλ/2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a))

  return R * c // in metres
}
