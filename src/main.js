import './style.css'
import { supabase } from './supabase.js'
import * as ui from './ui.js'
import { listItems, createItem, deleteItem, getItem, phones, PAGE } from './items.js'
import { captchaOn, captchaToken, mountCaptcha, resetCaptcha } from './captcha.js'
import { signIn, signUp, verifyCode, forgot, setPassword, logout, guest } from './auth.js'
import * as x from './extras.js'
import * as acct from './account.js'
import * as nd from './needs.js'
import * as lf from './lostfound.js'
import * as chat from './chat.js'
import * as info from './info.js'
import { HOSTELS } from './config.js'
import { SECTIONS } from './sections.js'
import { mountCubes } from './cube.js'

const $ = s => document.querySelector(s)
const showLogin = () => { show(ui.loginForm(S)); if (['login', 'signup', 'forgot', 'guest'].includes(S.mode)) mountCaptcha() }
// STATE: poore app ka data ek jagah. Badlo, phir load()/paint() chalao.
const S = { user: null, items: [], cursor: null, more: false, busy: false, view: 'all', q: '', type: 'all', openId: null, gal: 0, mode: 'login', vtype: 'signup', mail: '', pending: null, extra: null, revealed: new Set(), tab: 'home', menu: false, lf: [], lfk: 'all', lfPick: 'lost', cat: 'all', events: [], notes: [], nq: '', admin: false, saved: new Set(), profile: null, unread: 0, sub: 'ads', board: 'shop', needs: [], myItems: [], savedItems: [], notifs: [], hostel: '', chats: [], chatUnread: 0, pendChat: null, info: 'menu', ih: '', ic: null, times: [], mfDirty: false, iday: new Date().getDay(), mrows: [], crows: [] }

function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2400) }
const show = html => { $('#sheet').innerHTML = html; $('#modal').classList.add('open') }
const hide = () => { $('#modal').classList.remove('open'); S.openId = null; history.replaceState(null, '', location.pathname)
  if (chat.T.c) { chat.stop(); refreshChats() } }   // closing a thread: stop polling, refresh the unread badge and inbox
async function refreshChats() {
  if (!S.user) return
  S.chatUnread = await chat.unreadCount(); $('#nav').innerHTML = ui.nav(S); $('#quick').innerHTML = ui.quick(S)
  if (S.tab === 'me' && S.sub === 'chats') loadMe()
}
const open = () => S.items.find(i => i.id === S.openId) || S.extra
function paint() { $('#quick').innerHTML = ui.quick(S); $('#hf').innerHTML = ui.hostelFilter(S); $('#lfchips').innerHTML = lf.lfChips(S); $('#nav').innerHTML = ui.nav(S); $('#links').innerHTML = ui.links(S); $('#chips').innerHTML = ui.chips(S); $('#mode').innerHTML = nd.modeChips(S); $('#tabs').innerHTML = ui.tabs(S); $('#list').innerHTML = S.busy && !S.items.length ? ui.skeleton() : ui.cards(S.items, S); $('#more').hidden = !S.more
  const w = S.board === 'wanted'   // hero ka text For sale / Wanted ke saath badalta hai
  $('#heroT').innerHTML = w ? 'Need something?<br>Just ask.' : 'Leaving the hostel?<br>Pass it on.'
  $('#heroP').textContent = w ? 'A calculator for exam day, a blazer for an interview. Post what you need and someone nearby can lend it.' : 'List your cooler, books or mattress with photos and a bill. Remove it once it is sold.' }

// SECTION HOOKS: har section ke do kaam. load = data laao, add = bottom bar ka "+" dabane par kaun sa form.
// Naya section = SECTIONS mein entry + index.html mein <section> + yahan ek entry (ADD_A_SECTION.md dekho).
const HOOKS = {
  home: { load: () => { if (S.board === 'wanted') loadNeeds() }, add: () => show(S.board === 'wanted' ? nd.needForm(S.profile || {}) : ui.form(S.profile || {})) },
  events: { load: () => loadEvents(), add: () => S.admin ? show(x.eventForm()) : toast('Only admins and club heads can post events') },
  notes: { load: () => loadNotes(), add: () => show(x.noteForm()) },
  lost: { load: () => loadLF(), add: () => { S.lfPick = 'lost'; show(lf.lfForm(S.profile || {})) } },
  info: { load: () => loadInfo(), add: () => { if (!S.admin) return toast('Only admins can edit this page'); if (S.info === 'menu') openDash(); else show(info.contactForm()) } },
  me: { load: () => loadMe(), add: () => show(ui.form(S.profile || {})) }
}

