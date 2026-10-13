// 3D cube: har section ke hero mein 6 faces wala cube. Khud ghoomta hai, ungli/mouse se drag karke bhi ghuma sakte ho.
// Faces SECTIONS se bante hain (HTML mein emoji nahi), isliye faces kabhi 6 se zyada/kam nahi hote.
const BASE = 0.35, TILT = -22
export function mountCubes(sections) {
  const cubes = []
  document.querySelectorAll('.scene[data-for]').forEach(scene => {
    const faces = sections.find(s => s.id === scene.dataset.for)?.faces; if (!faces?.length) return
    const el = document.createElement('div'); el.className = 'cube'
    el.innerHTML = Array.from({ length: 6 }, (_, i) => `<span>${faces[i % faces.length]}</span>`).join('')
    scene.append(el)
    const c = { scene, el, rx: TILT, ry: 25 + cubes.length * 40, v: BASE, drag: false, x: 0, y: 0, seen: true }
    scene.addEventListener('pointerdown', e => { c.drag = true; c.x = e.clientX; c.y = e.clientY; scene.setPointerCapture(e.pointerId) })
    scene.addEventListener('pointermove', e => {
      if (!c.drag) return
      const dx = e.clientX - c.x, dy = e.clientY - c.y; c.x = e.clientX; c.y = e.clientY
      c.ry += dx * 0.8; c.rx = Math.max(-70, Math.min(70, c.rx - dy * 0.8)); c.v = Math.max(-8, Math.min(8, dx * 0.3))   // chhodne par thodi der ghoomta rehta hai
    })
    const end = () => { c.drag = false }
    scene.addEventListener('pointerup', end); scene.addEventListener('pointercancel', end)
    cubes.push(c)
  })
  const paint = c => { c.el.style.transform = `rotateX(${c.rx}deg) rotateY(${c.ry}deg)` }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return cubes.forEach(paint)   // motion band: cube sirf khada rehta hai
  const io = new IntersectionObserver(es => es.forEach(e => { cubes.find(c => c.scene === e.target).seen = e.isIntersecting }))
  cubes.forEach(c => io.observe(c.scene))
  let last = performance.now()
  const tick = t => {
    const dt = Math.min(3, (t - last) / 16.7); last = t
    for (const c of cubes) {
      if (!c.seen) continue   // jo section dikh hi nahi raha, uska cube nahi chalta
      if (!c.drag) { c.ry += c.v * dt; c.v += (BASE - c.v) * 0.03; c.rx += (TILT - c.rx) * 0.04 }
      paint(c)
    }
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}
