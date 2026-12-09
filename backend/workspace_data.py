"""City aliases and honest filtering shared by live and stored workspace results."""
import json
import re
from pathlib import Path

CITY_ALIASES = json.loads((Path(__file__).resolve().parent.parent / "lib" / "cities.json").read_text(encoding="utf-8"))

def words(value):
    return re.sub(r"[^a-z0-9]+", " ", value.strip().lower()).strip()

def normalize_city(value):
    return next((city for city, aliases in CITY_ALIASES.items() if words(value) in [words(alias) for alias in [city, *aliases]]), value.strip())

def matches_city(address, city):
    if not city or city == "All Cities":
        return True
    canonical = normalize_city(city)
    return any(f" {words(alias)} " in f" {words(address)} " for alias in CITY_ALIASES.get(canonical, [canonical]))

def filter_workspaces(items, **filters):
    def matches(workspace):
        unknown = workspace.get("unverifiedFields", [])
        if not matches_city(workspace.get("address", ""), filters.get("city")):
            return False
        if filters.get("locality") and filters["locality"].strip().lower() not in workspace.get("address", "").lower():
            return False
        if filters.get("spaceType") and (not workspace.get("meetingRooms") if filters["spaceType"] == "Meeting room" else workspace.get("spaceType") != filters["spaceType"]):
            return False
        if filters.get("hourlyOnly") and not workspace.get("pricePerHour"):
            return False
        query = (filters.get("search") or "").strip().lower()
        if query and not any(query in workspace.get(field, "").lower() for field in ("name", "address", "description")):
            return False
        for field in ("parking", "cafeteria", "meetingRooms", "chargingPorts"):
            if filters.get(field) and (field in unknown or not workspace.get(field)):
                return False
        for param, field, compare in (("wifiSpeed", "wifiSpeed", lambda a,b: a >= b), ("teamSize", "availableSeats", lambda a,b: a >= b)):
            if filters.get(param) and field not in unknown and not compare(workspace.get(field, 0), filters[param]):
                return False
            if filters.get(param) and field in unknown and param != "teamSize":
                return False
        # Unknown prices remain discoverable and are explicitly labeled in the UI.
        if filters.get("budget") and "pricePerHour" not in unknown and workspace.get("pricePerHour") is not None and workspace["pricePerHour"] > filters["budget"]:
            return False
        if filters.get("metroNearby") and ("metroDistance" in unknown or workspace.get("metroDistance", 99) > 1):
            return False
        if filters.get("silentWorkspace") and workspace.get("noiseLevel") != "Low":
            return False
        if filters.get("noiseLevel") not in (None, "Any") and workspace.get("noiseLevel") != filters["noiseLevel"]:
            return False
        if filters.get("twentyFourSeven") and not any(item.get("amenity", {}).get("name") == "24/7 Access" for item in workspace.get("workspaceAmenities", [])):
            return False
        return True
    return [workspace for workspace in items if matches(workspace)]
