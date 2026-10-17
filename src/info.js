import { supabase } from './supabase.js'
import { esc, hostelOptions } from './ui.js'
import { HOSTELS, hostelName, MEALS, DAYS } from './config.js'

// ---------- data ----------
export async function listMenu() { const { data, error } = await supabase.from('mess_menu').select('*'); if (error) throw error; return data }
export async function listContacts() { const { data, error } = await supabase.from('contacts').select('*').order('sort').order('created_at'); if (error) throw error; return data }

export async function saveMenu(hostel, days, meals) {
  const rows = [], gone = []
  for (const [meal, items] of Object.entries(meals)) items ? days.forEach(day => rows.push({ hostel, day, meal, items, updated_at: new Date().toISOString() })) : gone.push(meal)
  if (rows.length) { const { error } = await supabase.from('mess_menu').upsert(rows, { onConflict: 'hostel,day,meal' }); if (error) throw error }
  if (gone.length) { const { error } = await supabase.from('mess_menu').delete().eq('hostel', hostel).in('day', days).in('meal', gone); if (error) throw error }
}
export async function addContact(f) { const { error } = await supabase.from('contacts').insert(f); if (error) throw error }
export async function delContact(id) { const { data, error } = await supabase.from('contacts').delete().eq('id', id).select('id'); if (error) throw error; return data.length > 0 }

// ---------- helpers ----------
const mins = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m }
export const clock = t => { const [h, m] = t.split(':').map(Number); return `${(h % 12) || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}` }

// Live meal check (Now, Next with countdown/status)
export const nowMeal = (d = new Date(), meals = MEALS) => { 
  const n = d.getHours() * 60 + d.getMinutes()
  for (const m of meals) {
    const start = mins(m.from), end = mins(m.to)
    if (n <= end) {
      return [n >= start ? 'now' : 'next', m.id, n >= start ? end - n : start - n]
    }
  }
  return null 
}

export const pick = (rows, hostel, day, meal) => rows.find(r => r.hostel === hostel && r.day === day && r.meal === meal) || rows.find(r => r.hostel === 'all' && r.day === day && r.meal === meal)
const messHostels = HOSTELS.filter(h => h.mess)

// Auto-select user's saved hostel from profile, otherwise fallback to first hostel
export const defaultHostel = S => {
  if (S.profile?.hostel && messHostels.some(h => h.id === S.profile.hostel)) {
    return S.profile.hostel
  }
  return messHostels[0].id
}

// ---------- UI ----------
export const modeChips = S => [['menu', 'Mess menu'], ['contacts', 'Important numbers']].map(([v, t]) => `<button class="${S.info === v ? 'on' : ''}" data-act="imode" data-v="${v}">${t}</button>`).join('')

export const menuView = S => {
  // Agar user ne manually select nahi kiya, toh uske profile wala hostel auto-pick ho jayega
  const h = S.ih || defaultHostel(S)
  const today = new Date().getDay()
  const meals = MEALS.filter(m => DAYS.some(x => pick(S.mrows, h, x.d, m.id)))
  const nm = S.iday === today ? nowMeal(new Date(), meals) : null

  // Interactive Live Alert Banner
  let alertBanner = ''
  if (S.iday === today && nm) {
    const [status, mealId, timeDiff] = nm
    const currentMealObj = MEALS.find(m => m.id === mealId)
    if (status === 'now') {
      alertBanner = `<div class="box" style="background: var(--acc); color: #1B1F4B; font-weight: 700; display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px; box-shadow: var(--sh);">
        <span>🔥 LIVE: ${currentMealObj?.label} is open right now!</span>
        <span style="font-size: 13px; background: rgba(0,0,0,0.1); padding: 4px 8px; border-radius: 8px;">Closes in ~${timeDiff} mins</span>
      </div>`
    } else {
      alertBanner = `<div class="box" style="border-color: var(--acc); margin-bottom: 14px;">
        <span style="font-size: 13px; color: var(--mute);">⏳ Next up: <b>${currentMealObj?.label}</b> starts in about ${timeDiff} mins.</span>
      </div>`
    }
  }

  const cards = meals.map(m => { 
    const r = pick(S.mrows, h, S.iday, m.id)
    const mark = nm && nm[1] === m.id ? nm[0] : ''
    return `<div class="ev meal ${mark === 'now' ? 'now' : ''}" style="${mark === 'now' ? 'border: 2px solid var(--acc); background: color-mix(in srgb, var(--card) 95%, var(--acc));' : ''}">
      <div class="evb">
        <div class="mt">
          <b>${m.label}</b>
          <span class="meta">${clock(m.from)} to ${clock(m.to)}</span>
          ${mark ? `<span class="tag" style="${mark === 'now' ? 'background: var(--acc); color: #1B1F4B;' : ''}">${mark === 'now' ? '⚡ Happening Now' : '⏰ Up Next'}</span>` : ''}
        </div>
        <p class="mi" style="margin-top: 8px; font-size: 15px;">${r ? esc(r.items) : '<span class="meta">Not added for this day</span>'}</p>
      </div>
    </div>` 
  }).join('')

  return `${alertBanner}
    <div class="bar">
      <select id="ih" aria-label="Hostel">
        ${messHostels.map(x => `<option value="${x.id}" ${x.id === h ? 'selected' : ''}>${esc(x.name)}${S.profile?.hostel === x.id ? '(Your Hostel)' : ''}</option>`).join('')}
      </select>
      <a class="btn acc sm" href="https://www.eduqfix.com/PayDirect/#/student" target="_blank" rel="noopener">Pay Mess Fees (Qfix)</a>
      ${S.admin ? '<button class="btn ghost sm" data-act="editmenu">Edit menu</button>' : ''}
    </div>
    <div class="chips">${DAYS.map(x => `<button class="${S.iday === x.d ? 'on' : ''}" data-act="iday" data-v="${x.d}">${x.s}${x.d === today ? ' (today)' : ''}</button>`).join('')}</div>
    ${meals.length ? `<div class="stack">${cards}</div>` : `<div class="empty">The ${esc(hostelName(h))} mess menu has not been added yet.${S.admin ? '<br>Tap <b>Edit menu</b> to add it.' : ''}</div>`}`
}

