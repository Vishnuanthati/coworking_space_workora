import json
import os
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from recommendation import compute_recommendation_score
from workspace_data import normalize_city, matches_city, filter_workspaces
from access import current_identity, require_identity, verify_bearer

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

MOCK_DB_PATH = BASE_DIR / "lib" / "mock_db.json"
GOOGLE_MAPS_API_KEY = os.getenv("GOOGLE_MAPS_API_KEY") or os.getenv("NEXT_PUBLIC_GOOGLE_MAPS_API_KEY")

if os.getenv("APP_ENV") == "production":
    raise RuntimeError("The optional file-backed development service is disabled in production. Use the Next.js PostgreSQL data layer.")

app = FastAPI(title="Coworking IQ Development Services", version="1.0.0")

@app.middleware("http")
async def authenticate_api(request: Request, call_next):
    if not request.url.path.startswith("/api/") or request.method == "OPTIONS":
        return await call_next(request)
    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            user = await verify_bearer(request.headers.get("authorization"), client)
        token = current_identity.set(user)
        try:
            return await call_next(request)
        finally:
            current_identity.reset(token)
    except HTTPException as error:
        return JSONResponse({"detail": error.detail}, status_code=error.status_code)
    except Exception:
        return JSONResponse({"detail": "Authentication temporarily unavailable"}, status_code=503)

app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv("ALLOWED_ORIGINS", "http://localhost:3000,http://localhost:3001").split(","),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class MemoryStore:
    def __init__(self, db_path: Path):
        self.db_path = db_path
        self.data: Dict[str, Any] = {}
        self.load()

    def load(self) -> None:
        if self.db_path.exists():
            with open(self.db_path, "r", encoding="utf-8") as f:
                self.data = json.load(f)
        else:
            self.data = {
                "users": [],
                "workspaces": [],
                "reviews": [],
                "bookings": [],
                "favorites": [],
                "locations": [],
            }

    def save(self) -> None:
        with open(self.db_path, "w", encoding="utf-8") as f:
            json.dump(self.data, f, indent=2)


store = MemoryStore(MOCK_DB_PATH)


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


async def fetch_realtime_workspaces(city: Optional[str], search: Optional[str]) -> List[Dict[str, Any]]:
    """Fetch current coworking details without persisting expiring photo references."""
    if not GOOGLE_MAPS_API_KEY:
        return []

    if not city or city == "All Cities":
        return []
    query_city = normalize_city(city)
    query_text = f"{search} coworking space in {query_city}" if search else f"coworking space in {query_city}"

    url = "https://places.googleapis.com/v1/places:searchText"
    headers = {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": GOOGLE_MAPS_API_KEY,
        "X-Goog-FieldMask": "places.id,places.displayName,places.formattedAddress,places.location,places.rating,places.userRatingCount,places.photos",
    }

    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            resp = await client.post(url, headers=headers, json={"textQuery": query_text, "maxResultCount": 15})
            if resp.status_code != 200:
                raise HTTPException(status_code=503, detail="Live workspace lookup unavailable")
            payload = resp.json()
            results = payload.get("places", [])
            if not results:
                return []

            live_spaces: List[Dict[str, Any]] = []

            for place in results[:15]:
                place_id = place.get("id")
                if not place_id:
                    continue
                ws_id = f"gp-{place_id}"
                loc = place.get("location", {})
                if "latitude" not in loc or "longitude" not in loc:
                    continue
                lat = float(loc["latitude"])
                lng = float(loc["longitude"])
                rating = float(place.get("rating", 0))
                display_name = place.get("displayName", {}).get("text", "Coworking Space")
                formatted_address = place.get("formattedAddress", query_city)
                user_ratings_total = place.get("userRatingCount", 0)

                photos = place.get("photos", [])
                images = [f"/api/workspace-photo?placeId={place_id}&photo={index}" for index, photo in enumerate(photos[:10]) if photo.get("name")]
                ws = {
                    "id": ws_id,
                    "name": display_name,
                    "description": f"Coworking venue at {formatted_address}." + (f" Rated {rating}/5 by {user_ratings_total} visitors." if place.get("rating") is not None else " Contact the venue for pricing and facilities."),
                    "address": formatted_address,
                    "latitude": lat,
                    "longitude": lng,
                    "pricePerDay": 0,
                    "pricePerHour": None,
                    "hourlyRateUnit": None,
                    "pricePerMonth": 0,
                    "wifiSpeed": 0,
                    "parking": False,
                    "cafeteria": False,
                    "meetingRooms": False,
                    "chargingPorts": False,
                    "noiseLevel": "Not provided",
                    "washroomRating": 0,
                    "trafficScore": 0,
                    "metroDistance": 0,
                    "availableSeats": 0,
                    "rating": rating,
                    "images": images,
                    "unverifiedFields": ["pricePerDay", "pricePerMonth", "wifiSpeed", "parking", "cafeteria", "meetingRooms", "chargingPorts", "noiseLevel", "washroomRating", "trafficScore", "metroDistance", "availableSeats"],
                    "createdAt": now_iso(),
                    "updatedAt": now_iso(),
                }
                live_spaces.append(ws)
                previous = next((i for i, item in enumerate(store.data.get("workspaces", [])) if item["id"] == ws_id), None)
                if previous is None:
                    store.data.setdefault("workspaces", []).append(ws)
                else:
                    store.data["workspaces"][previous] = ws

            return live_spaces
    except HTTPException:
        raise
    except Exception as error:
        raise HTTPException(status_code=503, detail="Live workspace lookup unavailable") from error


