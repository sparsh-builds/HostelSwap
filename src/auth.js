import { supabase } from './supabase.js'
// Password flow: signUp (ek baar email code se confirm) -> signInWithPassword (har baar bina mail ke)
const ok = ({ error }) => { if (error) throw error }
export const signIn = async (email, password, captchaToken) => ok(await supabase.auth.signInWithPassword({ email, password, options: { captchaToken } }))
export const signUp = async (email, password, captchaToken) => ok(await supabase.auth.signUp({ email, password, options: { captchaToken } }))
export const verifyCode = async (email, token, type) => ok(await supabase.auth.verifyOtp({ email, token, type }))   // type: 'signup' ya 'recovery'
export const forgot = async (email, captchaToken) => ok(await supabase.auth.resetPasswordForEmail(email, { captchaToken }))
export const setPassword = async password => ok(await supabase.auth.updateUser({ password }))
// Guest = anonymous account (no email). Used only for Lost & Found; the database fences it in (migration 011).
export const guest = async captchaToken => { const { data, error } = await supabase.auth.signInAnonymously({ options: { captchaToken } }); if (error) throw error; return data.user }
export const logout = () => supabase.auth.signOut()
