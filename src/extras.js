import { supabase } from './supabase.js'
import { esc, ago } from './ui.js'
import { uuid } from './items.js'

// ---------- data ----------
export const isAdmin = async uid => { if (!uid) return false
  const { data } = await supabase.from('admins').select('user_id').eq('user_id', uid).maybeSingle(); return !!data }
export async function listEvents() {   // aaj se ek din pehle tak ke events, date ke hisaab se
  const since = new Date(Date.now() - 864e5).toISOString()
  const { data, error } = await supabase.from('events').select('*').gte('starts_at', since).order('starts_at').limit(50)
  if (error) throw error; return data }
export async function addEvent(e) { const { error } = await supabase.from('events').insert(e); if (error) throw error }
async function delRow(table, id) { const { data, error } = await supabase.from(table).delete().eq('id', id).select('id'); if (error) throw error; return data.length > 0 }
export const delEvent = id => delRow('events', id)
export async function listNotes(q) {
  let qb = supabase.from('notes').select('*').order('created_at', { ascending: false }).limit(50)
  if (q) { const t = q.replace(/[%,()]/g, ' '); qb = qb.or(`title.ilike.%${t}%,subject.ilike.%${t}%`) }
  const { data, error } = await qb; if (error) throw error; return data }
export async function addNote(uid, f, file) {
  const path = `${uid}/${uuid()}.pdf`
  const up = await supabase.storage.from('notes').upload(path, file, { contentType: 'application/pdf' }); if (up.error) throw up.error
  const { error } = await supabase.from('notes').insert({ ...f, file_path: path, size_kb: Math.max(1, Math.round(file.size / 1024)) })
  if (error) { await supabase.storage.from('notes').remove([path]); throw error } }
export async function delNote(n) { if (!(await delRow('notes', n.id))) return false; await supabase.storage.from('notes').remove([n.file_path]); return true }
const noteUrl = p => supabase.storage.from('notes').getPublicUrl(p).data.publicUrl

// ---------- UI ----------
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const KIND = { tournament: 'Tournament', club: 'Club event', cultural: 'Cultural', notice: 'Notice' }
const empty = t => `<div class="empty">${t}</div>`
export const eventCards = (list, S) => list.map(e => { const d = new Date(e.starts_at)
  return `<div class="ev"><div class="date"><b>${d.getDate()}</b>${MON[d.getMonth()]}</div><div class="evb"><span class="tag">${KIND[e.kind]}</span><h3>${esc(e.title)}</h3>
  <div class="meta">${d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} at ${esc(e.venue)}</div>${e.description ? `<p>${esc(e.description)}</p>` : ''}
  <a class="btn ghost sm" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(e.title + ' on ' + d.getDate() + ' ' + MON[d.getMonth()] + ' at ' + e.venue + ' | HostelSwap')}">Share</a>
  ${S.admin ? `<button class="btn ghost sm" data-act="delev" data-id="${e.id}">Remove</button>` : ''}</div></div>` }).join('') || empty('No upcoming events yet.')
export const noteCards = (list, S) => list.map(n => `<div class="note"><div class="ico" aria-hidden="true">PDF</div><div class="nb"><h3>${esc(n.title)}</h3>
  <div class="meta">${esc(n.subject)} · Sem ${n.sem} · ${n.size_kb > 1024 ? (n.size_kb / 1024).toFixed(1) + ' MB' : n.size_kb + ' KB'} · by ${esc(n.by_name)} · ${ago(n.created_at)}</div></div>
  <a class="btn acc sm" href="${esc(noteUrl(n.file_path))}" target="_blank" rel="noopener">Download</a>
  ${S.user && (n.owner_id === S.user.id || S.admin) ? `<button class="btn ghost sm" data-act="delnote" data-id="${n.id}" aria-label="Delete">🗑</button>` : ''}</div>`).join('') || empty('No notes yet. Be the first to share!')
const head = t => `<div class="row" style="justify-content:space-between"><h2>${t}</h2><button class="btn ghost sm" data-act="close">✕</button></div>`
export const eventForm = () => head('Post an event') + `<label>Title<input class="f" id="e_t" maxlength="80" placeholder="Inter-block cricket final"></label>
  <label>Type<select class="f" id="e_k">${Object.entries(KIND).map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select></label>
  <label>Date &amp; time<input class="f" id="e_d" type="datetime-local"></label><label>Venue<input class="f" id="e_v" maxlength="80" placeholder="Hostel ground"></label>
  <label>Details (optional)<textarea class="f" id="e_x" maxlength="400" rows="3"></textarea></label><button class="btn acc" data-act="createev" style="width:100%">Post event</button>`
export const noteForm = () => head('Share notes') + `<label>Title<input class="f" id="n_t" maxlength="80" placeholder="DBMS unit 3 handwritten notes"></label>
  <div class="row"><label style="flex:2">Subject<input class="f" id="n_s" maxlength="40"></label><label style="flex:1">Semester<select class="f" id="n_m">${[1, 2, 3, 4, 5, 6, 7, 8].map(n => `<option>${n}</option>`).join('')}</select></label></div>
  <label>Your name<input class="f" id="n_n" maxlength="40"></label><label>PDF file (max 5 MB)<input class="f" id="n_f" type="file" accept="application/pdf"></label>
  <button class="btn acc" data-act="createnote" style="width:100%">Share notes</button>`