# ---------- Pydantic Models ----------

class BookingCreate(BaseModel):
    userId: str
    workspaceId: str
    date: str
    time: str
    teamSize: int
    purpose: str
    durationHours: int = 1
    requestType: str = "Tour"
    quotedTotal: Optional[float] = None


class BookingStatusUpdate(BaseModel):
    status: str


class FavoriteToggle(BaseModel):
    userId: str
    workspaceId: str


class ReviewCreate(BaseModel):
    userId: str
    rating: float
    comment: str


class ProfileUpdate(BaseModel):
    email: Optional[str] = None
    name: Optional[str] = None
    photoUrl: Optional[str] = None
    preferredBudget: Optional[float] = None
    preferredAmenities: Optional[List[str]] = None


class ChatRequest(BaseModel):
    message: str
    history: List[Dict[str, Any]] = []


# ---------- Health ----------

@app.get("/health")
def health():
    return {"status": "ok", "workspaces_cached": len(store.data.get("workspaces", []))}


# ---------- Workspaces ----------

@app.get("/api/workspaces")
async def get_workspaces(
    city: Optional[str] = None,
    search: Optional[str] = None,
    locality: Optional[str] = None,
    spaceType: Optional[str] = None,
    hourlyOnly: Optional[bool] = None,
    budget: Optional[float] = None,
    wifiSpeed: Optional[float] = None,
    parking: Optional[bool] = None,
    cafeteria: Optional[bool] = None,
    meetingRooms: Optional[bool] = None,
    chargingPorts: Optional[bool] = None,
    noiseLevel: Optional[str] = None,
    metroNearby: Optional[bool] = None,
    twentyFourSeven: Optional[bool] = None,
    silentWorkspace: Optional[bool] = None,
    teamSize: Optional[int] = None,
):
    warning = None
    try:
        live_spaces = await fetch_realtime_workspaces(city, search)
    except HTTPException:
        live_spaces = []
        warning = "Live lookup is unavailable. Showing stored listings for this city."
    stored = [w for w in store.data.get("workspaces", []) if matches_city(w.get("address", ""), city)]
    if warning and not stored:
        raise HTTPException(status_code=503, detail="Workspace lookup unavailable. Please try again.")
    # Live listings may lack amenity/pricing fields; keep stored city listings
    # discoverable instead of discarding them whenever Places returns anything.
    candidates = list({workspace["id"]: workspace for workspace in [*stored, *live_spaces]}.values())
    filtered = filter_workspaces(candidates, city=city, search=search, locality=locality, spaceType=spaceType, hourlyOnly=hourlyOnly, budget=budget, wifiSpeed=wifiSpeed,
        parking=parking, cafeteria=cafeteria, meetingRooms=meetingRooms, chargingPorts=chargingPorts,
        noiseLevel=noiseLevel, metroNearby=metroNearby, twentyFourSeven=twentyFourSeven,
        silentWorkspace=silentWorkspace, teamSize=teamSize)

    all_reviews = store.data.get("reviews", [])
    reviews_by_ws: Dict[str, List[Dict[str, Any]]] = {}
    for r in all_reviews:
        reviews_by_ws.setdefault(r.get("workspaceId", ""), []).append(r)

    workspaces_with_reviews = [
        {**w, "reviews": reviews_by_ws.get(w["id"], [])} for w in filtered
    ]

    recommendations = sorted(
        [compute_recommendation_score(w, None, budget) for w in workspaces_with_reviews if not w.get("unverifiedFields")],
        key=lambda x: x["score"],
        reverse=True,
    )

    return {"workspaces": workspaces_with_reviews, "recommendations": recommendations, "source": "places" if live_spaces else "stored", "warning": warning}


