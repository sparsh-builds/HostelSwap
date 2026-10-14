// Bottom bar ke sections ki list (single source of truth). Naya section ka poora tarika: ADD_A_SECTION.md
// faces = hero ke 3D cube ke emoji (6 se kam diye to repeat ho jaate hain). Phone par bar mein 4 items aaram se aate hain (Wanted bhi, Home ke andar ka board).
export const SECTIONS = [
  { id: 'home', icon: '🏠', label: 'Home', faces: ['🛏️', '❄️', '📚', '🧮', '👔', '🎒'] },
  { id: 'events', icon: '🏆', label: 'Events', faces: ['🏆', '🏏', '🎭', '🎉', '📢', '⚽'] },
  { id: 'notes', icon: '📚', label: 'Notes', faces: ['📄', '✏️', '📚', '🧠', '📝', '🎓'] },
  { id: 'lost', icon: '🔍', label: 'Lost & found', short: 'Lost', faces: ['🔑', '🎒', '📱', '💳', '🧢', '🔍'] },
  { id: 'me', icon: '👤', label: 'Me', bar: false }   // bar:false = not in bottom bar / top links; reached from the avatar menu
]