async function load(reset) {
  if (S.busy) return; S.busy = true
  if (reset) { S.items = []; S.cursor = null; paint() }
  try {
    const rows = await listItems({ cursor: S.cursor, q: S.q, type: S.type, cat: S.cat, hostel: S.hostel, ownerId: S.view === 'mine' ? S.user?.id : null })
    S.items.push(...rows); S.more = rows.length === PAGE; S.cursor = rows.at(-1)?.created_at ?? S.cursor
  } catch (e) { toast('Could not load items. Please try again.') }
  S.busy = false; paint(); resume()
}

const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms) } }   // har key par nahi, ruk kar search
$('#q').addEventListener('input', debounce(e => { S.q = e.target.value.trim(); load(true) }, 300))
$('#nq').addEventListener('input', debounce(e => { S.nq = e.target.value.trim(); loadNotes() }, 300))
document.addEventListener('change', e => { if (e.target.id === 'a_ph') $('#prev').innerHTML = [...e.target.files].slice(0, 4).map(f => `<img src="${URL.createObjectURL(f)}" alt="">`).join('') })
document.addEventListener('change', e => {
  const id = e.target.id
  if (id === 'hf') { S.hostel = e.target.value; load(true) }
  else if (id === 'ih') { S.ih = e.target.value; paintInfo() }
  else if (id === 'ic') { S.ic = e.target.value; paintInfo() }
  else if ((e.target.name === 'mf_hs' || e.target.name === 'mf_ds') && !S.mfDirty) info.fillMenuForm(S)
})
document.addEventListener('input', e => { if (/^mf_(breakfast|lunch|snacks|dinner)$/.test(e.target.id)) S.mfDirty = true })
document.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && e.target.id === 'cm') { e.preventDefault(); $('[data-act=send]')?.click() } })
document.addEventListener('keydown', e => { if (e.key === 'Escape') { S.pending = null; S.pendChat = null; if (S.menu) { S.menu = false; paint() } hide() } })

