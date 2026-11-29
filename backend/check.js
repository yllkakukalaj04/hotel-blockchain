import 'dotenv/config'
import { createClient } from '@supabase/supabase-js'

const url = process.env.SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_KEY
console.log('URL:', url)
console.log('Çelësi: gjatësia', key?.length, '| fillon me', key?.slice(0, 10))

const supabase = createClient(url, key)
const { data, error } = await supabase.from('bookings').select('id, code, tar_id').limit(5)
console.log('Rreshta:', data?.length, '| ID-të:', data?.map((r) => r.id).join(', '))
console.log('Gabim:', error?.message, '| kodi:', error?.code)
