import { imgUrl } from './items.js'
import { SECTIONS } from './sections.js'
export const EMOJI = { Cooler: '❄️', Books: '📚', Bedding: '🛏️', Kitchen: '☕', Electronics: '💡', Daily: '🪣' }
export const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const pt = i => i.type === 'free' ? 'Free' : '₹' + i.price

export const nav = S => S.user ? '' : `<button class="btn acc sm" data-act="login">Login</button>`

export const cards = (items, S = {}) => items.map(i => `<button class="card" data-act="open" data-id="${i.id}">
  <div class="pic"><span class="heart ${S.saved?.has(i.id) ? 'on' : ''}" data-act="save" data-id="${i.id}" role="button" aria-label="Save">♥</span>${i.type === 'free' ? '<span class="badge">FREE</span>' : ''}${i.photos[0] ? `<img src="${esc(imgUrl(i.photos[0]))}" alt="${esc(i.title)}" loading="lazy" decoding="async">` : EMOJI[i.cat]}</div>
  <div class="cb"><h3>${esc(i.title)}</h3><div class="meta">${esc(i.cat)} · ${ago(i.created_at)}${i.docs.length ? ' · 🧾 bill' : ''}${leftTxt(i)}</div>
  <div class="price ${i.type === 'free' ? 'free' : ''}">${pt(i)}${i.type === 'sell' && i.orig ? `<s>₹${i.orig}</s>` : ''}${off(i)}</div></div></button>`).join('')
  || '<div class="empty" style="grid-column:1/-1">Nothing here yet.</div>'

export function detail(i, S, gal) {
  const all = [...i.photos, ...i.docs], cur = all[gal], mine = S.user && i.owner_id === S.user.id
  return `<div class="row" style="justify-content:space-between"><h2>${esc(i.title)}</h2><button class="btn ghost sm" data-act="close" aria-label="Close">✕</button></div>
  <div class="price ${i.type === 'free' ? 'free' : ''}">${pt(i)}${i.type === 'sell' && i.orig ? `<s>was ₹${i.orig}</s>` : ''}</div>
  <div class="meta">${esc(i.cat)} · ${esc(i.cond || '')}</div>
  ${i.available_until ? `<div class="left ${daysLeft(i) <= 3 ? 'urgent' : ''}">⏳ Seller leaves on ${new Date(i.available_until + 'T12:00:00').toLocaleDateString([], { day: 'numeric', month: 'short' })}. Buy before then.</div>` : ''}
  ${cur ? `<img class="main-img" src="${esc(imgUrl(cur))}" alt="Item ki photo"><div class="thumbs">${all.map((u, k) => `<img src="${esc(imgUrl(u))}" class="${k === gal ? 'on' : ''}" data-act="gal" data-k="${k}" loading="lazy" alt="${k >= i.photos.length ? 'Bill' : 'Photo'} ${k + 1}">`).join('')}</div>` : ''}
  ${i.docs.length ? `<div class="meta">The last ${i.docs.length} image(s) are the bill / proof.</div>` : ''}
  <div class="row" style="margin-top:10px"><button class="btn ghost sm ${S.saved?.has(i.id) ? 'on' : ''}" data-act="save" data-id="${i.id}">♥ Save</button><a class="btn ghost sm" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(i.title + ' - ' + pt(i) + ' on HostelSwap: ' + location.origin + '/#item=' + i.id)}">Share on WhatsApp</a></div>
  ${mine ? '' : S.revealed.has(i.id) && i.phone
    ? `<div class="box reveal"><b>${esc(i.seller_name)}</b><div class="meta">${esc(i.phone)}</div>
       <div class="row" style="margin-top:8px"><a class="btn acc" href="tel:+91${esc(i.phone)}">📞 Call</a>
       <a class="btn ghost" target="_blank" rel="noopener" href="https://wa.me/91${esc(i.phone)}?text=${encodeURIComponent('Hi, I saw ' + i.title + ' on HostelSwap. Is it still available?')}">WhatsApp</a></div><div class="meta" style="margin-top:8px">🛡 Meet in a public spot in the hostel and pay only after you see the item.</div></div>`
    : `<button class="btn acc interest" data-act="interested" data-id="${i.id}" style="width:100%;margin-top:14px">👋 I'm interested</button>
       <p class="meta" style="text-align:center">Listed by <b>${esc(i.seller_name)}</b>. ${S.user ? 'Tap to get their contact.' : 'You will log in first, then come right back here.'}</p>`}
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
  <div class="row"><label style="flex:2">Your name (+ block)<input class="f" id="a_n" maxlength="40" value="${esc(p.name ? p.name + (p.block ? ', ' + p.block : '') : '')}"></label>
  <label style="flex:1">Mobile (10 digits)<input class="f" id="a_m" inputmode="numeric" maxlength="10" value="${esc(p.phone || '')}"></label></div>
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
  return `<div class="row" style="justify-content:space-between"><h2>${title}</h2><button class="btn ghost sm" data-act="close">✕</button></div>${S.pending && ['login', 'signup'].includes(S.mode) ? '<p class="meta">Log in to contact the seller. You will come right back to this item.</p>' : ''}${body}`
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
export const chips = S => [['all', 'Everything'], ['free', '🎁 Free'], ['sell', '💰 For sale']].map(([v, t]) => `<button class="${S.type === v ? 'on' : ''}" data-act="type" data-v="${v}">${t}</button>`).join('')
  + '<span class="sep"></span>' + Object.entries(EMOJI).map(([c, e]) => `<button class="${S.cat === c ? 'on' : ''}" data-act="cat" data-v="${c}">${e} ${c}</button>`).join('')
// Bottom bar: phone par angoothe ke paas
const tabBtn = (t, S) => `<button class="${S.tab === t.id ? 'on' : ''}" data-act="tab" data-t="${t.id}"><i>${t.icon}</i>${t.label}${t.id === 'me' && S.unread ? `<b class="dot">${S.unread}</b>` : ''}</button>`
export const tabs = S => { const h = SECTIONS.length >> 1
  return SECTIONS.slice(0, h).map(t => tabBtn(t, S)).join('') + '<button class="plus" data-act="add" aria-label="Add">＋</button>' + SECTIONS.slice(h).map(t => tabBtn(t, S)).join('') }
export const me = S => `<div class="row" style="justify-content:space-between"><h2>Your account</h2><button class="btn ghost sm" data-act="close">✕</button></div>
  <p class="meta">${esc(S.user.email)}${S.admin ? ' · admin' : ''}</p><div class="row"><button class="btn acc" data-act="mine">${S.view === 'mine' ? 'Show all items' : 'My listings'}</button><button class="btn ghost" data-act="logout">Log out</button></div>`
export const success = t => `<h2>🎉 Your listing is live</h2><p class="meta">Share it in your hostel group so it sells faster.</p><div class="row" style="margin-top:12px">
  <a class="btn acc" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent('I just listed ' + t + ' on HostelSwap: ' + location.origin)}">Share on WhatsApp</a><button class="btn ghost" data-act="close">Done</button></div>`

// Timeline: seller ki last date tak kitne din bache
export const daysLeft = i => i.available_until ? Math.ceil((new Date(i.available_until + 'T23:59:59') - Date.now()) / 864e5) : null
const leftTxt = i => { const d = daysLeft(i); return d === null ? '' : d <= 1 ? ' · ⏳ last day' : ` · ⏳ ${d}d left` }
