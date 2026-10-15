import './style.css'
import { supabase } from './supabase.js'
import * as ui from './ui.js'
import { listItems, createItem, deleteItem, getItem, revealContact, phones, PAGE } from './items.js'
import { captchaOn, captchaToken, mountCaptcha, resetCaptcha } from './captcha.js'
import { signIn, signUp, verifyCode, forgot, setPassword, logout } from './auth.js'
import * as x from './extras.js'
import * as acct from './account.js'
import * as nd from './needs.js'
import * as lf from './lostfound.js'
import { SECTIONS } from './sections.js'
import { mountCubes } from './cube.js'

const $ = s => document.querySelector(s)
const showLogin = () => { show(ui.loginForm(S)); if (['login', 'signup', 'forgot'].includes(S.mode)) mountCaptcha() }

const S = { 
  user: null, items: [], cursor: null, more: false, busy: false, view: 'all', q: '', type: 'all', 
  openId: null, gal: 0, mode: 'login', vtype: 'signup', mail: '', pending: null, extra: null, 
  revealed: new Set(), tab: 'home', menu: false, lf: [], lfk: 'all', lfPick: 'lost', cat: 'all', 
  events: [], notes: [], nq: '', admin: false, saved: new Set(), profile: null, unread: 0, 
  sub: 'ads', board: 'shop', needs: [], myItems: [], savedItems: [], notifs: [] 
}

function toast(m) { 
  const t = $('#toast')
  t.textContent = m
  t.classList.add('on')
  clearTimeout(toast.t)
  toast.t = setTimeout(() => t.classList.remove('on'), 2600) 
}

const show = html => { 
  $('#sheet').innerHTML = html
  $('#modal').classList.add('open') 
}

const hide = () => { 
  $('#modal').classList.remove('open')
  S.openId = null
  history.replaceState(null, '', location.pathname) 
}

const open = () => S.items.find(i => String(i.id) === String(S.openId)) || S.extra

function paint() { 
  if ($('#lfchips')) $('#lfchips').innerHTML = lf.lfChips(S)
  if ($('#nav')) $('#nav').innerHTML = ui.nav(S)
  if ($('#links')) $('#links').innerHTML = ui.links(S)
  if ($('#chips')) $('#chips').innerHTML = ui.chips(S)
  if ($('#mode')) $('#mode').innerHTML = nd.modeChips(S)
  if ($('#tabs')) $('#tabs').innerHTML = ui.tabs(S)
  if ($('#list')) $('#list').innerHTML = S.busy && !S.items.length ? ui.skeleton() : ui.cards(S.items, S)
  if ($('#more')) $('#more').hidden = !S.more

  const w = S.board === 'wanted'
  if ($('#heroT')) $('#heroT').innerHTML = w ? 'Need something?<br>Just ask.' : 'Leaving the hostel?<br>Pass it on.'
  if ($('#heroP')) $('#heroP').textContent = w ? 'A calculator for exam day, a blazer for an interview. Post what you need and someone nearby can lend it.' : 'List your cooler, books or mattress with photos and a bill. Remove it once it is sold.' 
}

const HOOKS = {
  home: { load: () => { if (S.board === 'wanted') loadNeeds() }, add: () => show(S.board === 'wanted' ? nd.needForm(S.profile || {}) : ui.form(S.profile || {})) },
  events: { load: () => loadEvents(), add: () => S.admin ? show(x.eventForm()) : toast('Only admins and club heads can post events') },
  notes: { load: () => loadNotes(), add: () => show(x.noteForm()) },
  lost: { load: () => loadLF(), add: () => { S.lfPick = 'lost'; show(lf.lfForm(S.profile || {})) } },
  me: { load: () => loadMe(), add: () => show(ui.form(S.profile || {})) }
}

async function load(reset) {
  if (S.busy) return
  S.busy = true
  if (reset) { 
    S.items = []
    S.cursor = null
    paint() 
  }
  try {
    const rows = await listItems({ cursor: S.cursor, q: S.q, type: S.type, cat: S.cat, ownerId: S.view === 'mine' ? S.user?.id : null })
    S.items.push(...rows)
    S.more = rows.length === PAGE
    S.cursor = rows.at(-1)?.created_at ?? S.cursor
  } catch (e) { 
    toast('Could not load items. Please try again.') 
  }
  S.busy = false
  paint()
  resume()
}

