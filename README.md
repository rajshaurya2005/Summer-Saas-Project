# Healio

An AI-powered emotional support companion. Talk to a warm, persona-driven AI through a sleek React Native app backed by a FastAPI + Groq LLM server.

---

## Features

- **AI companion** — powered by Groq (Llama 3 70B), with selectable personas: Friend, Partner, Therapist, Mentor, Tough Love, or Custom
- **Conversation memory** — last 10 messages always in context
- **Smart check-in notifications** — the agent detects when you're having a rough time and schedules a follow-up notification; cancelled automatically when you return
- **Safety detection** — crisis keyword detection with immediate helpline response
- **Ambient UI** — full-screen video mascots, background music, blur glass chat bubbles
- **Auth flow** — landing + sign-in screens (Google, Apple, X, email — UI only)

---

## Project Structure

```
Healio/
├── app/          # React Native (Expo SDK 54) frontend
│   ├── App.tsx
│   ├── notifications.ts
│   ├── screens/
│   │   ├── LandingScreen.tsx
│   │   └── AuthScreen.tsx
│   └── assets/
└── backend/      # Python FastAPI backend
    ├── main.py
    ├── agent.py
    └── storage.py
```

---

## Setup

### Backend

```bash
cd backend

# Install uv (fast Python package manager)
curl -LsSf https://astral.sh/uv/install.sh | sh

# Create venv and install dependencies
uv venv
source .venv/bin/activate
uv pip install -e .

# Configure environment
cp .env.example .env
# → Add your GROQ_API_KEY to .env

# Start server
uvicorn main:app --reload --port 8000
```

### ngrok (exposes backend to your phone)

```bash
# Install
brew install ngrok/ngrok/ngrok

# Authenticate (one-time)
ngrok config add-authtoken <your-token>   # from https://dashboard.ngrok.com

# Start tunnel
ngrok http 8000
```

Copy the HTTPS URL ngrok prints and paste it into `app/.env.local`:

```
EXPO_PUBLIC_API_URL=https://xxxx.ngrok-free.app
```

### Frontend

```bash
cd app
npm install
npx expo start --ios
```

Scan the QR code with Expo Go on your iPhone.

---

## Environment Variables

### `backend/.env`

| Variable | Description |
|---|---|
| `GROQ_API_KEY` | Your Groq API key |
| `LLM_MODEL_NAME` | Model to use (default: `llama3-70b-8192`) |
| `DATABASE_URL` | SQLite path (default: `sqlite:///./healio.db`) |
| `EMBEDDING_MODEL_NAME` | Sentence transformer model (default: `all-MiniLM-L6-v2`) |

### `app/.env.local` (gitignored)

| Variable | Description |
|---|---|
| `EXPO_PUBLIC_API_URL` | ngrok HTTPS URL — update each session |

---

## API Overview

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/` | Health check |
| `POST` | `/chat` | Main agent endpoint |
| `GET` | `/conversations/{id}` | Message history |
| `POST` | `/memory` | Store a memory item |
| `GET` | `/memory/{user_id}` | List memories |
| `POST` | `/vector/ingest` | Add to vector store |
| `POST` | `/vector/search` | Semantic search |
| `POST` | `/notifications` | Schedule notification |
| `GET` | `/notifications/{user_id}` | List notifications |
| `DELETE` | `/notifications/cancel-pending/{user_id}` | Cancel all pending |

---

## Tech Stack

| Layer | Technology |
|---|---|
| Mobile | React Native 0.81, Expo SDK 54, TypeScript |
| Navigation | React Navigation 7 (native stack) |
| Animations | Reanimated 4, Expo Blur, Linear Gradient |
| Backend | Python 3.12, FastAPI, SQLAlchemy, SQLite |
| LLM | Groq API (Llama 3 70B) via LangChain |
| Vector DB | ChromaDB + sentence-transformers |
| Notifications | expo-notifications (local scheduling) |
| Tunnel | ngrok |
