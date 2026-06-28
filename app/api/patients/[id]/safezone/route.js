import { insforge as supabase } from '@/lib/insforge'

export async function PATCH(req, { params }) {
  const { id } = params
  const { lat, lng, radiusMeters } = await req.json()

  const { data, error } = await supabase
    .from('families')
    .update({ safe_zone_lat: lat, safe_zone_lng: lng, safe_zone_radius_meters: radiusMeters })
    .eq('id', id)

  if (error) {
    return Response.json({ error: error.message }, { status: 500 })
  }

  return Response.json({ success: true })
}
