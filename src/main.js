import './style.css'
import { supabase } from './supabase.js'
import * as ui from './ui.js'
import { listItems, createItem, deleteItem, PAGE } from './items.js'
import { signIn, signUp, verifyCode, forgot, setPassword, logout } from './auth.js'

const $ = s => document.querySelector(s)
// STATE: poore app ka data ek jagah. Badlo, phir load()/paint() chalao.
const S = { user: null, items: [], cursor: null, more: false, busy: false, view: 'all', q: '', type: 'all', openId: null, gal: 0, mode: 'login', vtype: 'signup', mail: '' }

function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2400) }
const show = html => { $('#sheet').innerHTML = html; $('#modal').classList.add('open') }
const hide = () => { $('#modal').classList.remove('open'); S.openId = null }
const open = () => S.items.find(i => i.id === S.openId)
function paint() { $('#nav').innerHTML = ui.nav(S); $('#list').innerHTML = ui.cards(S.items); $('#more').hidden = !S.more }

async function load(reset) {
  if (S.busy) return; S.busy = true
  if (reset) { S.items = []; S.cursor = null }
  try {
    const rows = await listItems({ cursor: S.cursor, q: S.q, type: S.type, ownerId: S.view === 'mine' ? S.user?.id : null, loggedIn: !!S.user })
    S.items.push(...rows); S.more = rows.length === PAGE; S.cursor = rows.at(-1)?.created_at ?? S.cursor
  } catch (e) { toast('Items load nahi hue, dobara try karo') }
  S.busy = false; paint()
}

const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms) } }   // har key par nahi, ruk kar search
$('#q').addEventListener('input', debounce(e => { S.q = e.target.value.trim(); load(true) }, 300))
$('#f').addEventListener('change', e => { S.type = e.target.value; load(true) })
document.addEventListener('keydown', e => { if (e.key === 'Escape') hide() })

// EVENT DELEGATION: ek listener, data-act se kaam decide hota hai
document.addEventListener('click', async e => {
  if (e.target.id === 'modal') return hide()
  const b = e.target.closest('[data-act]'); if (!b) return
  const a = b.dataset.act, v = id => $('#' + id).value.trim()
  if (a === 'more') load(false)
  else if (a === 'close') hide()
  else if (a === 'login') { S.mode = 'login'; show(ui.loginForm(S)) }
  else if (a === 'add') S.user ? show(ui.form()) : (S.mode = 'login', show(ui.loginForm(S)))
  else if (a === 'logout') { await logout(); toast('Logout ho gaye') }
  else if (a === 'mine') { S.view = S.view === 'mine' ? 'all' : 'mine'; load(true) }
  else if (a === 'open') { S.openId = b.dataset.id; S.gal = 0; show(ui.detail(open(), S, 0)) }
  else if (a === 'gal') { S.gal = +b.dataset.k; show(ui.detail(open(), S, S.gal)) }
  else if (a === 'mode') { S.mail = $('#em')?.value.trim() || S.mail; S.mode = b.dataset.m; show(ui.loginForm(S)) }
  else if (['signin', 'signup', 'forgot'].includes(a)) {
    S.mail = v('em'); const pw = $('#pw')?.value || ''
    if (!/^\S+@\S+\.\S+$/.test(S.mail)) return toast('Sahi email daalo')
    if (a !== 'forgot' && pw.length < 8) return toast('Password kam se kam 8 akshar ka rakho')
    b.disabled = true
    try {
      if (a === 'signin') { await signIn(S.mail, pw); hide(); toast('Login ho gaye') }
      else { a === 'signup' ? await signUp(S.mail, pw) : await forgot(S.mail); S.vtype = a === 'signup' ? 'signup' : 'recovery'; S.mode = 'verify'; show(ui.loginForm(S)) }
    } catch (err) { toast(a === 'signin' ? 'Email ya password galat hai' : 'Kuch gadbad hui, thodi der baad try karo'); b.disabled = false }
  } else if (a === 'verify') {
    b.disabled = true
    try {
      await verifyCode(S.mail, v('cd'), S.vtype)
      if (S.vtype === 'recovery') { S.mode = 'reset'; show(ui.loginForm(S)) } else { hide(); toast('Account ban gaya, login ho gaye') }
    } catch (err) { toast('Code galat ya purana hai'); b.disabled = false }
  } else if (a === 'setpw') {
    const pw = $('#pw').value; if (pw.length < 8) return toast('Password kam se kam 8 akshar ka rakho'); b.disabled = true
    try { await setPassword(pw); hide(); toast('Password badal gaya') } catch (err) { toast('Password nahi badla, dobara try karo'); b.disabled = false }
  } else if (a === 'del') {
    if (!confirm('Pakka hata dein?')) return; b.disabled = true
    try { if (await deleteItem(open())) { S.items = S.items.filter(i => i.id !== S.openId); hide(); paint(); toast('Listing hata di gayi') } else toast('Sirf owner hata sakta hai') }
    catch (err) { toast('Hata nahi paye, dobara try karo'); b.disabled = false }
  } else if (a === 'create') {
    const ph = [...$('#a_ph').files].slice(0, 4), dc = [...$('#a_dc').files].slice(0, 2), ty = v('a_ty')
    if (v('a_t').length < 2) return toast('Item ka naam likho')
    if (!ph.length) return toast('Kam se kam 1 photo lagao')
    if (v('a_n').length < 2) return toast('Apna naam likho')
    if (!/^\d{10}$/.test(v('a_m'))) return toast('10 digit ka mobile number daalo')
    b.disabled = true; b.textContent = 'Upload ho raha hai...'
    try {
      await createItem(S.user.id, { title: v('a_t'), cat: v('a_c'), type: ty, price: ty === 'free' ? 0 : +v('a_p'), orig: +v('a_o') || 0, cond: v('a_d') || 'Achhi', seller_name: v('a_n'), phone: v('a_m') }, ph, dc)
      hide(); toast('Listing live ho gayi'); load(true)
    } catch (err) { toast(/Limit/.test(err.message) ? 'Max 10 listings ki limit hai' : 'Kuch gadbad hui, dobara try karo'); b.disabled = false; b.textContent = 'List karo' }
  }
})

// Login/logout hote hi apne aap list refresh (phone dikhna/chhupna). Pehli baar bhi yahi chalta hai.
supabase.auth.onAuthStateChange((_ev, session) => { S.user = session?.user ?? null; if (!S.user) S.view = 'all'; load(true) })