@app.get("/api/workspaces/{workspace_id}")
def get_workspace_by_id(workspace_id: str):
    ws = next((w for w in store.data.get("workspaces", []) if w["id"] == workspace_id), None)
    if not ws:
        raise HTTPException(status_code=404, detail="Workspace not found")
    reviews = [r for r in store.data.get("reviews", []) if r.get("workspaceId") == workspace_id]
    return {**ws, "reviews": reviews}


@app.post("/api/workspaces")
def create_workspace(payload: Dict[str, Any]):
    require_identity(admin=True)
    if payload.get("pricePerHour") is not None and (not isinstance(payload["pricePerHour"], (int, float)) or payload["pricePerHour"] <= 0 or payload.get("hourlyRateUnit") not in ("seat", "room")):
        raise HTTPException(422, "Enter a positive hourly rate and rate unit")
    new_ws = {
        **payload,
        "id": f"ws-{uuid.uuid4().hex[:8]}",
        "rating": 4.5,
        "createdAt": now_iso(),
        "updatedAt": now_iso(),
    }
    store.data.setdefault("workspaces", []).append(new_ws)
    store.save()
    return new_ws


@app.patch("/api/workspaces/{workspace_id}")
def update_workspace(workspace_id: str, payload: Dict[str, Any]):
    require_identity(admin=True)
    workspaces = store.data.get("workspaces", [])
    for idx, w in enumerate(workspaces):
        if w["id"] == workspace_id:
            workspaces[idx] = {**w, **payload, "updatedAt": now_iso()}
            store.save()
            return workspaces[idx]
    raise HTTPException(status_code=404, detail="Workspace not found")


@app.delete("/api/workspaces/{workspace_id}")
def delete_workspace(workspace_id: str):
    require_identity(admin=True)
    workspaces = store.data.get("workspaces", [])
    new_list = [w for w in workspaces if w["id"] != workspace_id]
    if len(new_list) == len(workspaces):
        return {"deleted": False}
    store.data["workspaces"] = new_list
    store.save()
    return {"deleted": True}


# ---------- Reviews ----------

@app.post("/api/workspaces/{workspace_id}/reviews")
def create_review(workspace_id: str, payload: ReviewCreate):
    require_identity(payload.userId)
    comment_lower = payload.comment.lower()
    pros: List[str] = []
    cons: List[str] = []

    if "wifi" in comment_lower or "internet" in comment_lower:
        if any(k in comment_lower for k in ("fast", "speed", "great")):
            pros.append("Fast WiFi")
        elif any(k in comment_lower for k in ("slow", "drop", "bad")):
            cons.append("WiFi issues")

    if any(k in comment_lower for k in ("quiet", "silent", "peaceful")):
        pros.append("Quiet workspace")
    elif any(k in comment_lower for k in ("noise", "loud", "noisy")):
        cons.append("Noisy environment")

    if any(k in comment_lower for k in ("clean", "tidy", "hygiene")):
        pros.append("Clean premises")

    if any(k in comment_lower for k in ("staff", "people", "host")) and any(
        k in comment_lower for k in ("friendly", "helpful", "nice")
    ):
        pros.append("Friendly staff")

    if "parking" in comment_lower:
        if any(k in comment_lower for k in ("easy", "good")):
            pros.append("Dedicated parking")
        else:
            cons.append("Parking limitations")

    if any(k in comment_lower for k in ("price", "expensive", "cost")):
        if any(k in comment_lower for k in ("cheap", "affordable", "reasonable")):
            pros.append("Affordable rates")
        else:
            cons.append("Premium pricing")

    if not pros:
        pros.append("Good facilities" if payload.rating >= 4 else "Reasonable desk setup")
    if not cons and payload.rating <= 3:
        cons.append("Minor structural noise")

    review = {
        "id": f"rev-{uuid.uuid4().hex[:8]}",
        "userId": payload.userId,
        "workspaceId": workspace_id,
        "rating": payload.rating,
        "comment": payload.comment,
        "pros": pros,
        "cons": cons,
        "createdAt": now_iso(),
    }
    store.data.setdefault("reviews", []).insert(0, review)
    store.save()
    return review


