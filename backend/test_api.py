import requests
import json
import time

BASE_URL = "http://localhost:8000"

def run_test():
    print("--- Starting API Tests ---\n")

    # 1. Test Health Check
    print("1. Testing Health Check (GET /)...")
    res = requests.get(f"{BASE_URL}/")
    print(res.status_code, res.json())
    print()

    # 2. Test Memory
    print("2. Testing Memory (POST /memory)...")
    mem_data = {
        "user_id": 1,
        "content": "User loves playing guitar.",
        "category": "hobbies",
        "tags": ["music", "guitar"]
    }
    res = requests.post(f"{BASE_URL}/memory", json=mem_data)
    print(res.status_code, res.json())
    memory_id = res.json().get("id")
    print()

    print("3. Testing Get Memory (GET /memory/1)...")
    res = requests.get(f"{BASE_URL}/memory/1")
    print(res.status_code, res.json())
    print()

    # 4. Test Chat (Agent)
    print("4. Testing Chat Endpoint (POST /chat)...")
    chat_data = {
        "user_id": 1,
        "conversation_id": 100,
        "message": "Hi, I am feeling a bit stressed today about my music performance.",
        "metadata": {
            "role": "Music Coach",
            "description": "Act as an encouraging and highly professional music coach."
        }
    }
    res = requests.post(f"{BASE_URL}/chat", json=chat_data)
    print("Chat Response Status:", res.status_code)
    try:
        print("Chat Response Body:", json.dumps(res.json(), indent=2))
    except Exception as e:
        print("Error parsing chat JSON:", e, res.text)
    print()

    # 5. Test Conversation History
    print("5. Testing Conversation History (GET /conversations/100)...")
    res = requests.get(f"{BASE_URL}/conversations/100")
    print(res.status_code, len(res.json()), "messages returned.")
    print()

    # 6. Test Vector Ingestion
    print("6. Testing Vector Ingest (POST /vector/ingest)...")
    vec_data = {
        "user_id": 1,
        "content": "The user gets anxious before performing live.",
        "metadata": {"type": "performance_anxiety"}
    }
    res = requests.post(f"{BASE_URL}/vector/ingest", json=vec_data)
    print(res.status_code, res.json())
    print()

    time.sleep(1) # wait for chroma

    # 7. Test Vector Search
    print("7. Testing Vector Search (POST /vector/search)...")
    vec_search_data = {
        "user_id": 1,
        "query": "Is the user anxious about performing?",
        "top_k": 2
    }
    res = requests.post(f"{BASE_URL}/vector/search", json=vec_search_data)
    print(res.status_code, res.json())
    print()

    print("--- Tests Complete ---")

if __name__ == "__main__":
    try:
        run_test()
    except requests.exceptions.ConnectionError:
        print("Error: Could not connect to backend. Is the server running on localhost:8000?")
