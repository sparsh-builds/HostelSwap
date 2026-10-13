# Naya section kaise jodein (4 steps)

Example: **Clubs** section.

1. `src/sections.js` mein ek line:
   `{ id: 'clubs', icon: '🎭', label: 'Clubs', faces: ['🎭', '🎸', '📸', '🎬', '♟️', '🎤'] }`
   (faces = hero ke 3D cube ke emoji)

2. `index.html` mein ek `<section>` (id wahi jo upar diya):
   ```html
   <section id="clubs" hidden>
     <div class="hero"><div class="scene" data-for="clubs" aria-hidden="true"></div><h1>Clubs</h1><p>Short line.</p></div>
     <div id="clublist" class="stack"></div>
   </section>
   ```

3. `src/main.js` mein `HOOKS` ke andar ek entry, aur data laane wala function:
   ```js
   clubs: { load: () => loadClubs(), add: () => show(clubForm()) },
   ```
   `loadClubs()` data laake `#clublist` mein cards daalta hai (loadEvents jaisa likho, `src/extras.js` dekho).

4. Database: `supabase/migrations/` mein nayi `.sql` file. Table + RLS policies `002_events_notes.sql` ki tarah copy karke badlo.

Bar mein phone par 4 sections aaram se aate hain (Home, Events, Notes, Me). Paanchva section jodna ho to "More" launcher banana padega.
