import os
from contextvars import ContextVar
from fastapi import HTTPException

current_identity: ContextVar[dict | None] = ContextVar("current_identity", default=None)

def require_identity(user_id=None, admin=False):
    user = current_identity.get()
    if not user or not user.get("id"):
        raise HTTPException(401, "Sign in to continue")
    is_admin = user.get("app_metadata", {}).get("role") == "admin"
    if admin and not is_admin:
        raise HTTPException(403, "Administrator access required")
    if user_id and user_id != user["id"] and not is_admin:
        raise HTTPException(403, "This account cannot access another member's records")
    return user

async def verify_bearer(authorization, client):
    if not authorization or not authorization.startswith("Bearer ") or len(authorization) > 10000:
        raise HTTPException(401, "Sign in to continue")
    url = os.getenv("NEXT_PUBLIC_SUPABASE_URL", "").rstrip("/")
    key = os.getenv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "")
    if not url or not key:
        raise HTTPException(503, "Authentication is not configured")
    response = await client.get(f"{url}/auth/v1/user", headers={"Authorization": authorization, "apikey": key})
    if response.status_code != 200:
        raise HTTPException(401, "Your session has expired. Sign in again")
    user = response.json()
    if not user.get("id"):
        raise HTTPException(401, "Invalid session")
    return user
