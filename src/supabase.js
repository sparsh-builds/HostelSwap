import { createClient } from '@supabase/supabase-js'
// anon key public hoti hai (browser mein dikhti hai). Asli suraksha database ke RLS rules se aati hai.
export const supabase = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY)