// EVENT DELEGATION: ek listener, data-act se kaam decide hota hai
document.addEventListener('click', async e => {
  if (e.target.id === 'modal') { S.pending = null; S.pendChat = null; return hide() }
  const b = e.target.closest('[data-act]')
  if (S.menu && b?.dataset.act !== 'menu') { S.menu = false; paint() }   // any other click closes the account menu
  if (!b) return
  const a = b.dataset.act, v = id => $('#' + id).value.trim()
  if (a === 'more') load(false)
  else if (a === 'close') { S.pending = null; S.pendChat = null; hide() }
  else if (a === 'login') { S.mode = 'login'; showLogin() }
  else if (a === 'add') add()
  else if (a === 'logout') { if (isGuest() && !confirm('Log out of this guest account? A guest account cannot be logged back in, so you would lose your Lost & Found posts and chats.')) return; await logout(); S.revealed.clear(); phones.clear(); S.menu = false; hide(); toast('Logged out') }
  else if (a === 'mine') { S.view = S.view === 'mine' ? 'all' : 'mine'; S.tab = 'home'; S.board = 'shop'; hide(); showTab(); load(true) }
  else if (a === 'open') { S.openId = b.dataset.id; S.gal = 0; show(ui.detail(open(), S, 0)); history.replaceState(null, '', '#item=' + S.openId) }
  else if (a === 'tab') { const t = b.dataset.t; if (t === 'wanted') { S.tab = 'home'; S.board = 'wanted' } else { S.tab = t; if (t === 'home') S.board = 'shop' } showTab() }
  else if (a === 'tpl') { $('#d_t').value = b.dataset.t; $('#d_k').value = 'borrow' }
  else if (a === 'board') { S.board = b.dataset.v; $('#shop').hidden = S.board !== 'shop'; $('#wanted').hidden = S.board !== 'wanted'; paint(); if (S.board === 'wanted') loadNeeds() }
  else if (a === 'delneed') { if (!confirm('Remove this request?')) return
    try { toast(await nd.delNeed(b.dataset.id) ? 'Request removed' : 'Not allowed'); loadNeeds() } catch (err) { toast('Could not remove it') } }
  else if (a === 'chat') { const k = b.dataset.k, id = b.dataset.id
    if (!S.user) { if (k === 'lost') return withGuest(() => startThread(k, id)); S.pendChat = { k, id }; S.mode = 'login'; return showLogin() }
    if (isGuest() && k !== 'lost') return needAccount()
    await startThread(k, id, b) }
  else if (a === 'guest') { if (captchaOn && !captchaToken()) return toast('Please complete the bot check first'); b.disabled = true; await startGuest(b) }
  else if (a === 'openchat') { const c = S.chats.find(x => x.id === b.dataset.id); if (c) openThread(c) }
  else if (a === 'send') {
    const t = $('#cm')?.value.trim(); if (!t || !chat.T.c) return; b.disabled = true
    try { await chat.send(chat.T.c.id, t); $('#cm').value = ''; await chat.pollThread(S.user.id) } catch (err) { toast(chat.sendErr(err)) }
    b.disabled = false; $('#cm')?.focus() }
  else if (a === 'blockchat') {
    if (!confirm('Block this person? Neither of you can send messages in this chat.')) return
    try { await chat.block(chat.who(chat.T.c, S.user.id).id); $('#cmp').innerHTML = chat.composer(true); toast('Blocked') } catch (err) { toast('Could not block. Try again.') } }
  else if (a === 'unblockchat') { try { await chat.unblock(chat.who(chat.T.c, S.user.id).id); $('#cmp').innerHTML = chat.composer(false); toast('Unblocked') } catch (err) { toast('Could not unblock. Try again.') } }
  else if (a === 'reportchat') {
    const why = prompt('What went wrong? One line is enough.'); if (!why || !why.trim()) return
    try { await chat.report(chat.T.c.id, why.trim()); toast('Reported. An admin will look at it.') } catch (err) { toast(/Limit/.test(err.message) ? 'Too many reports today' : 'Could not send the report') } }
  else if (a === 'inbox') { if (!S.user) { S.mode = 'login'; return showLogin() } S.tab = 'me'; S.sub = 'chats'; showTab() }
  else if (a === 'goinfo') { S.tab = 'info'; S.info = b.dataset.v; showTab() }
  else if (a === 'imode') { S.info = b.dataset.v; paintInfo() }
  else if (a === 'iday') { S.dir = ''; S.iday = +b.dataset.v; paintInfo() }
  else if (a === 'sharemenu') { const t = info.menuText(S); if (!t) return
    if (navigator.share) navigator.share({ text: t }).catch(() => {}); else window.open('https://wa.me/?text=' + encodeURIComponent(t), '_blank', 'noopener') }
  else if (a === 'editmenu') openDash()
  else if (a === 'alldays') { document.querySelectorAll('input[name="mf_ds"]').forEach(i => { i.checked = true }); if (!S.mfDirty) info.fillMenuForm(S) }
  else if (a === 'savemenu') {
    const hs = info.picked.hostels(), ds = info.picked.days()
    if (!hs.length) return toast('Tick at least one hostel'); if (!ds.length) return toast('Tick at least one day')
    const meals = Object.fromEntries(['breakfast', 'lunch', 'snacks', 'dinner'].map(k => [k, v('mf_' + k)]))
    if (!confirm(`Save for ${hs.length} hostel(s) and ${ds.length} day(s)?`)) return
    b.disabled = true
    try { await info.saveMenu(hs, ds, meals); hide(); toast('Menu saved'); loadInfo() }
    catch (err) { console.error(err); toast('Could not save the menu'); b.disabled = false } }
  else if (a === 'copyweek') {
    const from = v('cw_f'), to = info.picked.targets().filter(h => h !== from)
    if (!to.length) return toast('Tick the hostels to copy to')
    if (!confirm(`Copy ${from}'s whole week to ${to.length} hostel(s)? Matching meals will be replaced.`)) return
    b.disabled = true
    try { const n = await info.copyWeek(from, to, S.mrows); hide(); toast(`Copied (${n} entries)`); loadInfo() }
    catch (err) { console.error(err); toast(/Nothing to copy/.test(err.message) ? 'That hostel has no menu yet' : 'Could not copy'); b.disabled = false } }
  else if (a === 'savetimes') {
    const rows = []
    for (const k of ['breakfast', 'lunch', 'snacks', 'dinner']) { const f = v(`mt_${k}_f`), t = v(`mt_${k}_t`)
      if (!/^\d\d:\d\d$/.test(f) || !/^\d\d:\d\d$/.test(t) || f >= t) return toast(`Check the ${k} timing: start must be before end`)
      rows.push({ meal: k, from_t: f, to_t: t }) }
    b.disabled = true
    try { await info.saveTimes(rows); hide(); toast('Timings saved'); loadInfo() }
    catch (err) { console.error(err); toast('Could not save. Run migration 010 first.'); b.disabled = false } }
  else if (a === 'addcontact') show(info.contactForm())
  else if (a === 'createcontact') {
    const ph = v('c_p').replace(/[\s-]/g, ''); if (v('c_n').length < 2) return toast('Enter a name'); if (!/^\+?\d{6,14}$/.test(ph)) return toast('Enter a valid phone number (digits only)')
    b.disabled = true
    try { await info.addContact({ name: v('c_n'), role: v('c_r') || null, phone: ph, hostel: v('c_h') || 'all' }); hide(); toast('Number added'); loadInfo() }
    catch (err) { toast('Could not save the number'); b.disabled = false } }
  else if (a === 'delcontact') { if (!confirm('Remove this number?')) return
    try { await info.delContact(b.dataset.id); toast('Removed'); loadInfo() } catch (err) { toast('Could not remove it') } }
  else if (a === 'lfkind') { S.lfk = b.dataset.v; paint(); loadLF() }
  else if (a === 'lfpick') { S.lfPick = b.dataset.v; document.querySelectorAll('#l_kind button').forEach(x => x.classList.toggle('on', x === b)) }
  else if (a === 'lfdone') { try { toast(await lf.resolveLF(b.dataset.id) ? 'Marked as done. Thanks for closing the loop.' : 'Not allowed'); loadLF() } catch (err) { toast('Could not update it') } }
  else if (a === 'lfdel') {
    if (!confirm('Remove this post?')) return
    try { toast(await lf.delLF(S.lf.find(d => d.id === b.dataset.id)) ? 'Removed' : 'Not allowed'); loadLF() } catch (err) { toast('Could not remove it') } }
  else if (a === 'createlf') {
    if (v('l_t').length < 3) return toast('Say what it is'); if (v('l_p').length < 2) return toast('Say where it happened'); if (v('l_n').length < 2) return toast('Enter your name')
    const rc = ui.readContact(v, 'l'); if (rc.err) return toast(rc.err)
    b.disabled = true
    try { await lf.addLF(await myId(), { kind: S.lfPick, title: v('l_t'), place: v('l_p'), happened_on: v('l_d') || undefined, details: v('l_x') || null, by_name: v('l_n'), ...rc }, $('#l_ph').files[0]); hide(); toast('Posted. Share it in your hostel group too.'); S.lfk = 'all'; loadLF() }
    catch (err) { toast(/Limit/.test(err.message) ? 'Limit reached: 5 open posts. Close one first.' : whyFail(err)); b.disabled = false }
  }
  else if (a === 'createneed') {
    if (v('d_t').length < 3) return toast('Describe what you need'); if (v('d_n').length < 2) return toast('Enter your name')
    const rc = ui.readContact(v, 'd'); if (rc.err) return toast(rc.err)
    b.disabled = true
    if (v('d_f') && v('d_d') && v('d_f') > v('d_d')) { b.disabled = false; return toast('The From date must be before Until') }
    try { await nd.addNeed({ title: v('d_t'), details: v('d_x') || null, kind: v('d_k'), needed_from: v('d_f') || null, needed_by: v('d_d') || null, budget: v('d_b') ? +v('d_b') : null, by_name: v('d_n'), ...rc }); hide(); toast('Posted. People can now offer help.'); loadNeeds() }
    catch (err) { toast(/Limit/.test(err.message) ? 'Limit reached: 5 open requests' : 'Could not post. Try again.'); b.disabled = false }
  }
  else if (a === 'save') toggleSave(b.dataset.id)
  else if (a === 'sub') { S.sub = b.dataset.v; loadMe() }
  else if (a === 'theme') { toggleTheme(); paint() }
  else if (a === 'menu') { S.menu = !S.menu; paint(); return }
  else if (a === 'editprof') show(acct.profForm(S.profile || {}))
  else if (a === 'saveprof') {
    if (!v('p_h')) return toast('Choose your hostel'); if (v('p_n').length < 2) return toast('Enter your name')
    b.disabled = true
    try { S.profile = await acct.saveProfile(S.user.id, { name: v('p_n'), block: v('p_b'), hostel: v('p_h') }, $('#p_a').files[0], S.profile?.avatar); hide(); toast('Profile saved'); loadMe() }
    catch (err) { toast('Could not save profile'); b.disabled = false }
  } else if (a === 'setprice') {
    const id = b.dataset.id, val = +$('#pr_' + id).value; if (!(val >= 0 && val <= 100000)) return toast('Enter a valid price'); b.disabled = true
    try { await acct.setPrice(id, val); toast('Price updated. People who saved it get an alert.'); loadMe() } catch (err) { toast('Could not update the price'); b.disabled = false }
  } else if (a === 'delad') {
    if (!confirm('Remove this ad permanently?')) return
    try { await deleteItem(S.myItems.find(i => i.id === b.dataset.id)); toast('Ad removed'); loadMe() } catch (err) { toast('Could not remove it') }
  } else if (a === 'opennotif') {
    try { S.extra = S.items.find(i => i.id === b.dataset.id) || await getItem(b.dataset.id); if (!S.extra) return toast('This item is no longer available'); S.openId = S.extra.id; S.gal = 0; show(ui.detail(S.extra, S, 0)) }
    catch (err) { toast('Could not open the item') }
  }
  else if (a === 'me') S.user ? show(ui.me(S)) : (S.mode = 'login', showLogin())
  else if (a === 'cat') { S.cat = S.cat === b.dataset.v ? 'all' : b.dataset.v; load(true) }
  else if (a === 'type') { S.type = b.dataset.v; load(true) }
  else if (a === 'createev') {
    if (v('e_t').length < 3 || !v('e_d') || !v('e_v')) return toast('Fill title, date and venue'); b.disabled = true
    try { await x.addEvent({ title: v('e_t'), kind: v('e_k'), starts_at: new Date(v('e_d')).toISOString(), venue: v('e_v'), description: v('e_x') }); hide(); toast('Event posted'); loadEvents() }
    catch (err) { toast('Could not post the event'); b.disabled = false }
  } else if (a === 'createnote') {
    const f = $('#n_f').files[0]
    if (v('n_t').length < 3 || v('n_s').length < 2 || v('n_n').length < 2) return toast('Fill title, subject and your name')
    if (!f || f.type !== 'application/pdf') return toast('Choose a PDF file')
    if (f.size > 5 * 1048576) return toast('PDF must be under 5 MB')
    b.disabled = true; b.textContent = 'Uploading…'
    try { await x.addNote(await myId(), { title: v('n_t'), subject: v('n_s'), sem: +v('n_m'), by_name: v('n_n') }, f); hide(); toast('Notes shared'); loadNotes() }
    catch (err) { toast(whyFail(err, 'upload')); b.disabled = false; b.textContent = 'Share notes' }
  } else if (a === 'delev' || a === 'delnote') {
    if (!confirm('Delete this permanently?')) return
    try { const ok = a === 'delev' ? await x.delEvent(b.dataset.id) : await x.delNote(S.notes.find(n => n.id === b.dataset.id)); toast(ok ? 'Removed' : 'Not allowed'); a === 'delev' ? loadEvents() : loadNotes() }
    catch (err) { toast('Could not remove it') }
  }
  else if (a === 'gal') { S.gal = +b.dataset.k; show(ui.detail(open(), S, S.gal)) }
  else if (a === 'mode') { S.mail = $('#em')?.value.trim() || S.mail; S.mode = b.dataset.m; showLogin() }
  else if (['signin', 'signup', 'forgot'].includes(a)) {
    S.mail = v('em'); const pw = $('#pw')?.value || ''
    if (!/^\S+@\S+\.\S+$/.test(S.mail)) return toast('Enter a valid email')
    if (a === 'signin' && !pw) return toast('Enter your password')
    if (a === 'signup' && !ui.checkRules(pw)) return toast('Please meet all the password rules')
    if (captchaOn && !captchaToken()) return toast('Please complete the bot check first')
    b.disabled = true
    try {
      if (a === 'signin') { await signIn(S.mail, pw, captchaToken()); hide(); toast('Logged in') }
      else { a === 'signup' ? await signUp(S.mail, pw, captchaToken()) : await forgot(S.mail, captchaToken()); S.vtype = a === 'signup' ? 'signup' : 'recovery'; S.mode = 'verify'; showLogin() }
    } catch (err) { toast(err.code === 'weak_password' ? 'Password does not meet the rules' : a === 'signin' ? 'Wrong email or password' : 'Something went wrong. Try again in a moment.'); resetCaptcha(); b.disabled = false }
  } else if (a === 'verify') {
    b.disabled = true
    try {
      await verifyCode(S.mail, v('cd'), S.vtype)
      if (S.vtype === 'recovery') { S.mode = 'reset'; showLogin() } else { hide(); toast('Account created. You are logged in.') }
    } catch (err) { toast('Wrong or expired code'); b.disabled = false }
  } else if (a === 'setpw') {
    const pw = $('#pw').value; if (!ui.checkRules(pw)) return toast('Please meet all the password rules'); b.disabled = true
    try { await setPassword(pw); hide(); toast('Password updated') } catch (err) { toast('Could not change password. Try again.'); b.disabled = false }
  } else if (a === 'del') {
    if (!confirm('Delete this listing permanently?')) return; b.disabled = true
    try { if (await deleteItem(open())) { S.items = S.items.filter(i => i.id !== S.openId); hide(); paint(); toast('Listing removed') } else toast('Only the owner can remove this') }
    catch (err) { toast('Could not remove it. Try again.'); b.disabled = false }
  } else if (a === 'create') {
    const ph = [...$('#a_ph').files].slice(0, 4), dc = [...$('#a_dc').files].slice(0, 2), ty = v('a_ty')
    if (v('a_t').length < 2) return toast('Enter an item name')
    if (!ph.length) return toast('Add at least 1 photo')
    if (v('a_n').length < 2) return toast('Enter your name')
    const rc = ui.readContact(v, 'a'); if (rc.err) return toast(rc.err)
    b.disabled = true; b.textContent = 'Uploading…'
    try {
      await createItem(await myId(), { title: v('a_t'), cat: v('a_c'), type: ty, price: ty === 'free' ? 0 : +v('a_p'), orig: +v('a_o') || 0, cond: v('a_d') || 'Good', seller_name: v('a_n'), ...rc, available_until: v('a_u') || null }, ph, dc)
      show(ui.success(v('a_t'))); load(true)
    } catch (err) { toast(/Limit/.test(err.message) ? 'Limit reached: 10 listings per user' : whyFail(err, 'publish')); b.disabled = false; b.textContent = 'Publish listing' }
  }
})

