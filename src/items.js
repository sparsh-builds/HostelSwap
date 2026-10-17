import { supabase } from './supabase.js'
export const PAGE = 20
// The phone column is locked for everyone (migration 006). It is only released one at a time by reveal_contact().
export const PUB = 'id,created_at,owner_id,title,cat,type,price,orig,cond,seller_name,photos,docs,available_until,hostel,show_phone'
// Numbers already revealed in this session. Re-attached after every reload so the contact box stays visible.
export const phones = new Map()
export const withPhones = rows => { rows.forEach(r => { const p = phones.get(r.id); if (p) r.phone = p }); return rows }
export async function revealContact(kind, id) {
  const { data, error } = await supabase.rpc('reveal_contact', { p_kind: kind, p_id: id })
  if (error) throw error
  phones.set(id, data); return data
}
export const imgUrl = p => supabase.storage.from('photos').getPublicUrl(p).data.publicUrl

// Keyset pagination: "is time se purane 20 do". OFFSET se tez, kyunki lakhon rows skip nahi karni padti.
export async function listItems({ cursor, q, type, cat, ownerId, hostel }) {
  let qb = supabase.from('items').select(PUB).order('created_at', { ascending: false }).limit(PAGE)
  if (cursor) qb = qb.lt('created_at', cursor)
  if (type !== 'all') qb = qb.eq('type', type)
  if (cat && cat !== 'all') qb = qb.eq('cat', cat)
  if (hostel) qb = qb.eq('hostel', hostel)
  if (q) qb = qb.ilike('title', `%${q.replace(/[%,_]/g, ' ')}%`)
  if (ownerId) qb = qb.eq('owner_id', ownerId)
  else qb = qb.or(`available_until.is.null,available_until.gte.${new Date().toLocaleDateString('en-CA')}`)   // seller ki date nikal gayi to browse se hat jata hai (owner ko My ads mein dikhta hai)
  const { data, error } = await qb
  if (error) throw error
  return withPhones(data)
}

// crypto.randomUUID() purane Android Chrome / in-app browsers mein nahi hota, isliye fallback.
export const uuid = () => {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID()
  const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128
  const h = [...b].map(x => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

// Photo ko chhota karke JPEG banata hai. Kam RAM wale Android phones par bhi chale, isliye:
// createImageBitmap (kam memory) -> fail ho to <img> -> fail ho to saaf error, kabhi null blob upload nahi.
export async function compress(file, max = 900) {
  let src, w, h, bmp
  try {
    if (globalThis.createImageBitmap) {
      try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }) } catch (e) { bmp = await createImageBitmap(file) }
      src = bmp; w = bmp.width; h = bmp.height
    }
  } catch (e) { bmp = null }
  if (!src) {
    const url = URL.createObjectURL(file)
    try {
      src = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('BAD_IMAGE')); i.src = url })
      w = src.naturalWidth; h = src.naturalHeight
    } finally { URL.revokeObjectURL(url) }
  }
  if (!w || !h) throw new Error('BAD_IMAGE')
  const k = Math.min(1, max / Math.max(w, h)), c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k))
  c.getContext('2d').drawImage(src, 0, 0, c.width, c.height)
  if (bmp?.close) bmp.close()
  const blob = await new Promise(res => c.toBlob(res, 'image/jpeg', 0.7))
  c.width = c.height = 0   // canvas memory turant wapas
  if (!blob) throw new Error('BAD_IMAGE')
  return blob
}
export async function upload(uid, file) {
  const path = `${uid}/${uuid()}.jpg`   // unique naam = kabhi change nahi hoga = 1 saal cache safe
  const { error } = await supabase.storage.from('photos').upload(path, await compress(file), { contentType: 'image/jpeg', cacheControl: '31536000' })
  if (error) throw error
  return path
}
// Ek ke baad ek (parallel nahi): 4-6 badi photos ek saath decode karne se Android tab crash ho jata hai.
const uploadAll = async (uid, files, done) => { for (const f of files) done.push(await upload(uid, f)); return done }
export async function createItem(uid, fields, photoFiles, docFiles) {
  const photos = [], docs = []
  try {
    await uploadAll(uid, photoFiles, photos); await uploadAll(uid, docFiles, docs)
    const { error } = await supabase.from('items').insert({ ...fields, photos, docs })
    if (error) throw error
  } catch (e) {
    if (photos.length + docs.length) await supabase.storage.from('photos').remove([...photos, ...docs]).catch(() => {})  // fail ho to orphan photos saaf
    throw e
  }
}
export async function deleteItem(item) {
  const { data, error } = await supabase.from('items').delete().eq('id', item.id).select('id')
  if (error) throw error
  if (!data.length) return false     // RLS ne rok diya (owner nahi hai)
  await supabase.storage.from('photos').remove([...item.photos, ...item.docs])
  return true
}

export async function getItem(id) {   // one item by id (deep links, resume after login)
  const { data, error } = await supabase.from('items').select(PUB).eq('id', id).maybeSingle()
  if (error) throw error
  return data && withPhones([data])[0]
}
