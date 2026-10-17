// Bottom bar ke sections ki list (single source of truth). Naya section ka poora tarika: ADD_A_SECTION.md
// faces = hero ke 3D cube ke emoji (6 se kam diye to repeat ho jaate hain). Phone par bar mein items aaram se aate hain.
export const SECTIONS = [
  { id: 'home', icon: '🏠', label: 'Home', faces: ['🛏️', '❄️', '📚', '🧮', '👔', '🎒'] },
  { id: 'mess', icon: '🍽️', label: 'Mess', faces: ['🍛', '☕', '🥗', '🍲', '🍳', '🍽️'] },
  { id: 'events', icon: '🏆', label: 'Events', faces: ['🏆', '🏏', '🎭', '🎉', '📢', '⚽'] },
  { id: 'notes', icon: '📚', label: 'Notes', faces: ['📄', '✏️', '📚', '🧠', '📝', '🎓'] },
  { id: 'lost', icon: '🔍', label: 'Lost & found', short: 'Lost', faces: ['🔑', '🎒', '📱', '💳', '🧢', '🔍'] },
  { id: 'me', icon: '👤', label: 'Me', bar: false }   // bar:false = avatar menu se access hota hai
]

