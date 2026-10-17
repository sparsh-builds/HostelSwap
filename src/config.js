// EDIT THIS FILE to match your campus. No database change is needed to rename a hostel or change meal times.
// BH = boys hostel, GH = girls hostel (rename freely). id = short code stored in the database (keep it 10 characters or fewer and never change it later)
// name  = what people see, short = the tiny label on cards, mess = has its own mess menu
export const HOSTELS = [
  { id: 'B1', name: 'BH-1', short: 'BH-1', girls: false, mess: true },
  { id: 'B2', name: 'BH-2', short: 'BH-2', girls: false, mess: true },
  { id: 'B3', name: 'BH-3', short: 'BH-3', girls: false, mess: true },
  { id: 'B4', name: 'BH-4', short: 'BH-4', girls: false, mess: true },
  { id: 'G1', name: 'GH-1', short: 'GH-1', girls: true, mess: true },
  { id: 'G2', name: 'GH-2', short: 'GH-2', girls: true, mess: true },
  { id: 'G3', name: 'GH-3', short: 'GH-3', girls: true, mess: true },
  { id: 'X', name: 'Day scholar / other', short: 'Other', girls: false, mess: false }
]
export const hostelName = id => HOSTELS.find(h => h.id === id)?.name || ''
export const hostelShort = id => HOSTELS.find(h => h.id === id)?.short || ''

// Mess meal timings (24h). Used for the "Now" and "Next" marker on the menu page.
export const MEALS = [
  { id: 'breakfast', label: 'Breakfast', from: '07:30', to: '09:30' },
  { id: 'lunch', label: 'Lunch', from: '12:00', to: '14:30' },
  { id: 'snacks', label: 'Snacks', from: '16:30', to: '18:00' },
  { id: 'dinner', label: 'Dinner', from: '19:30', to: '21:30' }
]
export const DAYS = [{ d: 1, s: 'Mon' }, { d: 2, s: 'Tue' }, { d: 3, s: 'Wed' }, { d: 4, s: 'Thu' }, { d: 5, s: 'Fri' }, { d: 6, s: 'Sat' }, { d: 0, s: 'Sun' }]   // d = JS getDay()

// "Pay mess fees" button on the Mess page. Set it to '' to hide the button.
export const QFIX = 'https://www.eduqfix.com/PayDirect/#/student'
