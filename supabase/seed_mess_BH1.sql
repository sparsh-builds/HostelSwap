-- Mess menu for BH-1 (hostel id B1 in src/config.js), typed from the photo of the printed sheet.
-- Run once in the SQL Editor. Running it again just overwrites the same rows, so it is safe.
-- CHECK BEFORE YOU RUN (the photo was cropped):
--   1. The day names were not visible. Rows are assumed to be Monday to Sunday, top to bottom.
--   2. The dinner column is cut off on the right. Monday dinner "Dal + R..." was read as Roti.
--   3. There is no snacks column on this sheet, so the app shows only Breakfast, Lunch and Dinner for BH-1.
-- To load another hostel, copy this file, change 'B1' on every line to that hostel's id (B2, B3, B4, G1, G2, G3) and edit the text.
insert into public.mess_menu (hostel, day, meal, items) values
  ('B1', 1, 'breakfast', 'Aaloo pyaz paratha + Butter + Chatni + Daliya + Sprouts + Milk'),  -- Mon
  ('B1', 1, 'lunch', 'Rajma + Chawal + Boondi Raita + Roti + Salad'),  -- Mon
  ('B1', 1, 'dinner', 'Kadhai Paneer + Dal + Roti + Ice-Cream'),  -- Mon
  ('B1', 2, 'breakfast', 'Banana + Daliya + Sprouts + Milk'),  -- Tue
  ('B1', 2, 'lunch', 'Kadhi Pakoda + Chawal + Roti + Salad'),  -- Tue
  ('B1', 2, 'dinner', 'Dal Tadka + Pulao + Roti + Kheer'),  -- Tue
  ('B1', 3, 'breakfast', 'Missi Roti + Chutney fry + Daliya + Sprouts + Milk'),  -- Wed
  ('B1', 3, 'lunch', 'Aloo/ Petha + Puri + Lassi + Chawal + Salad'),  -- Wed
  ('B1', 3, 'dinner', 'Shahi Paneer + Dal + Roti + Custard'),  -- Wed
  ('B1', 4, 'breakfast', 'Pav Bhaji + Daliya + Sprouts + Milk'),  -- Thu
  ('B1', 4, 'lunch', 'Chana Dal + Chawal + Pyaz Tamatar Raita + Roti + Salad'),  -- Thu
  ('B1', 4, 'dinner', 'Jeera Aaloo/ Aaloo Matar + Roti + Gulab Jamun'),  -- Thu
  ('B1', 5, 'breakfast', 'Paneer Paratha + Butter + Daliya + Sprouts + Milk'),  -- Fri
  ('B1', 5, 'lunch', 'Chole + Chawal + Roti + Salad + Kheera Raita'),  -- Fri
  ('B1', 5, 'dinner', 'Matar Paneer + Dal + Roti + Ladoo'),  -- Fri
  ('B1', 6, 'breakfast', 'Poha + Daliya + Sprouts + Milk'),  -- Sat
  ('B1', 6, 'lunch', 'Kala Chana + Dahi + Roti + Chawal + Salad'),  -- Sat
  ('B1', 6, 'dinner', 'Soya Badi + Dal + Roti + Kheer / Halwa'),  -- Sat
  ('B1', 0, 'breakfast', 'Pulaw + Daliya + Sprouts + Dahi'),  -- Sun
  ('B1', 0, 'lunch', 'Chole Bhature + Chawal + Lassi + Salad'),  -- Sun
  ('B1', 0, 'dinner', 'Fry Mix Veg + Dal + Roti + Seviya')  -- Sun
on conflict (hostel, day, meal) do update set items = excluded.items, updated_at = now();
