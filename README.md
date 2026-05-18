# Healio: AI-Powered Emotional Support & Wellness Companion

Healio is a professional, empathetic AI-driven emotional support platform designed to provide accessible wellness guidance. It combines advanced Large Language Models (LLMs) with personalized memory and vector-based knowledge retrieval to offer a supportive, human-like experience.

---

## 🚀 Features

- **Empathetic AI Personas:** Choose from multiple support roles (Friend, Partner, Therapist, Mentor, Tough Love) to match your emotional needs.
- **Persistent Memory:** The system remembers your preferences, hobbies, and past conversations to provide deeply personalized support.
- **Vector Search (RAG):** Utilizes Retrieval-Augmented Generation to provide context-aware responses based on ingested wellness documents.
- **Safety First:** Built-in crisis detection that identifies high-risk keywords and provides immediate resources for professional help.
- **Mobile-First Experience:** A beautiful, responsive React Native application with smooth animations and integrated wellness music.
- **Automated Notifications:** Schedule reminders and wellness check-ins.

---

## 🛠️ Tech Stack

### **Backend**
- **Framework:** FastAPI (Python 3.12+)
- **AI/LLM:** LangChain, Groq (Llama 3.3 70B)
- **Database:** SQLAlchemy (SQLite) for relational data.
- **Vector Store:** ChromaDB for semantic search and retrieval.
- **Embeddings:** HuggingFace `all-MiniLM-L6-v2` for local, fast embedding generation.
- **Package Manager:** `uv` for lightning-fast dependency management.

### **Frontend**
- **Framework:** React Native (Expo)
- **Styling:** Expo Blur, Linear Gradient, Reanimated for a polished UI.
- **Navigation:** React Navigation (Native Stack)
- **Multimedia:** Expo Video and Audio for background visuals and music.

---

## 📦 Installation & Setup

### **Prerequisites**
- Python 3.12+
- Node.js & npm
- [uv](https://astral.sh/uv/) package manager
- [ngrok](https://ngrok.com/) (for mobile-to-backend connectivity)

### **1. Backend Setup**
```bash
cd backend
cp .env.example .env
# Edit .env and add your GROQ_API_KEY
uv venv
source .venv/bin/activate
uv pip install -e .
uvicorn main:app --reload --port 8000
```

### **2. Frontend Setup**
```bash
cd app
cp .env.example .env.local
# Update EXPO_PUBLIC_API_URL with your ngrok/server URL
npm install
npx expo start
```

---

## 📂 Project Structure

```text
Healio/
├── app/                # React Native (Expo) application
│   ├── assets/         # Multimedia assets (video/music)
│   ├── screens/        # UI Screens (Auth, Landing, Chat)
│   └── App.tsx         # Main entry point and API logic
├── backend/            # FastAPI server
│   ├── agent.py        # AI Agent logic and safety checks
│   ├── storage.py      # Database and Vector store management
│   ├── main.py         # API endpoints
│   └── hf_cache/       # Local cache for embedding models
└── prd.md              # Product Requirements Document
```

---

## 🛡️ Safety & Security
Healio is a prototype designed for emotional support and is **not** a replacement for professional medical advice or therapy. It includes a proactive safety layer that triggers crisis resources if distress is detected.

## 📄 License
This project is for educational/portfolio purposes.

---
*Created as part of the Summer SaaS Project.*