const debounce = (fn, ms) => { 
  let t
  return (...a) => { 
    clearTimeout(t)
    t = setTimeout(() => fn(...a), ms) 
  } 
}

if ($('#q')) $('#q').addEventListener('input', debounce(e => { S.q = e.target.value.trim(); load(true) }, 300))
if ($('#nq')) $('#nq').addEventListener('input', debounce(e => { S.nq = e.target.value.trim(); loadNotes() }, 300))

document.addEventListener('change', e => { 
  if (e.target.id === 'a_ph') {
    if ($('#prev')) $('#prev').innerHTML = [...e.target.files].slice(0, 4).map(f => `<img src="${URL.createObjectURL(f)}" alt="">`).join('') 
  }
})

document.addEventListener('keydown', e => { 
  if (e.key === 'Escape') { 
    S.pending = null
    if (S.menu) { S.menu = false; paint() }
    hide() 
  } 
})

document.addEventListener('click', async e => {
  if (e.target.id === 'modal') { 
    S.pending = null
    return hide() 
  }

  const b = e.target.closest('[data-act]')
  if (S.menu && b?.dataset.act !== 'menu') { 
    S.menu = false
    paint() 
  }
  if (!b) return

  const a = b.dataset.act
  const v = id => $('#' + id)?.value?.trim() || ''

  if (a === 'more') {
    load(false)
  }
  else if (a === 'close') { 
    S.pending = null
    hide() 
  }
  else if (a === 'login') { 
    S.mode = 'login'
    showLogin() 
  }
  else if (a === 'add') {
    add()
  }
  else if (a === 'logout') { 
    await logout()
    S.revealed.clear()
    phones.clear()
    S.menu = false
    hide()
    toast('Logged out') 
  }
  else if (a === 'mine') { 
    S.view = S.view === 'mine' ? 'all' : 'mine'
    S.tab = 'home'
    S.board = 'shop'
    hide()
    showTab()
    load(true) 
  }
  else if (a === 'open') { 
    try {
      S.openId = b.dataset.id
      S.gal = 0
      let item = open()
      if (!item) {
        item = await getItem(S.openId)
        S.extra = item
      }
      if (!item) {
        toast('This item is no longer available')
        return
      }
      show(ui.detail(item, S, 0))
      history.replaceState(null, '', '#item=' + S.openId)
    } catch (err) {
      console.error(err)
      toast('Could not open listing details')
    }
  }
  else if (a === 'tab') { 
    const t = b.dataset.t
    if (t === 'wanted') { 
      S.tab = 'home'
      S.board = 'wanted' 
    } else { 
      S.tab = t
      if (t === 'home') S.board = 'shop' 
    } 
    showTab() 
  }
  else if (a === 'tpl') { 
    if ($('#d_t')) $('#d_t').value = b.dataset.t
    if ($('#d_k')) $('#d_k').value = 'borrow' 
  }
  else if (a === 'board') { 
    S.board = b.dataset.v
    if ($('#shop')) $('#shop').hidden = S.board !== 'shop'
    if ($('#wanted')) $('#wanted').hidden = S.board !== 'wanted'
    paint()
    if (S.board === 'wanted') loadNeeds() 
  }
  else if (a === 'help') { 
    if (!S.user) { S.mode = 'login'; return showLogin() }
    b.disabled = true
    try { 
      await revealContact('need', b.dataset.id)
      S.revealed.add(b.dataset.id)
      burst() 
    } catch (err) { 
      toast(reveal_err(err)) 
    } 
    await loadNeeds() 
  }
  else if (a === 'delneed') { 
    if (!confirm('Remove this request?')) return
    try { 
      toast(await nd.delNeed(b.dataset.id) ? 'Request removed' : 'Not allowed')
      loadNeeds() 
    } catch (err) { 
      toast('Could not remove it') 
    } 
  }
  else if (a === 'lfkind') { 
    S.lfk = b.dataset.v
    paint()
    loadLF() 
  }
  else if (a === 'lfpick') { 
    S.lfPick = b.dataset.v
    document.querySelectorAll('#l_kind button').forEach(x => x.classList.toggle('on', x === b)) 
  }
  else if (a === 'lfcontact') {
    if (!S.user) { S.mode = 'login'; return showLogin() }
    b.disabled = true
    try { 
      await revealContact('lost', b.dataset.id)
      S.revealed.add(b.dataset.id)
      burst() 
    } catch (err) { 
      toast(reveal_err(err)) 
    }
    loadLF() 
  }
  else if (a === 'lfdone') { 
    try { 
      toast(await lf.resolveLF(b.dataset.id) ? 'Marked as done.' : 'Not allowed')
      loadLF() 
    } catch (err) { 
      toast('Could not update it') 
    } 
  }
  else if (a === 'lfdel') {
    if (!confirm('Remove this post?')) return
    try { 
      toast(await lf.delLF(S.lf.find(d => String(d.id) === String(b.dataset.id))) ? 'Removed' : 'Not allowed')
      loadLF() 
    } catch (err) { 
      toast('Could not remove it') 
    } 
  }
  else if (a === 'createlf') {
    if (v('l_t').length < 3) return toast('Say what it is')
    if (v('l_p').length < 2) return toast('Say where it happened')
    if (v('l_n').length < 2) return toast('Enter your name')
    if (!/^\d{10}$/.test(v('l_m'))) return toast('Enter a 10-digit mobile number')
    b.disabled = true; b.textContent = 'Publishing…'
    try { 
      await lf.addLF(S.user.id, { kind: S.lfPick, title: v('l_t'), place: v('l_p'), happened_on: v('l_d') || undefined, details: v('l_x') || null, by_name: v('l_n'), phone: v('l_m') }, $('#l_ph').files[0])
      hide()
      toast('Published successfully!')
      S.lfk = 'all'
      loadLF() 
    } catch (err) { 
      toast(/Limit/.test(err.message) ? 'Limit reached: 5 open posts.' : whyFail(err))
      b.disabled = false; b.textContent = 'Post' 
    }
  }
  else if (a === 'createneed') {
    if (v('d_t').length < 3) return toast('Describe what you need')
    if (v('d_n').length < 2) return toast('Enter your name')
    if (!/^\d{10}$/.test(v('d_m'))) return toast('Enter a 10-digit mobile number')
    b.disabled = true; b.textContent = 'Publishing…'
    if (v('d_f') && v('d_d') && v('d_f') > v('d_d')) { 
      b.disabled = false
      b.textContent = 'Post request'
      return toast('The From date must be before Until') 
    }
    try { 
      await nd.addNeed({ title: v('d_t'), details: v('d_x') || null, kind: v('d_k'), needed_from: v('d_f') || null, needed_by: v('d_d') || null, budget: v('d_b') ? +v('d_b') : null, by_name: v('d_n'), phone: v('d_m') })
      hide()
      toast('Published successfully!')
      loadNeeds() 
    } catch (err) { 
      toast(/Limit/.test(err.message) ? 'Limit reached: 5 open requests' : 'Could not post. Try again.')
      b.disabled = false; b.textContent = 'Post request' 
    }
  }
  else if (a === 'save') {
    toggleSave(b.dataset.id)
  }
  else if (a === 'sub') { 
    S.sub = b.dataset.v
    loadMe() 
  }
  else if (a === 'theme') { 
    toggleTheme()
    paint() 
  }
  else if (a === 'menu') { 
    S.menu = !S.menu
    paint()
    return 
  }
  else if (a === 'editprof') {
    show(acct.profForm(S.profile || {}))
  }
  else if (a === 'saveprof') {
    const ph = v('p_m')
    if (v('p_n').length < 2) return toast('Enter your name')
    if (ph && !/^\d{10}$/.test(ph)) return toast('Enter a 10-digit mobile number')
    b.disabled = true
    try { 
      S.profile = await acct.saveProfile(S.user.id, { name: v('p_n'), block: v('p_b'), phone: ph || null }, $('#p_a').files[0], S.profile?.avatar)
      hide()
      toast('Profile saved')
      loadMe() 
    } catch (err) { 
      toast('Could not save profile')
      b.disabled = false 
    }
  } else if (a === 'setprice') {
    const id = b.dataset.id
    const val = +$('#pr_' + id).value
    if (!(val >= 0 && val <= 100000)) return toast('Enter a valid price')
    b.disabled = true
    try { 
      await acct.setPrice(id, val)
      toast('Price updated')
      loadMe() 
    } catch (err) { 
      toast('Could not update the price')
      b.disabled = false 
    }
  } else if (a === 'delad') {
    if (!confirm('Remove this ad permanently?')) return
    try { 
      await deleteItem(S.myItems.find(i => String(i.id) === String(b.dataset.id)))
      toast('Ad removed')
      loadMe() 
    } catch (err) { 
      toast('Could not remove it') 
    } 
  } else if (a === 'opennotif') {
    try { 
      S.extra = S.items.find(i => String(i.id) === String(b.dataset.id)) || await getItem(b.dataset.id)
      if (!S.extra) return toast('This item is no longer available')
      S.openId = S.extra.id
      S.gal = 0
      show(ui.detail(S.extra, S, 0)) 
    } catch (err) { 
      toast('Could not open the item') 
    }
  }
  else if (a === 'me') {
    S.user ? show(ui.me(S)) : (S.mode = 'login', showLogin())
  }
  else if (a === 'cat') { 
    S.cat = S.cat === b.dataset.v ? 'all' : b.dataset.v
    load(true) 
  }
  else if (a === 'type') { 
    S.type = b.dataset.v
    load(true) 
  }
  else if (a === 'createev') {
    if (v('e_t').length < 3 || !v('e_d') || !v('e_v')) return toast('Fill title, date and venue')
    b.disabled = true
    try { 
      await x.addEvent({ title: v('e_t'), kind: v('e_k'), starts_at: new Date(v('e_d')).toISOString(), venue: v('e_v'), description: v('e_x') })
      hide()
      toast('Event posted')
      loadEvents() 
    } catch (err) { 
      toast('Could not post the event')
      b.disabled = false 
    }
  } else if (a === 'createnote') {
    const f = $('#n_f').files[0]
    if (v('n_t').length < 3 || v('n_s').length < 2 || v('n_n').length < 2) return toast('Fill title, subject and your name')
    if (!f || f.type !== 'application/pdf') return toast('Choose a PDF file')
    if (f.size > 5 * 1048576) return toast('PDF must be under 5 MB')
    b.disabled = true; b.textContent = 'Uploading…'
    try { 
      await x.addNote(S.user.id, { title: v('n_t'), subject: v('n_s'), sem: +v('n_m'), by_name: v('n_n') }, f)
      hide()
      toast('Published successfully!')
      loadNotes() 
    } catch (err) { 
      toast(whyFail(err, 'upload'))
      b.disabled = false; b.textContent = 'Share notes' 
    }
  } else if (a === 'delev' || a === 'delnote') {
    if (!confirm('Delete this permanently?')) return
    try { 
      const ok = a === 'delev' ? await x.delEvent(b.dataset.id) : await x.delNote(S.notes.find(n => String(n.id) === String(b.dataset.id)))
      toast(ok ? 'Removed' : 'Not allowed')
      a === 'delev' ? loadEvents() : loadNotes() 
    } catch (err) { 
      toast('Could not remove it') 
    } 
  }
  else if (a === 'interested') {
    const id = b.dataset.id
    if (!S.user) { 
      S.pending = id
      S.mode = 'login'
      showLogin()
      return 
    }
    b.disabled = true
    try {
      const it = open()
      it.phone = await revealContact('item', id)
      S.revealed.add(id)
      show(ui.detail(it, S, S.gal))
      burst()
    } catch (err) { 
      toast(reveal_err(err))
      b.disabled = false 
    }
  }
  else if (a === 'gal') { 
    S.gal = +b.dataset.k
    show(ui.detail(open(), S, S.gal)) 
  }
  else if (a === 'mode') { 
    S.mail = $('#em')?.value.trim() || S.mail
    S.mode = b.dataset.m
    showLogin() 
  }
  else if (['signin', 'signup', 'forgot'].includes(a)) {
    S.mail = v('em')
    const pw = $('#pw')?.value || ''
    if (!/^\S+@\S+\.\S+$/.test(S.mail)) return toast('Enter a valid email')
    if (a === 'signin' && !pw) return toast('Enter your password')
    if (a === 'signup' && !ui.checkRules(pw)) return toast('Please meet all the password rules')
    if (captchaOn && !captchaToken()) return toast('Please complete the bot check first')
    b.disabled = true
    try {
      if (a === 'signin') { 
        await signIn(S.mail, pw, captchaToken())
        hide()
        toast('Logged in') 
      } else { 
        a === 'signup' ? await signUp(S.mail, pw, captchaToken()) : await forgot(S.mail, captchaToken())
        S.vtype = a === 'signup' ? 'signup' : 'recovery'
        S.mode = 'verify'
        showLogin() 
      }
    } catch (err) { 
      toast(err.code === 'weak_password' ? 'Password does not meet the rules' : a === 'signin' ? 'Wrong email or password' : 'Something went wrong. Try again in a moment.')
      resetCaptcha()
      b.disabled = false 
    }
  } else if (a === 'verify') {
    b.disabled = true
    try {
      await verifyCode(S.mail, v('cd'), S.vtype)
      if (S.vtype === 'recovery') { 
        S.mode = 'reset'
        showLogin() 
      } else { 
        hide()
        toast('Account created. You are logged in.') 
      }
    } catch (err) { 
      toast('Wrong or expired code')
      b.disabled = false 
    }
  } else if (a === 'setpw') {
    const pw = $('#pw').value
    if (!ui.checkRules(pw)) return toast('Please meet all the password rules')
    b.disabled = true
    try { 
      await setPassword(pw)
      hide()
      toast('Password updated') 
    } catch (err) { 
      toast('Could not change password. Try again.')
      b.disabled = false 
    }
  } else if (a === 'del') {
    if (!confirm('Delete this listing permanently?')) return
    b.disabled = true
    try { 
      if (await deleteItem(open())) { 
        S.items = S.items.filter(i => String(i.id) !== String(S.openId))
        hide()
        paint()
        toast('Listing removed') 
      } else {
        toast('Only the owner can remove this')
      }
    } catch (err) { 
      toast('Could not remove it. Try again.')
      b.disabled = false 
    }
  } else if (a === 'create') {
    const ph = [...($('#a_ph')?.files || [])].slice(0, 4)
    const dc = [...($('#a_dc')?.files || [])].slice(0, 2)
    const ty = v('a_ty')
    const title = v('a_t')
    const name = v('a_n')
    const phone = v('a_m')

    if (!title || title.length < 2) {
      alert("Please enter item name (at least 2 letters)")
      return
    }
    if (!ph.length) {
      alert("Please select at least 1 photo")
      return
    }
    if (!name || name.length < 2) {
      alert("Please enter your name")
      return
    }
    if (!/^\d{10}$/.test(phone)) {
      alert("Please enter a valid 10-digit mobile number")
      return
    }

    let uid = S.user?.id
    if (!uid) {
      const { data: { user } } = await supabase.auth.getUser()
      uid = user?.id
      if (user) S.user = user
    }

    if (!uid) {
      alert("Please log in again.")
      S.mode = 'login'
      showLogin()
      return
    }

    b.disabled = true
    b.textContent = 'Publishing listing…'

    try {
      await createItem(
        uid, 
        { 
          title: title, 
          cat: v('a_c'), 
          type: ty, 
          price: ty === 'free' ? 0 : +v('a_p'), 
          orig: +v('a_o') || 0, 
          cond: v('a_d') || 'Good', 
          seller_name: name, 
          phone: phone, 
          available_until: v('a_u') || null 
        }, 
        ph, 
        dc
      )
      
      toast('Published successfully!')
      show(ui.success(title))
      burst()
      load(true)
    } catch (err) { 
      console.error("Create Item Failure:", err)
      alert("FAIL REASON: " + (err.message || JSON.stringify(err)))
      b.disabled = false
      b.textContent = 'Publish listing' 
    }
  }
})