// Login/logout hote hi apne aap list refresh (phone dikhna/chhupna). Pehli baar bhi yahi chalta hai.
supabase.auth.onAuthStateChange((_ev, session) => {
  S.user = session?.user ?? null; if (!S.user) S.view = 'all'; load(true).then(openHash)
  setTimeout(async () => { await loadUserData(); paint(); HOOKS[S.tab]?.load() }, 0)   // callback ke andar await nahi, isliye setTimeout
})

// Live checklist: har key press par rules green/grey hote hain
document.addEventListener('input', e => {
  if (e.target.id !== 'pw' || !$('#rules')) return
  ui.RULES.forEach(([k, , test]) => $(`#rules [data-r="${k}"]`).classList.toggle('ok', test(e.target.value)))
})

// The server decides whether a contact can be revealed (login + 20 new contacts per day); show its message when it says no.
// Upload/publish fail hone ki asli wajah user ko dikhao (pehle sab "Something went wrong" tha).
const whyFail = (e, what = 'post') => {
  console.error(e)
  const m = String(e?.message || e || '')
  // Short technical tail (status/code + first words of the real error) so a screenshot is enough to find the cause.
  const tail = ` [${[e?.statusCode || e?.status || e?.code, m.replace(/\s+/g, ' ').slice(0, 90)].filter(Boolean).join(' ')}]`
  if (/^BAD_IMAGE$/.test(m)) return 'Could not read a photo. Pick it again from Gallery, or choose a smaller one.'
  if (/Limit/i.test(m)) return m
  if (/row-level security|violates|not allowed|403|unauthorized|jwt/i.test(m)) return 'Not allowed. Log out, log in again and retry.' + tail
  if (/payload too large|too large|413/i.test(m)) return 'Photo is too large. Pick a smaller one.' + tail
  if (/failed to fetch|networkerror|load failed|timeout|network/i.test(m)) return 'Network problem. Check your internet and retry.'
  if (/randomUUID|is not a function/i.test(m)) return 'Your browser is too old. Open the site in latest Chrome.' + tail
  return `Could not ${what}.` + tail
}
// The signed-in user's id. S.user can be empty for a moment right after sign-up, so ask Supabase directly if needed.
const myId = async () => S.user?.id || (await supabase.auth.getUser()).data?.user?.id
// Login ke baad: jo chat shuru karne ja rahe the, wahi poori karo
async function resume() {
  if (S.pendChat && S.user) {   // they tapped Message while logged out: finish that now
    const pc = S.pendChat; S.pendChat = null
    try { await openThread(await chat.getChat(await chat.startChat(pc.k, pc.id))) } catch (err) { toast(chat.startErr(err)) }
    return }
}
// Confetti: emojis upar udte hain, 1 second mein hat jate hain
function burst() {
  const r = $('#sheet').getBoundingClientRect()
  for (let k = 0; k < 14; k++) {
    const p = document.createElement('span'); p.className = 'pf'; p.textContent = ['🎉', '✨', '👋', '💛'][k % 4]
    p.style.cssText = `left:${r.left + r.width / 2}px;top:${r.top + 100}px;--dx:${(Math.random() - .5) * 320}px;--dy:${-60 - Math.random() * 180}px`
    document.body.appendChild(p); setTimeout(() => p.remove(), 1000)
  }
}

