// Optional bot check (Cloudflare Turnstile). Off unless VITE_TURNSTILE_SITE_KEY is set, so local dev works without it.
const KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY
let token = '', wid = null, loading = null
export const captchaOn = !!KEY
export const captchaToken = () => token
const load = () => loading ||= new Promise((res, rej) => {
  const s = document.createElement('script'); s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
  s.onload = res; s.onerror = rej; document.head.append(s)
})
export async function mountCaptcha() {
  const el = document.getElementById('cap'); token = ''; wid = null
  if (!KEY || !el) return
  try { await load(); wid = window.turnstile.render(el, { sitekey: KEY, callback: t => { token = t }, 'expired-callback': () => { token = '' } }) } catch { el.textContent = 'Bot check could not load. Refresh and try again.' }
}
export function resetCaptcha() { token = ''; try { if (wid !== null) window.turnstile.reset(wid) } catch {} }
