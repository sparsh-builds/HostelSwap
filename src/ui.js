import { imgUrl } from './items.js'
import { SECTIONS } from './sections.js'
import { supabase } from './supabase.js'
import { HOSTELS, hostelName, hostelShort } from './config.js'
const avatarSrc = p => supabase.storage.from('avatars').getPublicUrl(p).data.publicUrl
// Category = DB check constraint (migration 008) + yahi list. Naya category: dono jagah add karo.
export const EMOJI = { Cooler: '❄️', Books: '📚', Study: '🪑', Calculator: '🧮', Drafter: '📐', Lab: '🥼', Electronics: '💡', Bedding: '🛏️', Kitchen: '☕', Cycle: '🚲', Clothes: '👕', Daily: '🪣', Other: '📦' }
export const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const pt = i => i.type === 'free' ? 'Free' : '₹' + i.price

// Line icons (one set, inherits colour). Keyed by section id so a new section only needs an entry here.
const svg = d => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`
export const ICONS = {
  home: svg('<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>'),
  events: svg('<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'),
  notes: svg('<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/>'),
  me: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>'),
  sun: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
  moon: svg('<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>'),
  lost: svg('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l5 5"/>'),
  wanted: svg('<path d="M4 10v4h3l7 4V6L7 10z"/><path d="M17.5 9a4 4 0 0 1 0 6"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  info: svg('<path d="M6 3v8a2 2 0 0 0 2 2v8M10 3v6M6 7h4M17 21V3c-2 1-3 4-3 8h3"/>'),
  food: svg('<path d="M6 3v8a2 2 0 0 0 2 2v8M10 3v6M6 7h4M17 21V3c-2 1-3 4-3 8h3"/>'),
  phone: svg('<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>'),
  chat: svg('<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9.5h8M8 12.5h5"/>')
}
const unreadAll = S => (S.unread || 0) + (S.chatUnread || 0)
// Items shown in the bottom bar and top links: every section with bar!==false (Wanted is a board inside Home, not a tab).
const barItems = () => SECTIONS.filter(t => t.bar !== false)
const isOn = (t, S) => S.tab === t.id
// Top bar: section links (desktop), theme switch, and login or account menu.
export const links = S => barItems().map(t => `<button class="${isOn(t, S) ? 'on' : ''}" data-act="tab" data-t="${t.id}">${t.label}</button>`).join('')
export const nav = S => {
  const dark = document.documentElement.dataset.theme === 'dark' || (!document.documentElement.dataset.theme && matchMedia('(prefers-color-scheme: dark)').matches)
  const theme = `<button class="ib" data-act="theme" aria-label="${dark ? 'Switch to light mode' : 'Switch to dark mode'}" title="${dark ? 'Light mode' : 'Dark mode'}">${dark ? ICONS.sun : ICONS.moon}</button>`
  const post = `<button class="btn acc sm postbtn" data-act="add">${ICONS.plus}<span>Post</span></button>`
  if (!S.user) return `${theme}${post}<button class="btn sm" data-act="login">Log in</button>`
  const p = S.profile || {}, name = p.name || S.user.email.split('@')[0]
  return `${theme}${post}<div class="acct"><button class="avatar sm" data-act="menu" aria-haspopup="menu" aria-expanded="${!!S.menu}" aria-label="Account menu">${p.avatar ? `<img src="${esc(avatarSrc(p.avatar))}" alt="">` : esc(name[0].toUpperCase())}${unreadAll(S) ? `<b class="dot">${unreadAll(S)}</b>` : ''}</button>
    <div class="menu" role="menu" ${S.menu ? '' : 'hidden'}><div class="mh"><b>${esc(name)}</b><div class="meta">${esc(S.user.email)}${S.admin ? ' (admin)' : ''}</div></div>
    <button role="menuitem" data-act="inbox">Messages${S.chatUnread ? ` <b class="dot">${S.chatUnread}</b>` : ''}</button><button role="menuitem" data-act="tab" data-t="me">Your space${S.unread ? ` <b class="dot">${S.unread}</b>` : ''}</button><button role="menuitem" data-act="mine">${S.view === 'mine' ? 'Show all items' : 'My listings'}</button><button role="menuitem" data-act="logout" class="out">Log out</button></div></div>`
}

export const cards = (items, S = {}) => items.map(i => `<button class="card" data-act="open" data-id="${i.id}">
  <div class="pic"><span class="heart ${S.saved?.has(i.id) ? 'on' : ''}" data-act="save" data-id="${i.id}" role="button" aria-label="Save">♥</span>${i.photos[0] ? `<img src="${esc(imgUrl(i.photos[0]))}" alt="${esc(i.title)}" loading="lazy" decoding="async">` : `<span class="ph">${EMOJI[i.cat]}</span>`}</div>
  <div class="cb"><h3>${esc(i.title)}</h3><div class="meta">${esc(i.cat)} · ${ago(i.created_at)}${i.hostel ? ' · ' + esc(hostelShort(i.hostel)) : ''}${i.docs.length ? ' · bill attached' : ''}${leftTxt(i)}</div>
  <div class="pl"><span class="ptag ${i.type === 'free' ? 'free' : ''}">${pt(i)}</span>${i.type === 'sell' && i.orig ? `<s>₹${i.orig}</s>` : ''}${off(i)}</div></div></button>`).join('')
  || '<div class="empty" style="grid-column:1/-1">Nothing here yet.</div>'

export function detail(i, S, gal) {
  const all = [...i.photos, ...i.docs], cur = all[gal], mine = S.user && i.owner_id === S.user.id
  return `<div class="row" style="justify-content:space-between"><h2>${esc(i.title)}</h2><button class="btn ghost sm" data-act="close" aria-label="Close">✕</button></div>
  <div class="pl"><span class="ptag ${i.type === 'free' ? 'free' : ''}">${pt(i)}</span>${i.type === 'sell' && i.orig ? `<s>was ₹${i.orig}</s>` : ''}</div>
  <div class="meta">${esc(i.cat)} · ${esc(i.cond || '')}</div>
  ${i.available_until ? `<div class="left ${daysLeft(i) <= 3 ? 'urgent' : ''}">Seller leaves on ${new Date(i.available_until + 'T12:00:00').toLocaleDateString([], { day: 'numeric', month: 'short' })}. Buy before then.</div>` : ''}
  ${cur ? `<img class="main-img" src="${esc(imgUrl(cur))}" alt="Item photo"><div class="thumbs">${all.map((u, k) => `<img src="${esc(imgUrl(u))}" class="${k === gal ? 'on' : ''}" data-act="gal" data-k="${k}" loading="lazy" alt="${k >= i.photos.length ? 'Bill' : 'Photo'} ${k + 1}">`).join('')}</div>` : ''}
  ${i.docs.length ? `<div class="meta">The last ${i.docs.length} image(s) are the bill / proof.</div>` : ''}
  <div class="row" style="margin-top:10px"><button class="btn ghost sm ${S.saved?.has(i.id) ? 'on' : ''}" data-act="save" data-id="${i.id}">♥ Save</button><a class="btn ghost sm" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(i.title + ' - ' + pt(i) + ' on HostelSwap: ' + location.origin + '/#item=' + i.id)}">Share on WhatsApp</a></div>
  ${mine ? '' : `${S.revealed.has(i.id) && i.phone ? `<div class="box reveal"><b>${esc(i.seller_name)}</b><div class="meta">${esc(i.phone)}</div>
       <div class="row" style="margin-top:8px"><a class="btn acc" href="tel:+91${esc(i.phone)}">Call</a>
       <a class="btn ghost" target="_blank" rel="noopener" href="https://wa.me/91${esc(i.phone)}?text=${encodeURIComponent('Hi, I saw ' + i.title + ' on HostelSwap. Is it still available?')}">WhatsApp</a></div><div class="meta" style="margin-top:8px">Safety tip: meet in a public spot in the hostel and pay only after you see the item.</div></div>` : ''}
    <div class="row cta" style="margin-top:14px"><button class="btn acc" data-act="chat" data-k="item" data-id="${i.id}" style="flex:1">Message seller</button>${i.show_phone && !(S.revealed.has(i.id) && i.phone) ? `<button class="btn ghost" data-act="interested" data-id="${i.id}">Show number</button>` : ''}</div>
    <p class="meta" style="text-align:center">Listed by <b>${esc(i.seller_name)}</b>${i.hostel ? ' · ' + esc(hostelName(i.hostel)) : ''}. ${i.show_phone ? '' : 'This seller shares their number only in chat. '}${S.user ? '' : 'You will log in first, then come right back here.'}</p>`}
  ${mine ? `<div class="box"><b>This is your listing</b><div class="meta">Remove it once it is sold.</div><button class="btn bad" data-act="del" style="margin-top:6px">Mark sold / Remove</button></div>` : ''}`
}

export const form = (p = {}) => `<div class="row" style="justify-content:space-between"><h2>List an item</h2><button class="btn ghost sm" data-act="close">✕</button></div>
  <label>Item name<input class="f" id="a_t" maxlength="60"></label>
  <div class="row"><label style="flex:1">Category<select class="f" id="a_c">${Object.keys(EMOJI).map(c => `<option>${c}</option>`).join('')}</select></label>
  <label style="flex:1">Type<select class="f" id="a_ty"><option value="sell">For sale</option><option value="free">Free</option></select></label></div>
  <div class="row"><label style="flex:1">Price (₹)<input class="f" id="a_p" type="number" min="0" max="100000" value="500"></label>
  <label style="flex:1">Original price (₹)<input class="f" id="a_o" type="number" min="0" value="1500"></label></div>
  <label>Condition<input class="f" id="a_d" maxlength="60" placeholder="e.g. 1 year old, works fine"></label>
  <label>Sell / give away by (optional)<input class="f" id="a_u" type="date" min="${new Date().toLocaleDateString('en-CA')}"></label>
  <label>Item photos (1 to 4)<input class="f" id="a_ph" type="file" accept="image/*" multiple></label><div class="prev" id="prev"></div>
  <label>Bill / proof (max 2, optional)<input class="f" id="a_dc" type="file" accept="image/*" multiple></label>
  <label>Your name (+ block)<input class="f" id="a_n" maxlength="40" value="${esc(p.name ? p.name + (p.block ? ', ' + p.block : '') : '')}"></label>
  ${contactFields('a', p)}
  <button class="btn acc" id="go" data-act="create" style="width:100%">Publish listing</button>`

export const loginForm = S => {
  const title = { login: 'Login', signup: 'Create account', verify: 'Enter code', forgot: 'Reset password', reset: 'New password' }[S.mode]
  const em = `<input class="f" id="em" type="email" placeholder="tum@college.edu" autocomplete="email" value="${esc(S.mail)}">`
  const pw = a => `<input class="f" id="pw" type="password" placeholder="Password" autocomplete="${a}" minlength="8">`
  const full = (act, txt) => `<button class="btn acc" data-act="${act}" style="width:100%">${txt}</button>`
  const link = (m, txt) => `<button class="btn ghost sm" data-act="mode" data-m="${m}">${txt}</button>`
  const body = {
    login: `${em}${pw('current-password')}<div id="cap"></div>${full('signin', 'Login')}<div class="row" style="margin-top:10px;justify-content:space-between">${link('signup', 'Create account')}${link('forgot', 'Forgot password?')}</div>`,
    signup: `${em}${pw('new-password')}${rulesHtml()}<p class="meta">We will email you a one-time code. After that, just log in with your password.</p><div id="cap"></div>${full('signup', 'Create account')}<div style="margin-top:8px">${link('login', 'Already have an account? Log in')}</div>`,
    verify: `<p class="meta">We sent a code to ${esc(S.mail)}.</p><input class="f" id="cd" inputmode="numeric" maxlength="8" placeholder="Code" autocomplete="one-time-code">${full('verify', 'Confirm')}`,
    forgot: `<p class="meta">Enter your email and we will send you a code.</p>${em}<div id="cap"></div>${full('forgot', 'Send code')}<div style="margin-top:8px">${link('login', 'Back to log in')}</div>`,
    reset: `${pw('new-password')}${rulesHtml()}${full('setpw', 'Save password')}`
  }[S.mode]
  return `<div class="row" style="justify-content:space-between"><h2>${title}</h2><button class="btn ghost sm" data-act="close">✕</button></div>${(S.pending || S.pendChat) && ['login', 'signup'].includes(S.mode) ? '<p class="meta">Log in to continue. You will come right back here.</p>' : ''}${body}`
}

export const skeleton = () => '<div class="card sk"></div>'.repeat(8)

// Password rules: Supabase ke rule se match karte hain. Ek hi jagah define, UI aur validation dono use karte hain.
export const RULES = [
  ['len', 'At least 8 characters', p => p.length >= 8],
  ['up', 'One uppercase letter (A-Z)', p => /[A-Z]/.test(p)],
  ['low', 'One lowercase letter (a-z)', p => /[a-z]/.test(p)],
  ['num', 'One number (0-9)', p => /[0-9]/.test(p)]
]
export const checkRules = p => RULES.every(([, , test]) => test(p))
export const rulesHtml = () => `<p class="meta" style="margin:2px 0 6px">Your password must have:</p>
  <ul class="rules" id="rules">${RULES.map(([k, t]) => `<li data-r="${k}">${t}</li>`).join('')}</ul>`

export const ago = d => { const m = (Date.now() - new Date(d)) / 6e4; return m < 60 ? Math.max(1, m | 0) + 'm ago' : m < 1440 ? (m / 60 | 0) + 'h ago' : (m / 1440 | 0) + 'd ago' }
const off = i => i.type === 'sell' && i.orig > i.price ? `<span class="off">-${Math.round(100 - i.price * 100 / i.orig)}%</span>` : ''
// Filter chips: ek tap mein type aur category (dobara tap = filter hatao)
export const chips = S => [['all', 'Everything'], ['free', 'Free'], ['sell', 'For sale']].map(([v, t]) => `<button class="${S.type === v ? 'on' : ''}" data-act="type" data-v="${v}">${t}</button>`).join('')
  + '<span class="sep"></span>' + Object.keys(EMOJI).map(c => `<button class="${S.cat === c ? 'on' : ''}" data-act="cat" data-v="${c}">${c}</button>`).join('')
// Bottom bar: phone par angoothe ke paas
const tabBtn = (t, S) => `<button class="${isOn(t, S) ? 'on' : ''}" data-act="tab" data-t="${t.id}">${ICONS[t.id] || ''}<span>${t.short || t.label}</span></button>`
export const tabs = S => { const l = barItems(), h = l.length >> 1
  return l.slice(0, h).map(t => tabBtn(t, S)).join('') + `<button class="plus" data-act="add" aria-label="Post something">${ICONS.plus}</button>` + l.slice(h).map(t => tabBtn(t, S)).join('') }
export const me = S => `<div class="row" style="justify-content:space-between"><h2>Your account</h2><button class="btn ghost sm" data-act="close">✕</button></div>
  <p class="meta">${esc(S.user.email)}${S.admin ? ' · admin' : ''}</p><div class="row"><button class="btn acc" data-act="mine">${S.view === 'mine' ? 'Show all items' : 'My listings'}</button><button class="btn ghost" data-act="logout">Log out</button></div>`
export const success = t => `<h2>Your listing is live</h2><p class="meta">Share it in your hostel group so it sells faster.</p><div class="row" style="margin-top:12px">
  <a class="btn acc" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent('I just listed ' + t + ' on HostelSwap: ' + location.origin)}">Share on WhatsApp</a><button class="btn ghost" data-act="close">Done</button></div>`

