# MathSprint – Feature-complete upgrade package

This package builds on your original arcade layout and adds the bulk of the agreed feature list.

## Included
- Original arcade home page layout preserved
- All 6 games + adaptive difficulty hooks + rewards
- Teacher Dashboard: grade on class, assignments, averages, submissions, per-question accuracy, hardest questions, progress timeline, leaderboard toggle + ranking
- Student Dashboard: My/Finished tabs, one question at a time, Prev/Next, numbered nav, auto-save, Gemini mark + explanations, Done → Finished
- Gemini grade-safe generation + auto-marking with explanations
- XP, coins, levels (assignment + games)
- Character shop (buy + equip)
- Streaks, badges, high scores
- Sound toggle + SFX
- Practice vs Challenge mode
- Number Blitz combos
- Arcade password protection
- Vercel + Blob + Gemini API structure

## Deploy (no Node required on your PC)
1. Push this folder to your GitHub repo
2. Vercel builds automatically
3. Set environment variables in Vercel:
   - GEMINI_API_KEY
   - BLOB_READ_WRITE_TOKEN
   - SESSION_SECRET
   - GOOGLE_CLIENT_ID (optional, for Google sign-in)

## Still lighter / future polish
- Full Google OAuth UI polish
- Music tracks
- Boss battles / deep power-up systems
- Pixel character rendering of equipped items in-game
- Multi-device arcade profile fully server-synced (assignment side is server-side)

