import math
from typing import Dict, Any, List, Optional


def calculate_distance(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    R = 6371.0
    d_lat = math.radians(lat2 - lat1)
    d_lon = math.radians(lon2 - lon1)
    a = (
        math.sin(d_lat / 2) ** 2
        + math.cos(math.radians(lat1))
        * math.cos(math.radians(lat2))
        * math.sin(d_lon / 2) ** 2
    )
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    return R * c


def compute_recommendation_score(
    workspace: Dict[str, Any],
    search_coords: Optional[Dict[str, float]] = None,
    preferred_budget: Optional[float] = None,
) -> Dict[str, Any]:
    reasons: List[str] = []

    # 1. WiFi Quality (30%)
    wifi_speed = float(workspace.get("wifiSpeed", 0))
    wifi_raw = min(100.0, (wifi_speed / 150.0) * 100.0)
    wifi_contrib = wifi_raw * 0.30
    if wifi_speed >= 100:
        reasons.append(f"Excellent WiFi speed of {int(wifi_speed)} Mbps")
    elif wifi_speed >= 50:
        reasons.append(f"Good WiFi speed of {int(wifi_speed)} Mbps")
    else:
        reasons.append(f"Standard WiFi speed of {int(wifi_speed)} Mbps")

    # 2. Budget Match (20%)
    target_budget = float(preferred_budget) if preferred_budget else 600.0
    price_per_hour = float((workspace.get("pricePerHour") or float("inf")))
    if not workspace.get("pricePerHour"):
        budget_raw = 0.0
        reasons.append("Hourly pricing has not been provided")
    elif price_per_hour <= target_budget:
        budget_raw = 100.0
        reasons.append(f"Fully within your budget (₹{int(price_per_hour)}/hr vs ₹{int(target_budget)}/hr preferred)")
    else:
        diff = price_per_hour - target_budget
        budget_raw = max(0.0, 100.0 - (diff / target_budget) * 100.0)
        if budget_raw >= 70:
            reasons.append(f"Slightly above budget (₹{int(price_per_hour)}/hr)")
        else:
            reasons.append(f"Premium pricing (₹{int(price_per_hour)}/hr)")
    budget_contrib = budget_raw * 0.20

    # 3. Distance (15%)
    distance_raw = 100.0
    if search_coords:
        dist_km = calculate_distance(
            search_coords["latitude"],
            search_coords["longitude"],
            float(workspace.get("latitude", 0)),
            float(workspace.get("longitude", 0)),
        )
        if dist_km <= 1:
            distance_raw = 100.0
        elif dist_km >= 10:
            distance_raw = 0.0
        else:
            distance_raw = 100.0 - ((dist_km - 1.0) / 9.0) * 100.0
        if dist_km <= 1.5:
            reasons.append(f"Very close to your location ({dist_km:.1f} km)")
        elif dist_km <= 5:
            reasons.append(f"Convenient distance ({dist_km:.1f} km)")
    distance_contrib = distance_raw * 0.15

    # 4. Traffic & Metro (10%)
    traffic_score = float(workspace.get("trafficScore", 70))
    metro_dist = float(workspace.get("metroDistance", 2.0))
    metro_bonus = max(0.0, 100.0 - metro_dist * 20.0)
    traffic_raw = (traffic_score * 0.6) + (metro_bonus * 0.4)
    traffic_contrib = traffic_raw * 0.10
    if metro_dist <= 1.0:
        reasons.append(f"Walking distance to metro ({metro_dist:.1f} km)")

    # 5. Noise Level (10%)
    noise_level = workspace.get("noiseLevel", "Medium")
    noise_raw = 100.0 if noise_level == "Low" else (65.0 if noise_level == "Medium" else 30.0)
    noise_contrib = noise_raw * 0.10
    if noise_level == "Low":
        reasons.append("Quiet, distraction-free environment")

    # 6. Washroom & Hygiene (5%)
    washroom_rating = float(workspace.get("washroomRating", 4.0))
    washroom_raw = min(100.0, (washroom_rating / 5.0) * 100.0)
    washroom_contrib = washroom_raw * 0.05

    # 7. Cafeteria (5%)
    cafeteria_raw = 100.0 if workspace.get("cafeteria") else 30.0
    cafeteria_contrib = cafeteria_raw * 0.05

    # 8. Parking (5%)
    parking_raw = 100.0 if workspace.get("parking") else 30.0
    parking_contrib = parking_raw * 0.05

    total_score = round(
        wifi_contrib
        + budget_contrib
        + distance_contrib
        + traffic_contrib
        + noise_contrib
        + washroom_contrib
        + cafeteria_contrib
        + parking_contrib
    )

    return {
        "workspace": workspace,
        "score": min(100, max(0, total_score)),
        "reasons": reasons[:4],
        "scoreBreakdown": {
            "wifi": round(wifi_contrib, 1),
            "budget": round(budget_contrib, 1),
            "distance": round(distance_contrib, 1),
            "traffic": round(traffic_contrib, 1),
            "noise": round(noise_contrib, 1),
            "washroom": round(washroom_contrib, 1),
            "cafeteria": round(cafeteria_contrib, 1),
            "parking": round(parking_contrib, 1),
        },
    }
