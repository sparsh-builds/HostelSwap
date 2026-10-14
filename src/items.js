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

// Keyset pagination: "is time se purane 20 do". OFFSET se tez, kyunki lakhon rows skip nahi karni padti.
export async function listItems({ cursor, q, type, cat, ownerId }) {
  let qb = supabase.from('items').select(PUB).order('created_at', { ascending: false }).limit(PAGE)
  if (cursor) qb = qb.lt('created_at', cursor)
  if (type !== 'all') qb = qb.eq('type', type)
  if (cat && cat !== 'all') qb = qb.eq('cat', cat)
  if (q) qb = qb.ilike('title', `%${q.replace(/[%,_]/g, ' ')}%`)
  if (ownerId) qb = qb.eq('owner_id', ownerId)
  else qb = qb.or(`available_until.is.null,available_until.gte.${new Date().toLocaleDateString('en-CA')}`)   // seller ki date nikal gayi to browse se hat jata hai (owner ko My ads mein dikhta hai)
  const { data, error } = await qb
  if (error) throw error
  return withPhones(data)
}

export function compress(file, max = 900) {   // 900px, jpeg 70%: ~100KB. Bandwidth aur storage dono bachta hai
  return new Promise((res, rej) => {
    const img = new Image()
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas')
      c.width = img.width * k; c.height = img.height * k
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
      c.toBlob(b => res(b), 'image/jpeg', 0.7); URL.revokeObjectURL(img.src)
    }
    img.onerror = () => rej(new Error('Image padh nahi paye')); img.src = URL.createObjectURL(file)
  })
}
export async function upload(uid, file) {
  const path = `${uid}/${crypto.randomUUID()}.jpg`   // unique naam = kabhi change nahi hoga = 1 saal cache safe
  const { error } = await supabase.storage.from('photos').upload(path, await compress(file), { contentType: 'image/jpeg', cacheControl: '31536000' })
  if (error) throw error
  return path
}
export async function createItem(uid, fields, photoFiles, docFiles) {
  const [photos, docs] = await Promise.all([photoFiles, docFiles].map(fs => Promise.all(fs.map(f => upload(uid, f)))))
  const { error } = await supabase.from('items').insert({ ...fields, photos, docs })
  if (error) { await supabase.storage.from('photos').remove([...photos, ...docs]); throw error }  // fail ho to orphan photos saaf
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
