import { supabase } from './supabase.js'
import { esc, ago, contactFields } from './ui.js'
import { hostelName } from './config.js'
import { withPhones } from './items.js'

const COLS = 'id,created_at,owner_id,title,details,kind,needed_from,needed_by,budget,by_name,hostel,show_phone'
const today = () => new Date().toLocaleDateString('en-CA')   // aaj ki date (YYYY-MM-DD), local timezone mein
export async function listNeeds() {   // phones come from reveal_contact(); expired requests stay hidden
  const { data, error } = await supabase.from('needs').select(COLS)
    .or(`needed_by.is.null,needed_by.gte.${today()}`).order('created_at', { ascending: false }).limit(50)
  if (error) throw error; return withPhones(data) }
export async function addNeed(f) { const { error } = await supabase.from('needs').insert(f); if (error) throw error }
export async function delNeed(id) { const { data, error } = await supabase.from('needs').delete().eq('id', id).select('id'); if (error) throw error; return data.length > 0 }

const KIND = { borrow: 'Borrow', buy: 'Wants to buy' }
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const days = s => Math.round((new Date(s + 'T12:00:00') - new Date(today() + 'T12:00:00')) / 864e5)
// Countdown: pehle "kab shuru", shuru ho gaya to "kitne din bache". Do din ya kam bache to laal (urgent).
const when = d => {
  if (d.needed_from && days(d.needed_from) > 0) { const n = days(d.needed_from); return [n === 1 ? 'starts tomorrow' : `starts in ${n} days`, n <= 2] }
  if (d.needed_by) { const n = days(d.needed_by); return [n === 0 ? 'last day today' : n === 1 ? 'until tomorrow' : `${n} days left`, n <= 1] }
  return null
}
const badge = d => { const s = d.needed_from || d.needed_by; if (!s) return ''; const t = new Date(s + 'T12:00:00'); return `<div class="date"><b>${t.getDate()}</b>${MON[t.getMonth()]}</div>` }
const fmt = d => new Date(d + 'T12:00:00').toLocaleDateString([], { day: 'numeric', month: 'short' })
export const modeChips = S => [['shop', 'For sale'], ['wanted', 'Wanted']].map(([v, t]) => `<button class="${S.board === v ? 'on' : ''}" data-act="board" data-v="${v}">${t}</button>`).join('')
export const needCards = (list, S) => list.map(d => {
  const mine = S.user && d.owner_id === S.user.id
  const contact = `<b>${esc(d.phone)}</b><a class="btn acc sm" href="tel:+91${esc(d.phone)}">Call</a>
    <a class="btn ghost sm" target="_blank" rel="noopener" href="https://wa.me/91${esc(d.phone)}?text=${encodeURIComponent('Hi, I saw your request for ' + d.title + ' on HostelSwap. I can help.')}">WhatsApp</a>`
  const w = when(d)
  return `<div class="ev">${badge(d)}<div class="evb"><span class="tag">${KIND[d.kind]}</span>${w ? ` <span class="left ${w[1] ? 'urgent' : ''}" style="margin:0">${w[0]}</span>` : ''}<h3>${esc(d.title)}</h3>${d.details ? `<p>${esc(d.details)}</p>` : ''}
  <div class="meta">${d.needed_from && d.needed_by ? '' + (d.needed_from === d.needed_by ? 'only on ' + fmt(d.needed_from) : fmt(d.needed_from) + ' to ' + fmt(d.needed_by)) + ' · ' : d.needed_by ? 'needed by ' + fmt(d.needed_by) + ' · ' : ''}${d.budget ? 'up to ₹' + d.budget + ' · ' : ''}${esc(d.by_name)}${d.hostel ? ' · ' + esc(hostelName(d.hostel)) : ''} · ${ago(d.created_at)}</div>
  <div class="row" style="margin-top:10px">${mine ? '' : `${S.revealed.has(d.id) && d.phone ? contact : ''}<button class="btn acc sm" data-act="chat" data-k="need" data-id="${d.id}">I can help</button>${d.show_phone && !(S.revealed.has(d.id) && d.phone) ? `<button class="btn ghost sm" data-act="help" data-id="${d.id}">Show number</button>` : ''}`}
  ${mine || S.admin ? `<button class="btn ghost sm" data-act="delneed" data-id="${d.id}">Remove</button>` : ''}</div></div></div>` }).join('')
  || '<div class="empty">No requests right now. Need something? Use Post and ask.</div>'
export const needForm = p => `<div class="row" style="justify-content:space-between"><h2>I need…</h2><button class="btn ghost sm" data-act="close">✕</button></div>
  <div class="chips" style="padding-bottom:8px">${[['Calculator', 'Scientific calculator (exam)'], ['Blazer', 'Blazer'], ['Lab coat', 'Lab coat'], ['Drafter', 'Engineering drafter'], ['Book', 'Textbook for a week']].map(([l, t]) => `<button type="button" data-act="tpl" data-t="${esc(t)}">${l}</button>`).join('')}</div>
  <label>What do you need?<input class="f" id="d_t" maxlength="80" placeholder="Blazer for an interview, scientific calculator…"></label>
  <label>Type<select class="f" id="d_k"><option value="borrow">Borrow for a while</option><option value="buy">Want to buy</option></select></label>
  <label>Details (optional)<textarea class="f" id="d_x" maxlength="300" rows="2" placeholder="Size, model, how long…"></textarea></label>
  <div class="row"><label style="flex:1">From<input class="f" id="d_f" type="date" min="${today()}"></label><label style="flex:1">Until<input class="f" id="d_d" type="date" min="${today()}"></label></div>
  <label>Budget ₹ (optional)<input class="f" id="d_b" type="number" min="0" max="100000"></label>
  <label>Your name (+ block)<input class="f" id="d_n" maxlength="40" value="${esc(p.name ? p.name + (p.block ? ', ' + p.block : '') : '')}"></label>
  ${contactFields('d', p)}
  <button class="btn acc" data-act="createneed" style="width:100%">Post request</button>`
