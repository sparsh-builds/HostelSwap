import { imgUrl } from './items.js'
export const EMOJI = { Cooler: '❄️', Books: '📚', Bedding: '🛏️', Kitchen: '☕', Electronics: '💡', Daily: '🪣' }
export const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const pt = i => i.type === 'free' ? 'Free' : '₹' + i.price

export const nav = S => S.user
  ? `<button class="btn ${S.view === 'mine' ? 'acc' : 'ghost'} sm" data-act="mine">${S.view === 'mine' ? 'Sab items' : 'Meri listings'}</button>
     <button class="btn acc" data-act="add">+ Item daalo</button><button class="btn ghost sm" data-act="logout" title="${esc(S.user.email)}">Logout</button>`
  : `<button class="btn acc" data-act="login">Login</button>`

export const cards = items => items.map(i => `<button class="card" data-act="open" data-id="${i.id}">
  <div class="pic">${i.photos[0] ? `<img src="${esc(imgUrl(i.photos[0]))}" alt="${esc(i.title)}" loading="lazy" decoding="async">` : EMOJI[i.cat]}</div>
  <div class="cb"><h3>${esc(i.title)}</h3><div class="meta">${esc(i.cat)} · ${esc(i.cond || '')}</div>
  <div class="price ${i.type === 'free' ? 'free' : ''}">${pt(i)}${i.type === 'sell' && i.orig ? `<s>₹${i.orig}</s>` : ''}</div></div></button>`).join('')
  || '<div class="empty" style="grid-column:1/-1">Kuch nahi mila.</div>'

export function detail(i, S, gal) {
  const all = [...i.photos, ...i.docs], cur = all[gal], mine = S.user && i.owner_id === S.user.id
  return `<div class="row" style="justify-content:space-between"><h2>${esc(i.title)}</h2><button class="btn ghost sm" data-act="close" aria-label="Band karo">✕</button></div>
  <div class="price ${i.type === 'free' ? 'free' : ''}">${pt(i)}${i.type === 'sell' && i.orig ? `<s>₹${i.orig} mein liya tha</s>` : ''}</div>
  <div class="meta">${esc(i.cat)} · ${esc(i.cond || '')}</div>
  ${cur ? `<img class="main-img" src="${esc(imgUrl(cur))}" alt="Item ki photo"><div class="thumbs">${all.map((u, k) => `<img src="${esc(imgUrl(u))}" class="${k === gal ? 'on' : ''}" data-act="gal" data-k="${k}" loading="lazy" alt="${k >= i.photos.length ? 'Bill' : 'Photo'} ${k + 1}">`).join('')}</div>` : ''}
  ${i.docs.length ? `<div class="meta">Aakhri ${i.docs.length} image(s) bill/proof hain.</div>` : ''}
  <div class="box"><b>${esc(i.seller_name)}</b>
  ${i.phone ? `<div class="meta">${esc(i.phone)}</div><div class="row" style="margin-top:8px"><a class="btn acc" href="tel:+91${esc(i.phone)}">📞 Call</a>
   <a class="btn ghost" target="_blank" rel="noopener" href="https://wa.me/91${esc(i.phone)}?text=${encodeURIComponent('Hi, HostelSwap par ' + i.title + ' dekha. Abhi available hai?')}">WhatsApp</a></div>`
   : `<div class="meta">Number dekhne ke liye login karo.</div><button class="btn acc sm" data-act="login" style="margin-top:8px">Login</button>`}</div>
  ${mine ? `<div class="box"><b>Ye tumhari listing hai</b><div class="meta">Sold ho gaya to hata do.</div><button class="btn bad" data-act="del" style="margin-top:6px">Sold / Hata do</button></div>` : ''}`
}

export const form = () => `<div class="row" style="justify-content:space-between"><h2>Naya item</h2><button class="btn ghost sm" data-act="close">✕</button></div>
  <label>Item ka naam<input class="f" id="a_t" maxlength="60"></label>
  <div class="row"><label style="flex:1">Category<select class="f" id="a_c">${Object.keys(EMOJI).map(c => `<option>${c}</option>`).join('')}</select></label>
  <label style="flex:1">Type<select class="f" id="a_ty"><option value="sell">Sell</option><option value="free">Free</option></select></label></div>
  <div class="row"><label style="flex:1">Price (₹)<input class="f" id="a_p" type="number" min="0" max="100000" value="500"></label>
  <label style="flex:1">Kitne mein liya tha (₹)<input class="f" id="a_o" type="number" min="0" value="1500"></label></div>
  <label>Condition<input class="f" id="a_d" maxlength="60" placeholder="Jaise: 1 saal purana"></label>
  <label>Item ki photos (1 se 4)<input class="f" id="a_ph" type="file" accept="image/*" multiple></label>
  <label>Bill / proof (max 2, optional)<input class="f" id="a_dc" type="file" accept="image/*" multiple></label>
  <div class="row"><label style="flex:2">Naam (+ block)<input class="f" id="a_n" maxlength="40"></label>
  <label style="flex:1">Mobile (10 digit)<input class="f" id="a_m" inputmode="numeric" maxlength="10"></label></div>
  <button class="btn acc" id="go" data-act="create" style="width:100%">List karo</button>`

export const loginForm = S => {
  const title = { login: 'Login', signup: 'Naya account', verify: 'Code daalo', forgot: 'Password bhool gaye', reset: 'Naya password' }[S.mode]
  const em = `<input class="f" id="em" type="email" placeholder="tum@college.edu" autocomplete="email" value="${esc(S.mail)}">`
  const pw = a => `<input class="f" id="pw" type="password" placeholder="Password (kam se kam 8 akshar)" autocomplete="${a}" minlength="8">`
  const full = (act, txt) => `<button class="btn acc" data-act="${act}" style="width:100%">${txt}</button>`
  const link = (m, txt) => `<button class="btn ghost sm" data-act="mode" data-m="${m}">${txt}</button>`
  const body = {
    login: `${em}${pw('current-password')}${full('signin', 'Login')}<div class="row" style="margin-top:10px;justify-content:space-between">${link('signup', 'Naya account')}${link('forgot', 'Password bhool gaye?')}</div>`,
    signup: `${em}${pw('new-password')}<p class="meta">Email par ek baar code aayega. Uske baad sirf password se login.</p>${full('signup', 'Account banao')}<div style="margin-top:8px">${link('login', 'Pehle se account hai? Login')}</div>`,
    verify: `<p class="meta">${esc(S.mail)} par code bheja hai.</p><input class="f" id="cd" inputmode="numeric" maxlength="8" placeholder="Code" autocomplete="one-time-code">${full('verify', 'Confirm karo')}`,
    forgot: `<p class="meta">Email daalo, hum code bhejenge.</p>${em}${full('forgot', 'Code bhejo')}<div style="margin-top:8px">${link('login', 'Wapas login')}</div>`,
    reset: `${pw('new-password')}${full('setpw', 'Password save karo')}`
  }[S.mode]
  return `<div class="row" style="justify-content:space-between"><h2>${title}</h2><button class="btn ghost sm" data-act="close">✕</button></div>${body}`
}
