import os
import random
from typing import List

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

app = FastAPI(title="MathSprint API", version="1.0.0")


class QuestionRequest(BaseModel):
    prompt: str = Field(min_length=1, max_length=1200)
    num_questions: int = Field(default=5, ge=3, le=15)


def demo_questions(prompt: str, count: int) -> List[str]:
    pool = [
        "What is 12 + 15? (27)",
        "Calculate 9 × 7. (63)",
        "What is 45 ÷ 5? (9)",
        "Solve 23 - 8. (15)",
        "What is 6²? (36)",
        "Find 3/4 of 20. (15)",
        "What is the next prime after 11? (13)",
        "Calculate 15% of 80. (12)",
        "What is 144 ÷ 12? (12)",
        "Solve 8 × 6 - 9. (39)",
        "What is 2.5 + 3.75? (6.25)",
        "A rectangle is 8 cm by 5 cm. What is its area? (40 cm²)",
        "What is 30% of 90? (27)",
        "What is the least common multiple of 4 and 6? (12)",
        "Solve 3x = 21. (x = 7)"
    ]
    random.shuffle(pool)
    return pool[:count]


@app.get("/")
def health():
    return {"name": "MathSprint API", "status": "ok"}


@app.get("/api/health")
def api_health():
    return {"status": "ok", "app": "MathSprint"}


@app.post("/api/generate-questions")
def generate_questions(request: QuestionRequest):
    key = os.getenv("GEMINI_API_KEY")
    if not key or key == "your_gemini_api_key_here":
        return {"questions": demo_questions(request.prompt, request.num_questions), "source": "demo"}

    try:
        import google.generativeai as genai
        genai.configure(api_key=key)
        model = genai.GenerativeModel("gemini-1.5-flash")
        instruction = (
            f'You are a math teacher. Generate exactly {request.num_questions} clear, '
            f'solvable math questions based on this request: "{request.prompt}". '
            "Return only a numbered list. Include each answer in parentheses at the end."
        )
        response = model.generate_content(instruction)
        raw = (response.text or "").strip()
        lines = [
            line.strip() for line in raw.splitlines()
            if line.strip() and (line.strip()[0].isdigit() or line.strip().startswith("-"))
        ]
        if not lines:
            raise ValueError("Gemini returned no numbered questions.")
        return {"questions": lines[:request.num_questions], "source": "gemini"}
    except Exception:
        # Keep the classroom app usable even if the optional AI provider is unavailable.
        return {"questions": demo_questions(request.prompt, request.num_questions), "source": "demo-fallback"}