supabase.auth.onAuthStateChange((_ev, session) => {
  S.user = session?.user ?? null
  if (!S.user) S.view = 'all'
  load(true).then(openHash)
  setTimeout(async () => { 
    await loadUserData()
    paint()
    HOOKS[S.tab]?.load() 
  }, 0)
})

document.addEventListener('input', e => {
  if (e.target.id !== 'pw' || !$('#rules')) return
  ui.RULES.forEach(([k, , test]) => $(`#rules [data-r="${k}"]`).classList.toggle('ok', test(e.target.value)))
})

const whyFail = (e, what = 'post') => {
  console.error(e)
  const m = String(e?.message || e || '')
  if (/^BAD_IMAGE$/.test(m)) return 'Could not read a photo. Pick it again from Gallery, or choose a smaller one.'
  if (/Limit/i.test(m)) return m
  if (/row-level security|violates|not allowed|403|unauthorized|jwt/i.test(m)) return 'Not allowed. Log out, log in again and retry.'
  if (/payload too large|too large|413/i.test(m)) return 'Photo is too large. Pick a smaller one.'
  if (/failed to fetch|networkerror|load failed|timeout|network/i.test(m)) return 'Network problem. Check your internet and retry.'
  return `Could not ${what}. (${m.slice(0, 60) || 'unknown error'})`
}