// Timeline: seller ki last date tak kitne din bache
export const daysLeft = i => i.available_until ? Math.ceil((new Date(i.available_until + 'T23:59:59') - Date.now()) / 864e5) : null
const leftTxt = i => { const d = daysLeft(i); return d === null ? '' : d <= 1 ? ' · last day' : ` · ${d}d left` }

// ---- hostel + how people reach you (used by the item, Wanted and Lost forms; prefix = a, d or l) ----
export const hostelOptions = (sel, withAll) => (withAll ? `<option value="">All hostels</option>` : `<option value="">Choose your hostel</option>`)
  + HOSTELS.map(h => `<option value="${h.id}" ${h.id === sel ? 'selected' : ''}>${esc(h.name)}</option>`).join('')
export const contactFields = (pre, p = {}) => `<label>Your hostel<select class="f" id="${pre}_h">${hostelOptions(p.hostel, false)}</select></label>
  <label>How should people reach you?<select class="f" id="${pre}_cm"><option value="chat">Chat only (keeps my number private)</option><option value="phone">Chat and show my number</option></select></label>
  <label>Mobile (only used if you choose to show it)<input class="f" id="${pre}_m" inputmode="numeric" maxlength="10" value="${esc(p.phone || '')}"></label>`
// Reads those three fields. Returns { err } or the columns to save.
export const readContact = (get, pre) => {
  const hostel = get(`${pre}_h`), mode = get(`${pre}_cm`), ph = get(`${pre}_m`)
  if (!hostel) return { err: 'Choose your hostel' }
  if (mode === 'phone' && !/^\d{10}$/.test(ph)) return { err: 'Enter a 10-digit mobile number to show it' }
  return { hostel, show_phone: mode === 'phone', phone: mode === 'phone' ? ph : null }
}
export const hostelFilter = S => hostelOptions(S.hostel || '', true)
// Three shortcuts under the Home hero: the things people open every day.
export const quick = S => [['menu', 'food', 'Mess menu', 'goinfo'], ['contacts', 'phone', 'Important numbers', 'goinfo'], ['inbox', 'chat', 'Messages', 'inbox']]
  .map(([v, ic, t, act]) => `<button class="qt" data-act="${act}" data-v="${v}">${ICONS[ic]}<span>${t}</span>${v === 'inbox' && S.chatUnread ? `<b class="dot">${S.chatUnread}</b>` : ''}</button>`).join('')
