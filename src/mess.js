import { esc } from './ui.js'

export const BOYS_HOSTELS = [
  { id: 'bh1', name: 'Boys Hostel 1' },
  { id: 'bh2', name: 'Boys Hostel 2' },
  { id: 'bh3', name: 'Boys Hostel 3' },
  { id: 'bh4', name: 'Boys Hostel 4' }
]

// Sample weekly menu data (Tu yahan apna real menu daal sakta hai)
const SAMPLE_MENU = {
  Monday: { breakfast: 'Aloo Paratha + Curd + Tea', lunch: 'Rajma Chawal + Salad', snacks: 'Tea + Biscuits', dinner: 'Mix Veg + Chapati + Dal' },
  Tuesday: { breakfast: 'Poha + Tea', lunch: 'Kadhi Chawal + Boondi', snacks: 'Samosa + Tea', dinner: 'Paneer Butter Masala + Naan' },
  Wednesday: { breakfast: 'Bread Butter + Omelette/Banana', lunch: 'Chole Chawal + Raita', snacks: 'Maggi + Tea', dinner: 'Chicken/Soyabean Curry + Rice' },
  Thursday: { breakfast: 'Stuffed Paratha + Tea', lunch: 'Aloo Jeera + Puri + Dal', snacks: 'Biscuit + Tea', dinner: 'Dal Tadka + Rice + Seasonal Veg' },
  Friday: { breakfast: 'Idli Sambhar + Tea', lunch: 'Fried Rice + Manchurian', snacks: 'Bread Pakoda', dinner: 'Matar Paneer + Chapati' },
  Saturday: { breakfast: 'Pav Bhaji', lunch: 'Dal Makhani + Rice', snacks: 'Tea + Rusk', dinner: 'Kheer + Special Thali' },
  Sunday: { breakfast: 'Chole Bhature + Tea', lunch: 'Biryani + Raita', snacks: 'Chips + Cold Drink', dinner: 'Egg Curry / Paneer Bhurji + Roti' }
}

export function renderMess(S, activeHostel = 'bh1') {
  const hostelTabs = BOYS_HOSTELS.map(h => 
    `<button class="${activeHostel === h.id ? 'on' : ''}" data-act="messhostel" data-v="${h.id}">${h.name}</button>`
  ).join('')

  const menuRows = Object.entries(SAMPLE_MENU).map(([day, m]) => `
    <div class="box" style="margin-bottom: 12px;">
      <h3 style="color: var(--acc); margin-bottom: 6px;">${day}</h3>
      <div class="meta" style="display: grid; gap: 4px;">
        <div>🍳 <b>Breakfast:</b> ${esc(m.breakfast)}</div>
        <div>🍛 <b>Lunch:</b> ${esc(m.lunch)}</div>
        <div>☕ <b>Snacks:</b> ${esc(m.snacks)}</div>
        <div>🍲 <b>Dinner:</b> ${esc(m.dinner)}</div>
      </div>
    </div>
  `).join('')

  return `
    <div class="hero">
      <h1>Boys Hostel <em>Mess Menu</em></h1>
      <p>Check out the weekly mess schedule for all boys hostels. No need to hunt through WhatsApp photos!</p>
    </div>
    <div class="chips" style="margin-bottom: 16px;">${hostelTabs}</div>
    <div class="stack">${menuRows}</div>
  `
}