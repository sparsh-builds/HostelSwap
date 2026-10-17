import { supabase } from './supabase.js'
import { esc, ago, contactFields } from './ui.js'
import { hostelName } from './config.js'
import { withPhones, imgUrl, upload } from './items.js'

const COLS = 'id,created_at,owner_id,kind,title,details,place,happened_on,photo,by_name,resolved,hostel,show_phone'
const today = () => new Date().toLocaleDateString('en-CA')
const fmt = d => new Date(d + 'T12:00:00').toLocaleDateString([], { day: 'numeric', month: 'short' })

// Open posts from the last 30 days. Phones come from reveal_contact(), never from this query.
export async function listLF(kind) {
  let q = supabase.from('lostfound').select(COLS).eq('resolved', false)
    .gte('created_at', new Date(Date.now() - 30 * 864e5).toISOString()).order('created_at', { ascending: false }).limit(50)
  if (kind !== 'all') q = q.eq('kind', kind)
  const { data, error } = await q
  if (error) throw error
  return withPhones(data)
}
export async function addLF(uid, f, file) {
  const photo = file ? await upload(uid, file) : null
  const { error } = await supabase.from('lostfound').insert({ ...f, photo })
  if (error) { if (photo) await supabase.storage.from('photos').remove([photo]); throw error }
}
export async function resolveLF(id) {
  const { data, error } = await supabase.from('lostfound').update({ resolved: true }).eq('id', id).select('id')
  if (error) throw error; return data.length > 0
}
export async function delLF(post) {
  const { data, error } = await supabase.from('lostfound').delete().eq('id', post.id).select('id')
  if (error) throw error
  if (data.length && post.photo) await supabase.storage.from('photos').remove([post.photo])
  return data.length > 0
}

export const lfChips = S => [['all', 'All'], ['lost', 'Lost'], ['found', 'Found']]
  .map(([v, t]) => `<button class="${S.lfk === v ? 'on' : ''}" data-act="lfkind" data-v="${v}">${t}</button>`).join('')

export const lfCards = (list, S) => list.map(d => {
  const mine = S.user && d.owner_id === S.user.id
  const msg = encodeURIComponent(d.kind === 'found' ? `Hi, I think the ${d.title} you found on HostelSwap is mine.` : `Hi, I may have seen the ${d.title} you lost. Posted on HostelSwap.`)
  const contact = `<b>${esc(d.phone)}</b><a class="btn acc sm" href="tel:+91${esc(d.phone)}">Call</a>
    <a class="btn ghost sm" target="_blank" rel="noopener" href="https://wa.me/91${esc(d.phone)}?text=${msg}">WhatsApp</a>`
  const act = mine ? `<button class="btn acc sm" data-act="lfdone" data-id="${d.id}">${d.kind === 'found' ? 'Returned to owner' : 'I got it back'}</button><button class="btn ghost sm" data-act="lfdel" data-id="${d.id}">Remove</button>`
    : `${S.revealed.has(d.id) && d.phone ? contact : ''}<button class="btn acc sm" data-act="chat" data-k="lost" data-id="${d.id}">${d.kind === 'found' ? 'This is mine' : 'I have seen it'}</button>${d.show_phone && !(S.revealed.has(d.id) && d.phone) ? `<button class="btn ghost sm" data-act="lfcontact" data-id="${d.id}">Show number</button>` : ''}${S.admin ? `<button class="btn ghost sm" data-act="lfdel" data-id="${d.id}">Remove</button>` : ''}`
  return `<div class="ev lf">${d.photo ? `<img class="lfp" src="${esc(imgUrl(d.photo))}" alt="" loading="lazy">` : `<div class="lfp none ${d.kind}" aria-hidden="true">${d.kind === 'found' ? 'Found' : 'Lost'}</div>`}
  <div class="evb"><span class="tag ${d.kind}">${d.kind === 'found' ? 'Found' : 'Lost'}</span><h3>${esc(d.title)}</h3>${d.details ? `<p>${esc(d.details)}</p>` : ''}
  <div class="meta">${d.kind === 'found' ? 'Found' : 'Lost'} on ${fmt(d.happened_on)} near ${esc(d.place)} · ${esc(d.by_name)}${d.hostel ? ' · ' + esc(hostelName(d.hostel)) : ''} · ${ago(d.created_at)}</div>
  <div class="row" style="margin-top:10px">${act}</div></div></div>`
}).join('') || '<div class="empty">Nothing posted right now. Lost or found something? Use Post.</div>'

export const lfForm = p => `<div class="row" style="justify-content:space-between"><h2>Lost or found</h2><button class="btn ghost sm" data-act="close">✕</button></div>
  <div class="chips" style="padding-bottom:8px" id="l_kind"><button type="button" class="on" data-act="lfpick" data-v="lost">I lost something</button><button type="button" data-act="lfpick" data-v="found">I found something</button></div>
  <label>What is it?<input class="f" id="l_t" maxlength="80" placeholder="Black wallet, room keys, calculator…"></label>
  <label>Where?<input class="f" id="l_p" maxlength="60" placeholder="Block C canteen, ground, library…"></label>
  <label>When?<input class="f" id="l_d" type="date" max="${today()}" value="${today()}"></label>
  <label>Details (optional)<textarea class="f" id="l_x" maxlength="300" rows="2" placeholder="Colour, brand, anything that helps"></textarea></label>
  <p class="meta" id="l_tip" style="margin:-4px 0 10px">Do not post ID numbers or full names from cards. The real owner should be able to tell you those.</p>
  <label>Photo (optional)<input class="f" id="l_ph" type="file" accept="image/*"></label>
  <label>Your name (and block)<input class="f" id="l_n" maxlength="40" value="${esc(p.name ? p.name + (p.block ? ', ' + p.block : '') : '')}"></label>
  ${contactFields('l', p)}
  <button class="btn acc" data-act="createlf" style="width:100%">Post</button>`
