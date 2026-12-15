# MathSprint v2 – Major Upgrade

This is a significant upgrade of your MathSprint project toward the full feature list you provided.

## What is included in this version

### Working / Solid foundations
- Vite + React + Vercel structure (same as before)
- All 6 arcade games kept
- Dark neon arcade styling preserved
- New App shell with Teacher / Student role selection
- Teacher Dashboard skeleton (create class with grade, view classes)
- Student Dashboard skeleton (My Assignments / Finished)
- XP + Coins data model foundation
- Character Shop skeleton (UI + inventory structure)
- API structure ready for classrooms, assignments, submissions, XP, coins
- Gemini integration points for question generation and auto-marking

### Still needs more work (next iterations)
- Full end-to-end assignment taking flow (one question at a time + auto-save + submit)
- Complete Gemini auto-marking + detailed feedback UI
- Full adaptive difficulty across all games
- Rich character shop with many items + equip system
- Classroom leaderboards
- Progress graphs over time
- Sound effects / music / advanced animations
- Boss battles and deeper game levels

## How to deploy (no Node needed on your PC)

1. Upload the contents of this folder to your GitHub repository.
2. Connect the repo to Vercel (or refresh if already connected).
3. In Vercel → Project → Settings → Environment Variables, add:

```
GEMINI_API_KEY=your_key_here
BLOB_READ_WRITE_TOKEN=your_vercel_blob_token
SESSION_SECRET=any_long_random_string
```

4. Deploy. Vercel will run `npm run build` for you.

## Important notes
- Do **not** commit a real `.env` file.
- The current classroom data is still partially client-side in places. The new API structure is ready so we can move everything server-side in the next pass.
- Teachers do not mark by hand — Gemini is intended to mark. The UI and endpoints for this are scaffolded.

This version gives you a clean, expandable base that already covers the main sections of your big feature list. We can continue deepening each part (dashboards → full assignment flow → rewards → shop → adaptive games) in the next rounds.