const reveal_err = e => /limit/i.test(e?.message || '') ? e.message : 'Could not load the contact. Try again.'

async function resume() {
  if (!S.pending || !S.user) return
  const id = S.pending
  S.pending = null
  try { 
    S.extra = S.items.find(i => String(i.id) === String(id)) || await getItem(id) 
  } catch (e) { 
    return 
  }
  if (!S.extra) return
  S.openId = id
  S.gal = 0
  try { 
    open().phone = await revealContact('item', id)
    S.revealed.add(id)
    burst()
    toast('You are in! Contact the seller below.') 
  } catch (err) { 
    toast(reveal_err(err)) 
  }
  show(ui.detail(open(), S, 0))
}

function burst() {
  const r = $('#sheet').getBoundingClientRect()
  for (let k = 0; k < 14; k++) {
    const p = document.createElement('span')
    p.className = 'pf'
    p.textContent = ['🎉', '✨', '👋', '💛'][k % 4]
    p.style.cssText = `left:${r.left + r.width / 2}px;top:${r.top + 100}px;--dx:${(Math.random() - .5) * 320}px;--dy:${-60 - Math.random() * 180}px`
    document.body.appendChild(p)
    setTimeout(() => p.remove(), 1000)
  }
}

function add() {
  if (!S.user) { 
    S.mode = 'login'
    return showLogin() 
  }
  HOOKS[S.tab].add()
}

