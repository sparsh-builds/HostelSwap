import { supabase } from './supabase.js'
import { esc, hostelOptions } from './ui.js'
import { HOSTELS, hostelName, MEALS, DAYS, QFIX } from './config.js'

// ---------- data ----------
export async function listMenu() { const { data, error } = await supabase.from('mess_menu').select('*'); if (error) throw error; return data }
export async function listContacts() { const { data, error } = await supabase.from('contacts').select('*').order('sort').order('created_at'); if (error) throw error; return data }
// meals = { breakfast: 'text', ... }. A filled meal is saved, an empty one is removed. hostels = ids or 'all', days = array of 0-6.
export async function saveMenu(hostels, days, meals) {
  const rows = [], gone = [], now = new Date().toISOString()
  for (const [meal, items] of Object.entries(meals)) items ? hostels.forEach(hostel => days.forEach(day => rows.push({ hostel, day, meal, items, updated_at: now }))) : gone.push(meal)
  if (rows.length) { const { error } = await supabase.from('mess_menu').upsert(rows, { onConflict: 'hostel,day,meal' }); if (error) throw error }
  if (gone.length) { const { error } = await supabase.from('mess_menu').delete().in('hostel', hostels).in('day', days).in('meal', gone); if (error) throw error }
}
// Copies one hostel's whole week onto other hostels (overwrites the same meals, leaves the rest). Returns how many rows were written.
export async function copyWeek(from, targets, allRows) {
  const src = allRows.filter(r => r.hostel === from); if (!src.length) throw new Error('Nothing to copy')
  const now = new Date().toISOString(), rows = targets.flatMap(hostel => src.map(r => ({ hostel, day: r.day, meal: r.meal, items: r.items, updated_at: now })))
  const { error } = await supabase.from('mess_menu').upsert(rows, { onConflict: 'hostel,day,meal' }); if (error) throw error
  return rows.length
}
// Meal timings live in the database (migration 010). If the table is not there yet, the defaults in config.js are used.
export async function listTimes() { const { data, error } = await supabase.from('mess_times').select('*'); if (error) return []; return data }
export async function saveTimes(rows) { const { error } = await supabase.from('mess_times').upsert(rows, { onConflict: 'meal' }); if (error) throw error }
export async function addContact(f) { const { error } = await supabase.from('contacts').insert(f); if (error) throw error }
export async function delContact(id) { const { data, error } = await supabase.from('contacts').delete().eq('id', id).select('id'); if (error) throw error; return data.length > 0 }

// ---------- helpers ----------
const mins = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m }
export const clock = t => { const [h, m] = t.split(':').map(Number); return `${(h % 12) || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}` }
// Which meal is on right now, or next: ['now'|'next', mealId, minutes left or minutes to start], or null once dinner is over.
export const nowMeal = (d = new Date(), meals = MEALS) => { const n = d.getHours() * 60 + d.getMinutes()
  for (const m of meals) if (n <= mins(m.to)) return n >= mins(m.from) ? ['now', m.id, mins(m.to) - n] : ['next', m.id, mins(m.from) - n]
  return null }
export const left = n => n >= 60 ? `${Math.floor(n / 60)} h${n % 60 ? ' ' + (n % 60) + ' min' : ''}` : `${n} min`   // 95 -> "1 h 35 min"

// A hostel's own row wins; otherwise the "all hostels" row.
export const pick = (rows, hostel, day, meal) => rows.find(r => r.hostel === hostel && r.day === day && r.meal === meal) || rows.find(r => r.hostel === 'all' && r.day === day && r.meal === meal)
export const mealList = S => MEALS.map(m => { const t = (S.times || []).find(x => x.meal === m.id); return t ? { ...m, from: t.from_t, to: t.to_t } : m })
const messHostels = HOSTELS.filter(h => h.mess)
export const defaultHostel = S => messHostels.some(h => h.id === S.profile?.hostel) ? S.profile.hostel : messHostels[0].id

// ---------- UI ----------
export const modeChips = S => [['menu', 'Mess menu'], ['contacts', 'Important numbers']].map(([v, t]) => `<button class="${S.info === v ? 'on' : ''}" data-act="imode" data-v="${v}">${t}</button>`).join('')

