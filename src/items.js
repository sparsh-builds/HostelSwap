import { supabase } from './supabase.js'

export const PAGE = 20
// The phone column is locked for everyone (migration 006). It is only released one at a time by reveal_contact().
export const PUB = 'id,created_at,owner_id,title,cat,type,price,orig,cond,seller_name,photos,docs,available_until'

// Numbers already revealed in this session. Re-attached after every reload so the contact box stays visible.
export const phones = new Map()
export const withPhones = rows => { rows.forEach(r => { const p = phones.get(r.id); if (p) r.phone = p }); return rows }

export async function revealContact(kind, id) {
  const { data, error } = await supabase.rpc('reveal_contact', { p_kind: kind, p_id: id })
  if (error) throw error
  phones.set(id, data); return data
}

export const imgUrl = p => supabase.storage.from('photos').getPublicUrl(p).data.publicUrl

// Keyset pagination: "is time se purane 20 do". OFFSET se tez.
export async function listItems({ cursor, q, type, cat, ownerId }) {
  let qb = supabase.from('items').select(PUB).order('created_at', { ascending: false }).limit(PAGE)
  if (cursor) qb = qb.lt('created_at', cursor)
  if (type && type !== 'all') qb = qb.eq('type', type)
  if (cat && cat !== 'all') qb = qb.eq('cat', cat)
  if (q) qb = qb.ilike('title', `%${q.replace(/[%,_]/g, ' ')}%`)
  
  if (ownerId) {
    qb = qb.eq('owner_id', ownerId)
  } else {
    const today = new Date().toLocaleDateString('en-CA')
    qb = qb.or(`available_until.is.null,available_until.gte.${today}`)
  }
  
  const { data, error } = await qb
  if (error) throw error
  return withPhones(data || [])
}

// crypto.randomUUID() fallback for older Android browsers
export const uuid = () => {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID()
  const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128
  const h = [...b].map(x => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

// Photo compress logic for Android / low-RAM devices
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
  c.width = c.height = 0
  if (!blob) throw new Error('BAD_IMAGE')
  return blob
}

export async function upload(uid, file) {
  const path = `${uid}/${uuid()}.jpg`
  const compressedBlob = await compress(file)
  const { error } = await supabase.storage.from('photos').upload(path, compressedBlob, { contentType: 'image/jpeg', cacheControl: '31536000' })
  if (error) throw new Error(`Storage upload failed: ${error.message}`)
  return path
}

const uploadAll = async (uid, files, done) => { 
  for (const f of files) done.push(await upload(uid, f))
  return done 
}

export async function createItem(uid, fields, photoFiles = [], docFiles = []) {
  if (!uid) throw new Error('You must be logged in to post.')
  const photos = [], docs = []
  try {
    if (photoFiles.length) await uploadAll(uid, photoFiles, photos)
    if (docFiles.length) await uploadAll(uid, docFiles, docs)

    // IMPORTANT: RLS policy checks owner_id = auth.uid()
    const payload = { 
      ...fields, 
      owner_id: uid, 
      photos, 
      docs 
    }

    const { data, error } = await supabase.from('items').insert(payload).select()
    if (error) throw error
    return data
  } catch (e) {
    // Fail hone par orphan uploaded photos clean karo
    if (photos.length + docs.length) await supabase.storage.from('photos').remove([...photos, ...docs]).catch(() => {})
    throw e
  }
}

export async function deleteItem(item) {
  const { data, error } = await supabase.from('items').delete().eq('id', item.id).select('id')
  if (error) throw error
  if (!data?.length) return false
  const allMedia = [...(item.photos || []), ...(item.docs || [])]
  if (allMedia.length) await supabase.storage.from('photos').remove(allMedia).catch(() => {})
  return true
}

export async function getItem(id) {
  const { data, error } = await supabase.from('items').select(PUB).eq('id', id).maybeSingle()
  if (error) throw error
  return data && withPhones([data])[0]
}