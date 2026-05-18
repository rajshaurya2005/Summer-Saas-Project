import json
import httpx
from datetime import datetime
from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from storage import (
    get_db, ChatRequest, ChatResponse,
    MemoryRequest, VectorIngestRequest, VectorSearchRequest, NotificationRequest,
    Message, MemoryItem, VectorDocument, NotificationTask, SafetyEvent,
    insert_vector, search_vector, delete_vector,
)
from agent import run_chat

app = FastAPI(title="Healio Backend")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------------------------
# Health / utility
# ---------------------------------------------------------------------------

@app.get("/")
def health_check():
    return {"status": "ok"}

@app.get("/ngrok-url")
def get_ngrok_url():
    for port in [4040, 4041]:
        try:
            resp = httpx.get(f"http://127.0.0.1:{port}/api/tunnels", timeout=2.0)
            if resp.status_code == 200:
                tunnels = resp.json().get("tunnels", [])
                for tunnel in tunnels:
                    if tunnel.get("proto") == "https":
                        return {"url": tunnel["public_url"]}
                if tunnels:
                    return {"url": tunnels[0]["public_url"]}
        except Exception:
            continue
    raise HTTPException(status_code=503, detail="ngrok tunnel not found. Is ngrok running?")

# ---------------------------------------------------------------------------
# Chat — the only hot path
# ---------------------------------------------------------------------------

@app.post("/chat", response_model=ChatResponse)
def chat_endpoint(req: ChatRequest, db: Session = Depends(get_db)):
    # 1. Fetch last 10 messages as context
    recent = (
        db.query(Message)
        .filter(Message.conversation_id == req.conversation_id)
        .order_by(Message.created_at.desc())
        .limit(10)
        .all()
    )
    history = [{"role": m.role, "content": m.content} for m in reversed(recent)]

    # 2. Run agent
    result = run_chat(req.message, req.metadata or {}, history)

    # 3. Persist messages
    db.add(Message(
        conversation_id=req.conversation_id,
        role="user",
        content=req.message,
        metadata_json=json.dumps(req.metadata) if req.metadata else None,
    ))
    db.add(Message(
        conversation_id=req.conversation_id,
        role="assistant",
        content=result["reply"],
    ))

    # 4. Log safety event
    if result["safety_triggered"]:
        db.add(SafetyEvent(
            user_id=req.user_id,
            severity="High",
            trigger_text=req.message,
            handled=True,
        ))

    # 5. Persist notification task if agent scheduled one
    notif = result.get("notification")
    if notif:
        from datetime import timedelta
        scheduled_for = datetime.utcnow() + timedelta(hours=notif["delay_hours"])
        db.add(NotificationTask(
            user_id=req.user_id,
            title=notif["title"],
            body=notif["body"],
            scheduled_for=scheduled_for,
            status="pending",
        ))

    db.commit()

    return ChatResponse(
        reply=result["reply"],
        retrieved_contexts=[],
        memory_actions=[],
        notification_actions=[],
        safety_triggered=result["safety_triggered"],
        notification=notif,
    )

# ---------------------------------------------------------------------------
# Conversation history
# ---------------------------------------------------------------------------

@app.get("/conversations/{conversation_id}")
def get_conversation(conversation_id: int, db: Session = Depends(get_db)):
    msgs = (
        db.query(Message)
        .filter(Message.conversation_id == conversation_id)
        .order_by(Message.created_at)
        .all()
    )
    return [{"id": m.id, "role": m.role, "content": m.content, "created_at": m.created_at} for m in msgs]

# ---------------------------------------------------------------------------
# Memory
# ---------------------------------------------------------------------------

@app.post("/memory")
def create_memory(req: MemoryRequest, db: Session = Depends(get_db)):
    item = MemoryItem(
        user_id=req.user_id,
        content=req.content,
        category=req.category,
        tags=json.dumps(req.tags),
        confidence=100,
    )
    db.add(item)
    db.commit()
    return {"status": "ok", "id": item.id}

@app.get("/memory/{user_id}")
def get_memory(user_id: int, db: Session = Depends(get_db)):
    items = db.query(MemoryItem).filter(MemoryItem.user_id == user_id).all()
    return [{"id": i.id, "content": i.content, "category": i.category, "tags": json.loads(i.tags)} for i in items]

@app.delete("/memory/{memory_id}")
def del_memory(memory_id: int, db: Session = Depends(get_db)):
    db.query(MemoryItem).filter(MemoryItem.id == memory_id).delete()
    db.commit()
    return {"status": "deleted"}

# ---------------------------------------------------------------------------
# Vector store
# ---------------------------------------------------------------------------

@app.post("/vector/ingest")
def vector_ingest(req: VectorIngestRequest, db: Session = Depends(get_db)):
    insert_vector(req.user_id, req.content, req.metadata)
    db.add(VectorDocument(
        user_id=req.user_id,
        content=req.content,
        chunk_index=0,
        metadata_json=json.dumps(req.metadata),
    ))
    db.commit()
    return {"status": "ingested"}

@app.post("/vector/search")
def vector_search(req: VectorSearchRequest):
    return {"results": search_vector(req.query, req.user_id, req.top_k, req.filters)}

@app.delete("/vector/{document_id}")
def vector_delete(document_id: str):
    delete_vector(document_id)
    return {"status": "deleted"}

# ---------------------------------------------------------------------------
# Notifications
# ---------------------------------------------------------------------------

@app.post("/notifications")
def create_notification(req: NotificationRequest, db: Session = Depends(get_db)):
    task = NotificationTask(
        user_id=req.user_id,
        title=req.title,
        body=req.body,
        scheduled_for=datetime.fromisoformat(req.scheduled_for),
        status="pending",
    )
    db.add(task)
    db.commit()
    return {"status": "created", "id": task.id}

@app.get("/notifications/{user_id}")
def list_notifications(user_id: int, db: Session = Depends(get_db)):
    tasks = db.query(NotificationTask).filter(NotificationTask.user_id == user_id).all()
    return [{"id": t.id, "title": t.title, "scheduled_for": t.scheduled_for, "status": t.status} for t in tasks]

@app.delete("/notifications/{notification_id}")
def del_notification(notification_id: int, db: Session = Depends(get_db)):
    db.query(NotificationTask).filter(NotificationTask.id == notification_id).delete()
    db.commit()
    return {"status": "deleted"}

@app.delete("/notifications/cancel-pending/{user_id}")
def cancel_pending_notifications(user_id: int, db: Session = Depends(get_db)):
    """Called by the app when the user opens it and sends a message.
    Marks all pending notifications as cancelled so the app knows to dismiss them."""
    updated = (
        db.query(NotificationTask)
        .filter(
            NotificationTask.user_id == user_id,
            NotificationTask.status == "pending",
        )
        .all()
    )
    for task in updated:
        task.status = "cancelled"
    db.commit()
    return {"status": "cancelled", "count": len(updated)}