function showTab() {
  SECTIONS.forEach(sec => { 
    const el = $('#' + sec.id)
    if (!el) return
    const on = sec.id === S.tab
    el.hidden = !on
    if (on) { 
      el.classList.remove('enter')
      void el.offsetWidth
      el.classList.add('enter') 
    } 
  })
  if ($('#shop')) $('#shop').hidden = S.board !== 'shop'
  if ($('#wanted')) $('#wanted').hidden = S.board !== 'wanted'
  paint()
  scrollTo(0, 0)
  HOOKS[S.tab]?.load()
}

async function loadEvents() { 
  try { 
    S.events = await x.listEvents() 
  } catch (e) { 
    toast('Could not load events') 
  } 
  if ($('#evlist')) $('#evlist').innerHTML = x.eventCards(S.events, S) 
}

async function loadLF() { 
  try { 
    S.lf = await lf.listLF(S.lfk) 
  } catch (e) { 
    toast('Could not load posts') 
  } 
  if ($('#lflist')) $('#lflist').innerHTML = lf.lfCards(S.lf, S) 
}

async function loadNotes() { 
  try { 
    S.notes = await x.listNotes(S.nq) 
  } catch (e) { 
    toast('Could not load notes') 
  } 
  if ($('#nlist')) $('#nlist').innerHTML = x.noteCards(S.notes, S) 
}