// Each meal has its own colour and emoji, so the page reads like the day: amber morning, green noon, coral snack time, indigo night.
const LOOK = { breakfast: ['🍳', '#F2A516', '#111B2E'], lunch: ['🍛', '#2FA66A', '#fff'], snacks: ['☕', '#EF6A57', '#fff'], dinner: ['🌙', '#5B6EE1', '#fff'] }
const bits = t => String(t || '').split(/\s*(?:\+|,|\n)\s*/).map(x => x.trim()).filter(Boolean)
const WEEKDAY = { 1: 'Monday', 2: 'Tuesday', 3: 'Wednesday', 4: 'Thursday', 5: 'Friday', 6: 'Saturday', 0: 'Sunday' }
// Date number for each day tile: the Monday-to-Sunday week that contains today.
const weekDates = () => { const t = new Date(), mon = new Date(t.getFullYear(), t.getMonth(), t.getDate() - ((t.getDay() + 6) % 7)); return DAYS.map((x, i) => [x.d, new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + i).getDate()]) }
export const nextDay = (cur, step) => DAYS[(DAYS.findIndex(x => x.d === cur) + step + DAYS.length) % DAYS.length].d
// Plain text of one hostel's day, for sharing in a hostel group.
export const menuText = S => {
  const h = S.ih || defaultHostel(S), lines = mealList(S).map(m => { const r = pick(S.mrows, h, S.iday, m.id); return r ? `${m.label} (${clock(m.from)}): ${r.items}` : null }).filter(Boolean)
  return lines.length ? `${hostelName(h)} mess, ${WEEKDAY[S.iday]}\n${lines.join('\n')}\n\nHostelSwap` : ''
}