// Open a chat in the sheet. New messages are fetched every 4 seconds while it is open (simple and free; no extra service).
async function openThread(c) {
  chat.stop(); chat.T.c = c; chat.T.last = 0
  const blocked = await chat.isBlocked(chat.who(c, S.user.id).id).catch(() => false)
  show(chat.threadShell(c, S, blocked))
  try { await chat.pollThread(S.user.id) } catch (err) { toast('Could not load messages') }
  chat.markSeen(c.id).then(() => refreshChats())
  chat.T.timer = setInterval(() => { if (!document.hidden && $('#modal').classList.contains('open')) chat.pollThread(S.user.id).catch(() => {}) }, 4000)
}
async function loadInfo() {
  // S.ih / S.ic stay unset until the person picks one, so the default follows their profile hostel even if the profile loads a moment later.
  try { [S.mrows, S.crows, S.times] = await Promise.all([info.listMenu(), info.listContacts(), info.listTimes()]) } catch (e) { toast('Could not load hostel info') }
  paintInfo()
}
function openDash() { S.mfDirty = false; show(info.menuForm(S)); info.fillMenuForm(S) }
// Swipe left or right on the menu to change the day.
let sw = null
document.addEventListener('touchstart', e => { sw = S.tab === 'info' && S.info === 'menu' && e.target.closest('#ibody') && !e.target.closest('select,.days,.chips') ? [e.touches[0].clientX, e.touches[0].clientY] : null }, { passive: true })
document.addEventListener('touchend', e => {
  if (!sw) return; const dx = e.changedTouches[0].clientX - sw[0], dy = e.changedTouches[0].clientY - sw[1]; sw = null
  if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.6) return
  S.dir = dx < 0 ? 'to-left' : 'to-right'; S.iday = info.nextDay(S.iday, dx < 0 ? 1 : -1); paintInfo()
}, { passive: true })
function paintInfo() { $('#imode').innerHTML = info.modeChips(S); $('#ibody').innerHTML = S.info === 'menu' ? info.menuView(S) : info.contactsView(S) }

