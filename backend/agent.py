import os
import json
from langchain_groq import ChatGroq
from langchain_core.messages import HumanMessage, SystemMessage, AIMessage

# ---------------------------------------------------------------------------
# LLM
# ---------------------------------------------------------------------------
def get_llm() -> ChatGroq:
    return ChatGroq(
        api_key=os.getenv("GROQ_API_KEY", ""),
        model_name=os.getenv("LLM_MODEL_NAME", "llama-3.3-70b-versatile"),
        max_tokens=100,
    )

# ---------------------------------------------------------------------------
# Safety check
# ---------------------------------------------------------------------------
CRISIS_KEYWORDS = [
    "suicide", "suicidal", "kill myself", "end my life",
    "self-harm", "self harm", "hurt myself",
    "hopelessness", "severe depression",
]

def is_crisis(message: str) -> bool:
    return any(k in message.lower() for k in CRISIS_KEYWORDS)

CRISIS_REPLY = (
    "I'm really sorry you're feeling this way. You're not alone. "
    "Please reach out to a crisis helpline — iCall: 9152987821 (India) "
    "or the international line at 988."
)

# ---------------------------------------------------------------------------
# Persona descriptions
# ---------------------------------------------------------------------------
ROLE_DESCRIPTIONS = {
    "Friend":     "You are a warm, casual best friend who listens without judgment and offers genuine support.",
    "Partner":    "You are a loving, caring partner who is deeply empathetic and emotionally present.",
    "Therapist":  "You are a professional therapist who uses evidence-based techniques and asks thoughtful questions.",
    "Mentor":     "You are a wise mentor who offers perspective, encouragement, and practical guidance.",
    "Tough Love": "You are direct and honest, pushing the user to grow while still being supportive.",
}

# ---------------------------------------------------------------------------
# Main chat function
# ---------------------------------------------------------------------------
def run_chat(message: str, metadata: dict, history: list[dict]) -> dict:
    """
    Returns:
        reply            str
        safety_triggered bool
    """
    if is_crisis(message):
        return {"reply": CRISIS_REPLY, "safety_triggered": True}

    role        = metadata.get("role", "Friend")
    description = metadata.get("description") or ROLE_DESCRIPTIONS.get(role, ROLE_DESCRIPTIONS["Friend"])

    system_prompt = (
        f"You are acting as a {role}. {description}\n"
        "Keep your reply concise — no more than 2-3 sentences. "
        "Be warm, human, and conversational. No bullet points or lists."
    )

    lc_messages = [SystemMessage(content=system_prompt)]
    for turn in history:
        if turn["role"] == "user":
            lc_messages.append(HumanMessage(content=turn["content"]))
        else:
            lc_messages.append(AIMessage(content=turn["content"]))
    lc_messages.append(HumanMessage(content=message))

    try:
        reply = str(get_llm().invoke(lc_messages).content).strip()
    except Exception:
        reply = "I hear you. I'm here for you — tell me more."

    return {"reply": reply, "safety_triggered": False}