async function openHash() {
  const id = new URLSearchParams(location.hash.slice(1)).get('item')
  if (!id || S.openId) return
  try { 
    S.extra = S.items.find(i => String(i.id) === String(id)) || await getItem(id) 
  } catch (e) { 
    return 
  }
  if (S.extra) { 
    S.openId = id
    S.gal = 0
    show(ui.detail(open(), S, 0)) 
  }
}

async function loadUserData() {
  if (!S.user) { 
    S.admin = false
    S.saved = new Set()
    S.profile = null
    S.unread = 0
    return 
  }
  try { 
    [S.admin, S.saved, S.profile, S.unread] = await Promise.all([
      x.isAdmin(S.user.id), 
      acct.savedIds(), 
      acct.getProfile(S.user.id), 
      acct.unreadCount()
    ]) 
  } catch (e) {}
}

async function loadMe() {
  if (S.user) try {
    if (S.sub === 'ads') S.myItems = await listItems({ cursor: null, q: '', type: 'all', cat: 'all', ownerId: S.user.id })
    else if (S.sub === 'saved') S.savedItems = await acct.listSaved()
    else { 
      S.notifs = await acct.listNotifs()
      if (S.unread) { 
        await acct.markRead()
        S.unread = 0
        if ($('#tabs')) $('#tabs').innerHTML = ui.tabs(S) 
      } 
    }
  } catch (e) { 
    toast('Could not load your dashboard') 
  } 
  if ($('#medash')) $('#medash').innerHTML = acct.dash(S)
}