// "+" button: login chahiye, phir current section ka apna form (HOOKS.add)
function add() {
  if (!S.user) { if (S.tab === 'lost') return withGuest(() => HOOKS.lost.add()); S.mode = 'login'; return showLogin() }
  if (isGuest() && S.tab !== 'lost') return needAccount()
  HOOKS[S.tab].add()
}
// Lost & Found works without sign up: a guest (anonymous) account is created on the spot. Everything else needs a real account.
const isGuest = () => !!S.user?.is_anonymous
const needAccount = () => { toast('Create an account to do this. Guests can only use Lost & Found.'); S.mode = 'signup'; showLogin() }
async function withGuest(next) {
  if (S.user) return next()
  S.afterGuest = next
  if (captchaOn) { S.mode = 'guest'; return showLogin() }   // shows the bot check first
  await startGuest()
}
async function startGuest(btn) {
  try { S.user = await guest(captchaToken()); resetCaptcha(); hide(); const next = S.afterGuest; S.afterGuest = null; await next?.() }
  catch (err) { console.error(err); toast('Guest sign-in is not available right now. Please log in.'); resetCaptcha(); S.afterGuest = null; if (btn) btn.disabled = false }
}
async function startThread(k, id, b) {
  if (b) b.disabled = true
  try { await openThread(await chat.getChat(await chat.startChat(k, id))) } catch (err) { toast(chat.startErr(err)) }
  if (b) b.disabled = false
}
// Tab badalna: baaki sections chhupao, naya 3D flip ke saath dikhao, uska data laao
function showTab() {
  SECTIONS.forEach(sec => { const el = $('#' + sec.id), on = sec.id === S.tab; el.hidden = !on; if (on) { el.classList.remove('enter'); void el.offsetWidth; el.classList.add('enter') } })
  $('#shop').hidden = S.board !== 'shop'; $('#wanted').hidden = S.board !== 'wanted'
  paint(); scrollTo(0, 0); HOOKS[S.tab]?.load()
}
async function loadEvents() { try { S.events = await x.listEvents() } catch (e) { toast('Could not load events') } $('#evlist').innerHTML = x.eventCards(S.events, S) }
async function loadLF() { try { S.lf = await lf.listLF(S.lfk) } catch (e) { toast('Could not load posts') } $('#lflist').innerHTML = lf.lfCards(S.lf, S) }
async function loadNotes() { try { S.notes = await x.listNotes(S.nq) } catch (e) { toast('Could not load notes') } $('#nlist').innerHTML = x.noteCards(S.notes, S) }
// Shared link (#item=...) se aaye to wahi item khol do
async function openHash() {
  const id = new URLSearchParams(location.hash.slice(1)).get('item'); if (!id || S.openId) return
  try { S.extra = S.items.find(i => i.id === id) || await getItem(id) } catch (e) { return }
  if (S.extra) { S.openId = id; S.gal = 0; show(ui.detail(open(), S, 0)) }
}