export const contactsView = S => {
  const c = S.ic ?? (HOSTELS.some(h => h.id === S.profile?.hostel && h.id !== 'X') ? S.profile.hostel : ''), list = S.crows.filter(r => !c || r.hostel === 'all' || r.hostel === c)
  return `<div class="bar"><select id="ic" aria-label="Hostel">${hostelOptions(c, true)}</select>${S.admin ? '<button class="btn ghost sm" data-act="addcontact">Add number</button>' : ''}</div>
    <div class="stack">${list.map(r => `<div class="ev ct"><div class="evb"><h3>${esc(r.name)}</h3><div class="meta">${esc(r.role || '')}${r.role ? ' · ' : ''}${r.hostel === 'all' ? 'All hostels' : esc(hostelName(r.hostel))}</div></div>
    <a class="btn acc sm" href="tel:${esc(r.phone)}">Call</a>${S.admin ? `<button class="btn ghost sm" data-act="delcontact" data-id="${r.id}" aria-label="Remove">🗑</button>` : ''}</div>`).join('')
    || `<div class="empty">No numbers added yet.${S.admin ? '<br>Tap <b>Add number</b> to add the warden, guard room, medical and more.' : ''}</div>`}</div>`
}

const head = t => `<div class="row" style="justify-content:space-between"><h2>${t}</h2><button class="btn ghost sm" data-act="close">✕</button></div>`

export const menuForm = S => head('Edit mess menu') + `<label>Hostel<select class="f" id="mf_h"><option value="all">All hostels (default menu)</option>${messHostels.map(h => `<option value="${h.id}">${esc(h.name)}</option>`).join('')}</select></label>
  <label>Day<select class="f" id="mf_d"><option value="all">Every day</option>${DAYS.map(x => `<option value="${x.d}" ${x.d === S.iday ? 'selected' : ''}>${x.s}</option>`).join('')}</select></label>
  ${MEALS.map(m => `<label>${m.label}<textarea class="f" id="mf_${m.id}" rows="2" maxlength="300" placeholder="Poha, tea, banana"></textarea></label>`).join('')}
  <p class="meta">Leave a meal empty to remove it. A hostel's own menu replaces the default one for that hostel.</p>
  <button class="btn acc" data-act="savemenu" style="width:100%">Save menu</button>`

export const fillMenuForm = S => {
  const h = document.querySelector('#mf_h')?.value, d = document.querySelector('#mf_d')?.value; if (!h) return
  const day = d === 'all' ? S.iday : +d
  MEALS.forEach(m => { const r = S.mrows.find(x => x.hostel === h && x.day === day && x.meal === m.id); const el = document.querySelector('#mf_' + m.id); if (el) el.value = r ? r.items : '' })
}

export const contactForm = () => head('Add an important number') + `<label>Name<input class="f" id="c_n" maxlength="60" placeholder="Warden office, Guard room, Medical room"></label>
  <label>Role (optional)<input class="f" id="c_r" maxlength="60" placeholder="Emergency, Plumber, Electrician"></label>
  <label>Phone number<input class="f" id="c_p" inputmode="tel" maxlength="16" placeholder="Digits only, with STD code for landlines"></label>
  <label>For<select class="f" id="c_h">${hostelOptions('', true)}</select></label>
  <button class="btn acc" data-act="createcontact" style="width:100%">Save number</button>`