import os, time, requests
from dotenv import load_dotenv
load_dotenv("/app/backend/.env")
KEY = os.environ["EMERGENT_LLM_KEY"]
# Fal Universal Key supports queue inference through Emergent proxy only, not Fal Platform APIs.
BASE = os.environ.get("INTEGRATION_PROXY_URL", "https://integrations.emergentagent.com").rstrip("/") + "/api/v1/fal"
def H(extra=None):
    h = {"Authorization": f"Bearer {KEY}", "Content-Type": "application/json"}
    if os.environ.get("job_id"): h["X-App-ID"] = h["X-Job-ID"] = os.environ["job_id"]
    if extra: h.update(extra)
    return h
def catalog(q):
    r = requests.get(f"{BASE}/catalog/models", headers=H(), params={"q": q, "status": "active", "limit": 10}, timeout=30)
    r.raise_for_status(); return r.json().get("models", [])
def submit(endpoint, payload):
    r = requests.post(f"{BASE}/proxy", headers=H({"X-Fal-Target-Url": f"https://queue.fal.run/{endpoint}"}), json=payload, timeout=60)
    if r.status_code == 402: raise SystemExit("INSUFFICIENT_CREDITS")
    r.raise_for_status(); return r.json()
def wait(sub, timeout=1200):
    end = time.time() + timeout
    while time.time() < end:
        try:
            s = requests.get(sub["status_url"], headers=H(), timeout=30).json()
        except Exception:
            time.sleep(5); continue
        st = (s.get("status") or "").upper()
        if st in ("COMPLETED", "OK"):
            return requests.get(sub["response_url"], headers=H(), timeout=60).json()
        if st in ("FAILED", "ERROR", "CANCELLED", "CANCELED"): raise RuntimeError(str(s)[:300])
        time.sleep(5)
    raise TimeoutError