// ---- account: saved items, alerts, dashboard ----
async function loadUserData() {
  if (!S.user) { S.admin = false; S.saved = new Set(); S.profile = null; S.unread = 0; S.chatUnread = 0; S.chats = []; return }
  try { [S.admin, S.saved, S.profile, S.unread, S.chatUnread] = await Promise.all([x.isAdmin(S.user.id), acct.savedIds(), acct.getProfile(S.user.id), acct.unreadCount(), chat.unreadCount()]) } catch (e) {}
}
async function loadMe() {
  if (S.user) try {
    if (S.sub === 'ads') S.myItems = await listItems({ cursor: null, q: '', type: 'all', cat: 'all', ownerId: S.user.id })
    else if (S.sub === 'saved') S.savedItems = await acct.listSaved()
    else if (S.sub === 'chats') { S.chats = await chat.listChats(); S.chatUnread = await chat.unreadCount() }
    else { S.notifs = await acct.listNotifs(); if (S.unread) { await acct.markRead(); S.unread = 0; $('#tabs').innerHTML = ui.tabs(S) } }   // list memory mein hai, to unread highlight is baar dikhega
  } catch (e) { toast('Could not load your dashboard') }
  $('#medash').innerHTML = acct.dash(S)
}
async function toggleSave(id) {
  if (!S.user) { S.mode = 'login'; return showLogin() }
  if (isGuest()) return needAccount()
  const on = !S.saved.has(id); on ? S.saved.add(id) : S.saved.delete(id)
  document.querySelectorAll(`[data-act="save"][data-id="${id}"]`).forEach(el => el.classList.toggle('on', on))   // turant dikhao, server baad mein
  try { await acct.setSaved(S.user.id, id, on); if (S.tab === 'me') loadMe() }
  catch (e) { on ? S.saved.delete(id) : S.saved.add(id); toast('Could not save. Try again.'); paint() }
}
function toggleTheme() {
  const d = document.documentElement, dark = d.dataset.theme === 'dark' || (!d.dataset.theme && matchMedia('(prefers-color-scheme: dark)').matches)
  d.dataset.theme = dark ? 'light' : 'dark'; try { localStorage.setItem('theme', d.dataset.theme) } catch (e) {}
}
try { const t = localStorage.getItem('theme'); if (t) document.documentElement.dataset.theme = t } catch (e) {}
// har minute naye alerts check (tab dikh raha ho tabhi)
setInterval(async () => { if (!S.user || document.hidden) return; try { S.unread = await acct.unreadCount(); S.chatUnread = await chat.unreadCount(); $('#tabs').innerHTML = ui.tabs(S); $('#nav').innerHTML = ui.nav(S); $('#quick').innerHTML = ui.quick(S) } catch (e) {} }, 45000)

async function loadNeeds() { try { S.needs = await nd.listNeeds() } catch (e) { toast('Could not load requests') } $('#wlist').innerHTML = nd.needCards(S.needs, S) }

// 3D tilt: mouse ke saath card ghoomta hai (phone par band, reduced-motion par bhi band)
document.addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse' || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const c = e.target.closest('.card, .ev, .note, .ad'); if (!c) return
  const r = c.getBoundingClientRect(), px = (e.clientX - r.left) / r.width - .5, py = (e.clientY - r.top) / r.height - .5
  c.style.setProperty('--ry', px * 12 + 'deg'); c.style.setProperty('--rx', -py * 12 + 'deg')
})
document.addEventListener('pointerout', e => {
  const c = e.target.closest?.('.card, .ev, .note, .ad')
  if (c && !c.contains(e.relatedTarget)) { c.style.removeProperty('--rx'); c.style.removeProperty('--ry') }
})

mountCubes(SECTIONS)
