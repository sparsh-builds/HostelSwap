import { supabase } from './supabase.js'
import { PUB, imgUrl, compress, uuid } from './items.js'
import { esc, ago, cards, EMOJI, hostelOptions } from './ui.js'
import { hostelName } from './config.js'
import { chatRows } from './chat.js'

// ---------- data ----------
const avatarUrl = p => supabase.storage.from('avatars').getPublicUrl(p).data.publicUrl
export async function getProfile(uid) { const { data } = await supabase.from('profiles').select('*').eq('id', uid).maybeSingle(); return data }
export async function saveProfile(uid, f, file, old) {
  let avatar = old || null
  if (file) { avatar = `${uid}/${uuid()}.jpg`
    const up = await supabase.storage.from('avatars').upload(avatar, await compress(file, 300), { contentType: 'image/jpeg', cacheControl: '31536000' }); if (up.error) throw up.error }
  const { data, error } = await supabase.from('profiles').upsert({ id: uid, ...f, avatar }).select().single(); if (error) throw error
  if (file && old) await supabase.storage.from('avatars').remove([old])
  return data }
export async function savedIds() { const { data, error } = await supabase.from('saved').select('item_id'); if (error) throw error; return new Set(data.map(r => r.item_id)) }
export async function listSaved() { const { data, error } = await supabase.from('saved').select(`items(${PUB})`).order('created_at', { ascending: false }); if (error) throw error; return data.map(r => r.items).filter(Boolean) }
export async function setSaved(uid, id, on) {
  const q = on ? supabase.from('saved').insert({ user_id: uid, item_id: id }) : supabase.from('saved').delete().eq('item_id', id)
  const { error } = await q; if (error && error.code !== '23505') throw error }
export async function setPrice(id, price) { const { data, error } = await supabase.from('items').update({ price }).eq('id', id).select('id'); if (error) throw error; return data.length > 0 }
export async function listNotifs() { const { data, error } = await supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(30); if (error) throw error; return data }
export async function unreadCount() { const { count } = await supabase.from('notifications').select('id', { count: 'exact', head: true }).eq('read', false); return count || 0 }
export const markRead = () => supabase.from('notifications').update({ read: true }).eq('read', false)

// ---------- UI ----------
const empty = t => `<div class="empty">${t}</div>`
const adRows = S => S.myItems.map(i => `<div class="ad"><div class="th">${i.photos[0] ? `<img src="${esc(imgUrl(i.photos[0]))}" alt="" loading="lazy">` : EMOJI[i.cat]}</div>
  <div class="adb"><b>${esc(i.title)}</b><div class="meta">${i.type === 'free' ? 'Free' : '₹' + i.price} · ${ago(i.created_at)}</div>
  ${i.type === 'sell' ? `<div class="row" style="margin-top:6px"><input class="f pr" id="pr_${i.id}" type="number" min="0" max="100000" value="${i.price}" aria-label="New price"><button class="btn acc sm" data-act="setprice" data-id="${i.id}">Update price</button></div>` : ''}</div>
  <button class="btn ghost sm" data-act="delad" data-id="${i.id}">Remove</button></div>`).join('') || empty('You have not listed anything yet. Use Post to add your first item.')
const alertRows = S => S.notifs.map(n => `<button class="notif ${n.read ? '' : 'unread'}" data-act="opennotif" data-id="${n.item_id}"><b>${esc(n.text)}</b><div class="meta">${ago(n.created_at)}</div></button>`).join('')
  || empty('No alerts yet. Save an item and we will tell you when its price drops.')
export const dash = S => {
  if (!S.user) return `<div class="hero"><h1>Your space</h1><p>Log in to save items, get price-drop alerts and manage your ads.</p></div><button class="btn acc" data-act="login">Log in or sign up</button>`
  const p = S.profile || {}, name = p.name || S.user.email.split('@')[0]
  const subs = [['ads', 'My ads'], ['chats', 'Chats'], ['saved', 'Saved'], ['alerts', 'Alerts']].map(([k, t]) => `<button class="${S.sub === k ? 'on' : ''}" data-act="sub" data-v="${k}">${t}${k === 'alerts' && S.unread ? `<b class="dot">${S.unread}</b>` : ''}${k === 'chats' && S.chatUnread ? `<b class="dot">${S.chatUnread}</b>` : ''}</button>`).join('')
  const body = S.sub === 'ads' ? adRows(S) : S.sub === 'chats' ? chatRows(S) : S.sub === 'saved' ? (S.savedItems.length ? `<div class="grid">${cards(S.savedItems, S)}</div>` : empty('Nothing saved yet. Tap the ♥ on any item.')) : alertRows(S)
  return `<div class="prof"><div class="avatar">${p.avatar ? `<img src="${esc(avatarUrl(p.avatar))}" alt="">` : esc(name[0].toUpperCase())}</div>
    <div class="pi"><h2>${esc(name)}</h2><div class="meta">${esc([hostelName(p.hostel), p.block].filter(Boolean).join(' · ') || 'Add your hostel')} · ${esc(S.user.email)}${S.admin ? ' · admin' : ''}</div></div><button class="btn ghost sm" data-act="editprof">Edit</button></div>
    <div class="subs">${subs}</div>${body}`
}
export const profForm = p => `<div class="row" style="justify-content:space-between"><h2>Edit profile</h2><button class="btn ghost sm" data-act="close">✕</button></div>
  <label>Name<input class="f" id="p_n" maxlength="40" value="${esc(p.name || '')}"></label><label>Your hostel<select class="f" id="p_h">${hostelOptions(p.hostel, false)}</select></label><label>Block / room<input class="f" id="p_b" maxlength="30" value="${esc(p.block || '')}" placeholder="Block C"></label>
  <label>Mobile (used to prefill your listings)<input class="f" id="p_m" inputmode="numeric" maxlength="10" value="${esc(p.phone || '')}"></label>
  <label>Profile photo<input class="f" id="p_a" type="file" accept="image/*"></label><button class="btn acc" data-act="saveprof" style="width:100%">Save profile</button>`