@app.delete("/api/reviews/{review_id}")
def delete_review(review_id: str):
    require_identity(admin=True)
    reviews = store.data.get("reviews", [])
    new_list = [r for r in reviews if r["id"] != review_id]
    if len(new_list) == len(reviews):
        return {"deleted": False}
    store.data["reviews"] = new_list
    store.save()
    return {"deleted": True}


# ---------- Favorites ----------

@app.get("/api/favorites")
def get_favorites(userId: Optional[str] = Query(None)):
    userId = require_identity(userId)["id"]
    fav_ids = {
        f["workspaceId"]
        for f in store.data.get("favorites", [])
        if f.get("userId") == userId
    }
    return [w for w in store.data.get("workspaces", []) if w["id"] in fav_ids]


@app.post("/api/favorites/toggle")
def toggle_favorite(payload: FavoriteToggle):
    require_identity(payload.userId)
    favs = store.data.get("favorites", [])
    existing = next(
        (
            i
            for i, f in enumerate(favs)
            if f.get("userId") == payload.userId and f.get("workspaceId") == payload.workspaceId
        ),
        None,
    )
    if existing is not None:
        favs.pop(existing)
        store.save()
        return {"isFavorite": False}
    favs.append(
        {
            "userId": payload.userId,
            "workspaceId": payload.workspaceId,
            "createdAt": now_iso(),
        }
    )
    store.save()
    return {"isFavorite": True}


# ---------- Bookings ----------

@app.get("/api/bookings")
def get_user_bookings(userId: Optional[str] = Query(None)):
    userId = require_identity(userId)["id"]
    ws_map = {w["id"]: w for w in store.data.get("workspaces", [])}
    return [
        {**b, "workspace": ws_map.get(b.get("workspaceId"))}
        for b in store.data.get("bookings", [])
        if b.get("userId") == userId
    ]


@app.get("/api/bookings/all")
def get_all_bookings():
    require_identity(admin=True)
    ws_map = {w["id"]: w for w in store.data.get("workspaces", [])}
    user_map = {u["id"]: u for u in store.data.get("users", [])}
    return [
        {
            **b,
            "workspace": ws_map.get(b.get("workspaceId")),
            "user": user_map.get(b.get("userId")),
        }
        for b in store.data.get("bookings", [])
    ]


@app.post("/api/bookings")
def create_booking(payload: BookingCreate):
    require_identity(payload.userId)
    if payload.durationHours < 1 or payload.durationHours > 8 or payload.teamSize < 1 or payload.teamSize > 100 or payload.requestType not in ("Tour", "Hourly", "Team inquiry"):
        raise HTTPException(422, "Invalid request details")
    booking = {
        "id": f"bk-{uuid.uuid4().hex[:8]}",
        "userId": payload.userId,
        "workspaceId": payload.workspaceId,
        "date": payload.date,
        "time": payload.time,
        "teamSize": payload.teamSize,
        "purpose": payload.purpose,
        "durationHours": payload.durationHours,
        "requestType": payload.requestType,
        "quotedTotal": None,
        "status": "Pending",
        "createdAt": now_iso(),
    }
    store.data.setdefault("bookings", []).insert(0, booking)
    store.save()
    return booking


@app.patch("/api/bookings/{booking_id}/status")
def update_booking_status(booking_id: str, payload: BookingStatusUpdate):
    for b in store.data.get("bookings", []):
        if b["id"] == booking_id:
            user = require_identity(b["userId"])
            if payload.status not in ("Pending", "Confirmed", "Cancelled"):
                raise HTTPException(422, "Invalid request status")
            if user.get("app_metadata", {}).get("role") != "admin" and payload.status != "Cancelled":
                raise HTTPException(403, "Only administrators can confirm a request")
            b["status"] = payload.status
            store.save()
            return {"updated": True}
    return {"updated": False}


