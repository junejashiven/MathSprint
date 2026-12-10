MathSprint Arcade - updated source package

Included updates
- All six arcade games are available from the home screen.
- Added playable Equation Builder, Math Tower, and Speed Round games.
- Added a MathSprint lightning-bolt browser-tab icon (public/favicon.svg).
- Fixed the case-sensitive App.jsx import used by Linux/Vercel builds.
- Preserved the existing AdSumudi, Number Blitz, Fraction Frenzy, classroom screen, and styling.

Deployment
1. Upload the project contents to the GitHub repository connected to Vercel.
2. Vercel should install dependencies and run `npm run build` automatically.
3. Keep secrets in Vercel Environment Variables only. Do not create or commit a .env file.

Important current limitations
- The classroom screen in this source still stores its assignments and class code in each browser's localStorage. It is not yet connected to Vercel Blob, so data does not sync across devices or users.
- Google teacher sign-in, secure student accounts, server-side authorization, and Gemini assignment generation are not implemented in this uploaded source package.
- The three added games are playable standalone arcade games; they are not yet connected to classroom assignment/progress tracking.

Security
- The uploaded .env file and .git repository were intentionally excluded from this ZIP.
- If the Gemini API key from the original uploaded .env was real, rotate it in Google AI Studio and set the replacement as a server-side Vercel environment variable. Never expose it in a VITE_ variable.
