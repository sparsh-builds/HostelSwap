import { supabase } from './supabase.js'
import { esc, ago } from './ui.js'

// The thread that is open right now: c = chat row, last = id of the newest message shown, timer = polling interval.
export const T = { c: null, last: 0, timer: null }

// ---------- data (every rule is enforced by the database: see migration 009) ----------
export async function startChat(kind, id) { const { data, error } = await supabase.rpc('start_chat', { p_kind: kind, p_id: id }); if (error) throw error; return data }
export async function getChat(id) { const { data, error } = await supabase.from('chats').select('*').eq('id', id).maybeSingle(); if (error) throw error; return data }
export async function listChats() { const { data, error } = await supabase.from('chats').select('*').order('last_at', { ascending: false }).limit(50); if (error) throw error; return data }
export async function fetchMsgs(chatId, after) {
  const { data, error } = await supabase.from('messages').select('id,sender_id,body,created_at').eq('chat_id', chatId).gt('id', after).order('id').limit(200)
  if (error) throw error; return data }
export async function send(chatId, body) { const { error } = await supabase.from('messages').insert({ chat_id: chatId, body }); if (error) throw error }
export const markSeen = id => supabase.rpc('mark_chat_seen', { p_chat: id })
export async function unreadCount() { const { data, error } = await supabase.rpc('my_unread_chats'); return error ? 0 : (data || 0) }
export async function isBlocked(uid) { const { data } = await supabase.from('chat_blocks').select('blocked_id').eq('blocked_id', uid).maybeSingle(); return !!data }
export async function block(uid) { const { error } = await supabase.from('chat_blocks').insert({ blocked_id: uid }); if (error && error.code !== '23505') throw error }
export async function unblock(uid) { const { error } = await supabase.from('chat_blocks').delete().eq('blocked_id', uid); if (error) throw error }
export async function report(chatId, reason) { const { error } = await supabase.rpc('report_chat', { p_chat: chatId, p_reason: reason }); if (error) throw error }

// Reads new messages and appends them (never re-renders the box, so a half-typed message is safe). Returns how many arrived.
export async function pollThread(me) {
  const c = T.c; if (!c) return 0
  const rows = await fetchMsgs(c.id, T.last)
  const box = document.querySelector('#msgs'); if (T.c !== c || !box) return 0
  if (rows.length) {
    const stick = T.last === 0 || box.scrollHeight - box.scrollTop - box.clientHeight < 90
    box.insertAdjacentHTML('beforeend', rows.map(m => msgHtml(m, me)).join('')); T.last = rows.at(-1).id
    if (stick) box.scrollTop = box.scrollHeight
    if (rows.some(m => m.sender_id !== me)) markSeen(c.id)
  } else if (T.last === 0 && !box.children.length) box.innerHTML = '<div class="empty" id="nomsg">No messages yet. Say hi!</div>'
  if (rows.length) document.querySelector('#nomsg')?.remove()
  return rows.length
}
export function stop() { clearInterval(T.timer); T.timer = null; T.c = null; T.last = 0 }

// ---------- UI ----------
export const who = (c, me) => c.starter_id === me ? { id: c.owner_id, name: c.owner_name } : { id: c.starter_id, name: c.starter_name }
const fresh = (c, me) => c.last_by && c.last_by !== me && new Date(c.last_at) > new Date(c.starter_id === me ? c.starter_seen : c.owner_seen)
const empty = t => `<div class="empty">${t}</div>`

export const chatRows = S => (S.chats || []).map(c => {
  const o = who(c, S.user.id), n = fresh(c, S.user.id)
  return `<button class="notif chatrow ${n ? 'unread' : ''}" data-act="openchat" data-id="${c.id}"><div class="row" style="justify-content:space-between;flex-wrap:nowrap"><b>${esc(o.name)}</b><span class="meta">${ago(c.last_at)}</span></div>
    <div class="meta">About: ${esc(c.title)}</div><div class="cl">${c.last_text ? (c.last_by === S.user.id ? 'You: ' : '') + esc(c.last_text) : '<span class="meta">No messages yet</span>'}</div></button>`
}).join('') || empty('No chats yet. Open any item and tap Message seller.')

const when = d => { const t = new Date(d), time = t.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  return t.toDateString() === new Date().toDateString() ? time : t.toLocaleDateString([], { day: 'numeric', month: 'short' }) + ', ' + time }
export const msgHtml = (m, me) => `<div class="msg ${m.sender_id === me ? 'me' : ''}"><div class="mb">${esc(m.body)}</div><div class="meta">${when(m.created_at)}</div></div>`
export const composer = blocked => blocked
  ? `<div class="box" style="margin:8px 0"><b>You blocked this person.</b><div class="meta">They cannot message you.</div><button class="btn ghost sm" data-act="unblockchat" style="margin-top:6px">Unblock</button></div>`
  : `<div class="composer"><textarea class="f" id="cm" rows="1" maxlength="1000" placeholder="Write a message" aria-label="Message"></textarea><button class="btn acc" data-act="send">Send</button></div>`
export const threadShell = (c, S, blocked) => {
  const o = who(c, S.user.id)
  return `<div class="row" style="justify-content:space-between"><div style="min-width:0"><h2>${esc(o.name)}</h2><div class="meta">About: ${esc(c.title)}</div></div><button class="btn ghost sm" data-act="close" aria-label="Close">✕</button></div>
  <div class="safe">Chat stays on HostelSwap, so your number stays private. Never share OTPs or bank details. Meet in a public spot.</div>
  <div class="thread" id="msgs" aria-live="polite"></div><div id="cmp">${composer(blocked)}</div>
  <div class="tools"><button data-act="blockchat">Block</button><button data-act="reportchat">Report</button></div>`
}

// Readable messages for the errors the database raises.
export const startErr = e => { const m = String(e?.message || '')
  return /own post/i.test(m) ? 'This is your own post' : /not available/i.test(m) ? 'This person is not available for chat' : /daily limit/i.test(m) ? m : /not found/i.test(m) ? 'This post is no longer available' : /log in/i.test(m) ? 'Please log in first' : 'Could not open the chat. Try again.' }
export const sendErr = e => { const m = String(e?.message || '')
  return /slow down/i.test(m) ? 'You are sending too fast. Wait a moment.' : /full/i.test(m) ? 'This chat is full' : /row-level|violates|403/i.test(m) ? 'Could not send. This chat may be blocked.' : 'Could not send. Check your internet.' }