# ---------- Profile ----------

@app.get("/api/profile")
def get_profile(userId: Optional[str] = Query(None)):
    userId = require_identity(userId)["id"]
    user = next((u for u in store.data.get("users", []) if u["id"] == userId), None)
    return user


@app.patch("/api/profile")
def update_profile(payload: ProfileUpdate, userId: Optional[str] = Query(None)):
    userId = require_identity(userId)["id"]
    users = store.data.setdefault("users", [])
    update_dict = {k: v for k, v in payload.model_dump().items() if v is not None}
    for idx, u in enumerate(users):
        if u["id"] == userId:
            users[idx] = {**u, **update_dict, "updatedAt": now_iso()}
            store.save()
            return users[idx]
    new_user = {
        "id": userId,
        "email": update_dict.get("email", "user@coworkiq.com"),
        "name": update_dict.get("name", "Workspace User"),
        "photoUrl": update_dict.get("photoUrl"),
        "preferredBudget": update_dict.get("preferredBudget", 600),
        "preferredAmenities": update_dict.get("preferredAmenities", []),
        "createdAt": now_iso(),
        "updatedAt": now_iso(),
    }
    users.append(new_user)
    store.save()
    return new_user


# ---------- AI Explanation & Chat ----------

@app.get("/api/workspaces/{workspace_id}/explanation")
async def get_recommendation_explanation(workspace_id: str, preferredBudget: Optional[float] = None):
    ws = next((w for w in store.data.get("workspaces", []) if w["id"] == workspace_id), None)
    if not ws:
        return {"explanation": "Workspace not found."}
    score_res = compute_recommendation_score(ws, None, preferredBudget)
    reasons = ", ".join(score_res["reasons"])
    return {
        "explanation": f"{ws['name']} scores {score_res['score']}/100 for your criteria: {reasons}."
    }


@app.post("/api/chat")
async def chat(payload: ChatRequest):
    workspaces = store.data.get("workspaces", [])
    msg_lower = payload.message.lower()

    # Fast local matching for recommended workspaces
    matched = []
    for w in workspaces:
        text = f"{w.get('name', '')} {w.get('address', '')} {w.get('description', '')}".lower()
        if any(word in text for word in msg_lower.split() if len(word) > 3):
            matched.append(w)
    if not matched:
        matched = sorted(workspaces, key=lambda x: x.get("rating", 0), reverse=True)[:3]
    else:
        matched = matched[:3]

    api_key = os.getenv("GROQ_API_KEY")
    if api_key:
        try:
            ws_context = "\n".join(
                f"- {w['name']} ({w['address']}): hourly rate {w.get('pricePerHour') or 'on request'}"
                for w in workspaces[:12]
            )
            prompt = (
                f"You are CoworkingIQ Assistant. Answer concisely based on these workspaces:\n{ws_context}\n\n"
                f"User question: {payload.message}"
            )
            url = "https://api.groq.com/openai/v1/chat/completions"
            async with httpx.AsyncClient(timeout=12.0) as client:
                resp = await client.post(
                    url,
                    headers={"Authorization": f"Bearer {api_key}"},
                    json={"model": os.getenv("GROQ_MODEL", "openai/gpt-oss-20b"), "messages": [{"role": "system", "content": "Recommend only supplied offices. Unknown prices and availability are unknown. Never claim a confirmed booking."}, {"role": "user", "content": prompt}], "max_completion_tokens": 1200},
                )
                if resp.status_code == 200:
                    data = resp.json()
                    text = data.get("choices", [{}])[0].get("message", {}).get("content", "")
                    if text:
                        return {"text": text, "reply": text, "recommendedWorkspaces": matched}
        except Exception:
            pass

    names = ", ".join(f"{w['name']} (hourly rate: {w.get('pricePerHour') or 'on request'})" for w in matched)
    return {
        "text": f"Explore these listed offices: {names}. Confirm rates and availability with the operator.",
        "reply": f"Explore these listed offices: {names}. Confirm rates and availability with the operator.",
        "recommendedWorkspaces": matched,
    }
