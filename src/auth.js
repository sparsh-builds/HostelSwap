import { supabase } from './supabase.js'
// Password flow: signUp (ek baar email code se confirm) -> signInWithPassword (har baar bina mail ke)
const ok = ({ error }) => { if (error) throw error }
export const signIn = async (email, password) => ok(await supabase.auth.signInWithPassword({ email, password }))
export const signUp = async (email, password) => ok(await supabase.auth.signUp({ email, password }))
export const verifyCode = async (email, token, type) => ok(await supabase.auth.verifyOtp({ email, token, type }))   // type: 'signup' ya 'recovery'
export const forgot = async email => ok(await supabase.auth.resetPasswordForEmail(email))
export const setPassword = async password => ok(await supabase.auth.updateUser({ password }))
export const logout = () => supabase.auth.signOut()