export const menuView = S => {
  const h = S.ih || defaultHostel(S), now = new Date(), today = now.getDay(), n = now.getHours() * 60 + now.getMinutes()
  // Only the meals this hostel actually serves (some mess sheets have no snacks), so there are no empty "Not added yet" cards.
  const meals = mealList(S).filter(m => DAYS.some(x => pick(S.mrows, h, x.d, m.id)))
  const nm = S.iday === today ? nowMeal(now, meals) : null
  const cards = meals.map(m => { const r = pick(S.mrows, h, S.iday, m.id), mark = nm && nm[1] === m.id ? nm[0] : '', [ic, c, ink] = LOOK[m.id] || ['🍽️', '#888', '#fff']
    const pct = mark === 'now' ? Math.max(4, Math.min(100, Math.round((n - mins(m.from)) / (mins(m.to) - mins(m.from)) * 100))) : 0
    return `<div class="ev meal ${mark === 'now' ? 'now' : ''}" style="--mc:${c};--mi:${ink}"><div class="evb"><div class="mt"><span class="mic" aria-hidden="true">${ic}</span><b>${m.label}</b><span class="meta">${clock(m.from)} to ${clock(m.to)}</span>${mark ? `<span class="tag mtag">${mark === 'now' ? 'Now' : 'Next'}</span>` : ''}</div>
      ${r ? `<div class="bits">${bits(r.items).map(x => `<span class="bit">${esc(x)}</span>`).join('')}</div>` : '<p class="mi"><span class="meta">Not added for this day</span></p>'}
      ${pct ? `<div class="mprog" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="${m.label} time elapsed"><i style="width:${pct}%"></i></div>` : ''}</div></div>` }).join('')
  const cur = nm && mealList(S).find(m => m.id === nm[1])
  const banner = cur ? `<div class="live ${nm[0]}">${nm[0] === 'now' ? `<b>${cur.label} is on now</b><span>closes in ${left(nm[2])}</span>` : `<b>Next: ${cur.label}</b><span>starts in ${left(nm[2])}</span>`}</div>` : ''
  const dates = Object.fromEntries(weekDates())
  const tiles = DAYS.map(x => `<button class="dt ${S.iday === x.d ? 'on' : ''} ${x.d === today ? 'today' : ''}" data-act="iday" data-v="${x.d}" aria-label="${WEEKDAY[x.d]}${x.d === today ? ' (today)' : ''}"><small>${x.s}</small><b>${dates[x.d]}</b></button>`).join('')
  return `${banner}<div class="bar"><select id="ih" aria-label="Hostel">${messHostels.map(x => `<option value="${x.id}" ${x.id === h ? 'selected' : ''}>${esc(x.name)}${S.profile?.hostel === x.id ? ' (your hostel)' : ''}</option>`).join('')}</select>
    ${QFIX ? `<a class="btn ghost sm" href="${QFIX}" target="_blank" rel="noopener">Pay mess fees</a>` : ''}
    ${S.admin ? '<button class="btn ghost sm" data-act="editmenu">Manage menu</button>' : ''}</div>
    <div class="days" role="group" aria-label="Day">${tiles}</div>
    <div class="dayhead"><h3>${WEEKDAY[S.iday]}${S.iday === today ? ' (today)' : ''}</h3>${S.iday !== today ? '<button class="btn ghost sm" data-act="iday" data-v="' + today + '">Back to today</button>' : ''}${meals.length ? '<button class="btn ghost sm" data-act="sharemenu">Share</button>' : ''}</div>
    ${meals.length ? `<div class="stack mealstack ${S.dir || ''}">${cards}</div><p class="meta swipe">Swipe left or right to change the day.</p>` : `<div class="empty">The ${esc(hostelName(h))} mess menu has not been added yet.${S.admin ? '<br>Tap <b>Manage menu</b> to add it.' : ''}</div>`}`
}
export const contactsView = S => {
  const c = S.ic ?? (HOSTELS.some(h => h.id === S.profile?.hostel && h.id !== 'X') ? S.profile.hostel : ''), list = S.crows.filter(r => !c || r.hostel === 'all' || r.hostel === c)
  return `<div class="bar"><select id="ic" aria-label="Hostel">${hostelOptions(c, true)}</select>${S.admin ? '<button class="btn ghost sm" data-act="addcontact">Add number</button>' : ''}</div>
    <div class="stack">${list.map(r => `<div class="ev ct"><div class="evb"><h3>${esc(r.name)}</h3><div class="meta">${esc(r.role || '')}${r.role ? ' · ' : ''}${r.hostel === 'all' ? 'All hostels' : esc(hostelName(r.hostel))}</div></div>
      <a class="btn acc sm" href="tel:${esc(r.phone)}">Call</a>${S.admin ? `<button class="btn ghost sm" data-act="delcontact" data-id="${r.id}" aria-label="Remove">🗑</button>` : ''}</div>`).join('')
      || `<div class="empty">No numbers added yet.${S.admin ? '<br>Tap <b>Add number</b> to add the warden, guard room, medical and more.' : ''}</div>`}</div>`
}
const head = t => `<div class="row" style="justify-content:space-between"><h2>${t}</h2><button class="btn ghost sm" data-act="close">✕</button></div>`
const pk = (name, val, label, on) => `<label class="pk"><input type="checkbox" name="${name}" value="${val}" ${on ? 'checked' : ''}>${label}</label>`
export const menuForm = S => { const h0 = S.ih || defaultHostel(S)
  return head('Mess dashboard') + `<div class="box"><h3>Edit the menu</h3>
  <p class="meta">Tick the hostels and days this menu is for, type the meals, save. One save can update many hostels and days.</p>
  <b class="meta">Hostels</b><div class="pks">${pk('mf_hs', 'all', 'Default (all hostels)', false)}${messHostels.map(h => pk('mf_hs', h.id, esc(h.name), h.id === h0)).join('')}</div>
  <b class="meta">Days</b><div class="pks">${DAYS.map(x => pk('mf_ds', x.d, x.s, x.d === S.iday)).join('')}<button type="button" class="btn ghost sm" data-act="alldays">All days</button></div>
  ${mealList(S).map(m => `<label>${m.label}<textarea class="f" id="mf_${m.id}" rows="2" maxlength="300" placeholder="Poha, tea, banana"></textarea></label>`).join('')}
  <p class="meta">Leave a meal empty to remove it. A hostel's own menu replaces the default one for that hostel.</p>
  <button class="btn acc" data-act="savemenu" style="width:100%">Save menu</button></div>
  <div class="box"><h3>Copy a whole week</h3><p class="meta">Same menu in several hostels? Copy one hostel's full week to the others.</p>
  <label>Copy from<select class="f" id="cw_f">${messHostels.map(h => `<option value="${h.id}" ${h.id === h0 ? 'selected' : ''}>${esc(h.name)}</option>`).join('')}</select></label>
  <b class="meta">Copy to</b><div class="pks">${messHostels.map(h => pk('cw_t', h.id, esc(h.name), false)).join('')}</div>
  <button class="btn ghost" data-act="copyweek" style="width:100%">Copy week</button></div>
  <div class="box"><h3>Meal timings</h3><p class="meta">Used for the Now and Next labels. Applies to every hostel.</p>
  ${mealList(S).map(m => `<div class="row"><b style="flex:1;min-width:90px">${m.label}</b><input class="f tm" id="mt_${m.id}_f" type="time" value="${m.from}" aria-label="${m.label} from"><span class="meta">to</span><input class="f tm" id="mt_${m.id}_t" type="time" value="${m.to}" aria-label="${m.label} to"></div>`).join('')}
  <button class="btn ghost" data-act="savetimes" style="width:100%;margin-top:6px">Save timings</button></div>`
}
const checked = n => [...document.querySelectorAll(`input[name="${n}"]:checked`)].map(i => i.value)
export const picked = { hostels: () => checked('mf_hs'), days: () => checked('mf_ds').map(Number), targets: () => checked('cw_t') }
// Fill the four boxes from what is already saved for the first ticked hostel and day (only until the admin starts typing).
export const fillMenuForm = S => {
  const h = checked('mf_hs')[0], d = checked('mf_ds').map(Number)[0]
  MEALS.forEach(m => { const r = h !== undefined && d !== undefined ? S.mrows.find(x => x.hostel === h && x.day === d && x.meal === m.id) : null; const el = document.querySelector('#mf_' + m.id); if (el) el.value = r ? r.items : '' })
}
export const contactForm = () => head('Add an important number') + `<label>Name<input class="f" id="c_n" maxlength="60" placeholder="Warden office, Guard room, Medical room"></label>
  <label>Role (optional)<input class="f" id="c_r" maxlength="60" placeholder="Emergency, Plumber, Electrician"></label>
  <label>Phone number<input class="f" id="c_p" inputmode="tel" maxlength="16" placeholder="Digits only, with STD code for landlines"></label>
  <label>For<select class="f" id="c_h">${hostelOptions('', true)}</select></label>
  <button class="btn acc" data-act="createcontact" style="width:100%">Save number</button>`
