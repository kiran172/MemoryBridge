import { createClient } from '@supabase/supabase-js'

const insforgeUrl = process.env.INSFORGE_URL
const insforgeApiKey = process.env.INSFORGE_API_KEY

export const insforge = createClient(insforgeUrl, insforgeApiKey)
