# MathSprint — Vercel Edition 🚀

This is a Vercel-ready rebuild of the uploaded MathSprint prototype. The interface is React + Vite; the Python API uses FastAPI. **There are no Streamlit imports or dependencies.**

## Included
- Teacher and student demo login
- Teacher class-code generation
- Six games: AdSumudi, Number Blitz, Fraction Frenzy, Equation Builder, Math Tower, Speed Round
- Question generator API with optional Gemini integration and built-in fallback questions
- Assignments, student answer entry, and printable worksheets
- Responsive dark neon arcade interface

## Deploy to Vercel
1. Extract this ZIP.
2. Push the contents of this folder to a GitHub repository.
3. In Vercel, choose **Add New → Project**, import that repository, and deploy.
4. Vercel should detect Vite for the frontend and the Python FastAPI app in `api/index.py` for `/api` requests.
5. Optional: in Vercel Project → Settings → Environment Variables, add `GEMINI_API_KEY` and redeploy.

The Python runtime supports FastAPI apps exported as a top-level `app` variable. This project exports `app` from `api/index.py`.

## Local development
Requirements: Node.js 18+ and Python 3.12+.

```bash
npm install
npm run dev
```

The frontend runs at the Vite local URL. To test the Python API locally, install its dependencies and run:

```bash
python -m pip install -r requirements.txt
uvicorn api.index:app --reload
```

For a Vercel-like local environment, install the Vercel CLI and run `vercel dev`.

## Important prototype limitations
- Login is a demo identity selector, not secure authentication.
- Class codes and assignments are stored in the browser's localStorage. This means assignments do not synchronize across different devices/browsers yet.
- To support real classrooms across devices, connect a persistent database and real authentication (for example, Supabase).
- The Gemini API key belongs only in Vercel Environment Variables. Never put it in frontend code or commit it to GitHub.
