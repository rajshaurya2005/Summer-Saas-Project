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
        model_name=os.getenv("LLM_MODEL_NAME", "llama3-70b-8192"),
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
# Notification decision
# ---------------------------------------------------------------------------
NOTIFICATION_SYSTEM = """You are a caring AI assistant deciding whether to schedule a
follow-up notification for a user based on their recent conversation.

Analyse the conversation and decide:
- If the user seems distressed, had a rough night, is going through something hard,
  or would benefit from a morning check-in, schedule one.
- If the conversation is casual or positive, do NOT schedule one.

Reply ONLY with valid JSON — no explanation, no markdown, no extra text.

If you should schedule a notification:
{"schedule": true, "title": "...", "body": "...", "delay_hours": <number>}

- title: short (max 6 words), warm
- body: one caring sentence referencing what they shared
- delay_hours: float, typically 6–10 (morning check-in) or 1–3 (quick follow-up)

If you should NOT schedule:
{"schedule": false}"""

def decide_notification(history: list[dict], last_user_msg: str) -> dict | None:
    """
    Returns a notification dict {title, body, delay_hours} or None.
    Uses a separate fast LLM call with max_tokens=80 so it doesn't slow down the reply.
    """
    # Build a compact conversation summary for the decision
    convo_lines = []
    for turn in history[-6:]:  # last 6 turns is enough context
        prefix = "User" if turn["role"] == "user" else "AI"
        convo_lines.append(f"{prefix}: {turn['content']}")
    convo_lines.append(f"User: {last_user_msg}")
    convo_text = "\n".join(convo_lines)

    try:
        llm = ChatGroq(
            api_key=os.getenv("GROQ_API_KEY", ""),
            model_name=os.getenv("LLM_MODEL_NAME", "llama3-70b-8192"),
            max_tokens=80,
        )
        response = llm.invoke([
            SystemMessage(content=NOTIFICATION_SYSTEM),
            HumanMessage(content=convo_text),
        ])
        raw = str(response.content).strip()
        # Strip markdown code fences if present
        if raw.startswith("```"):
            raw = raw.split("```")[1]
            if raw.startswith("json"):
                raw = raw[4:]
        data = json.loads(raw)
        if data.get("schedule") is True:
            return {
                "title":       data.get("title", "Checking in on you"),
                "body":        data.get("body", "How are you feeling?"),
                "delay_hours": float(data.get("delay_hours", 8)),
            }
    except Exception:
        pass
    return None

# ---------------------------------------------------------------------------
# Main chat function
# ---------------------------------------------------------------------------
def run_chat(message: str, metadata: dict, history: list[dict]) -> dict:
    """
    Returns:
        reply            str
        safety_triggered bool
        notification     dict | None  — {title, body, delay_hours} or None
    """
    if is_crisis(message):
        return {"reply": CRISIS_REPLY, "safety_triggered": True, "notification": None}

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

    # Decide notification in parallel context (same thread, fast call)
    notification = decide_notification(history, message)

    return {
        "reply":            reply,
        "safety_triggered": False,
        "notification":     notification,
    }