async function toggleSave(id) {
  if (!S.user) { S.mode = 'login'; return showLogin() }
  const on = !S.saved.has(id)
  on ? S.saved.add(id) : S.saved.delete(id)
  document.querySelectorAll(`[data-act="save"][data-id="${id}"]`).forEach(el => el.classList.toggle('on', on))
  try { 
    await acct.setSaved(S.user.id, id, on)
    if (S.tab === 'me') loadMe() 
  } catch (e) { 
    on ? S.saved.delete(id) : S.saved.add(id)
    toast('Could not save. Try again.')
    paint() 
  }
}

function toggleTheme() {
  const d = document.documentElement
  const dark = d.dataset.theme === 'dark' || (!d.dataset.theme && matchMedia('(prefers-color-scheme: dark)').matches)
  d.dataset.theme = dark ? 'light' : 'dark'
  try { localStorage.setItem('theme', d.dataset.theme) } catch (e) {}
}

try { 
  const t = localStorage.getItem('theme')
  if (t) document.documentElement.dataset.theme = t 
} catch (e) {}

setInterval(async () => { 
  if (!S.user || document.hidden) return
  try { 
    S.unread = await acct.unreadCount()
    if ($('#tabs')) $('#tabs').innerHTML = ui.tabs(S) 
  } catch (e) {} 
}, 60000)

async function loadNeeds() { 
  try { 
    S.needs = await nd.listNeeds() 
  } catch (e) { 
    toast('Could not load requests') 
  } 
  if ($('#wlist')) $('#wlist').innerHTML = nd.needCards(S.needs, S) 
}

document.addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse' || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const c = e.target.closest('.card, .ev, .note, .ad')
  if (!c) return
  const r = c.getBoundingClientRect()
  const px = (e.clientX - r.left) / r.width - .5
  const py = (e.clientY - r.top) / r.height - .5
  c.style.setProperty('--ry', px * 12 + 'deg')
  c.style.setProperty('--rx', -py * 12 + 'deg')
})

document.addEventListener('pointerout', e => {
  const c = e.target.closest?.('.card, .ev, .note, .ad')
  if (c && !c.contains(e.relatedTarget)) { 
    c.style.removeProperty('--rx')
    c.style.removeProperty('--ry') 
  }
})

mountCubes(SECTIONS)