import sys
import unittest
from pathlib import Path
from unittest.mock import AsyncMock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import main


def resolve(coroutine):
    """Exercise a handler with an immediately resolved provider mock, without sockets."""
    try:
        coroutine.send(None)
    except StopIteration as result:
        return result.value
    finally:
        coroutine.close()
    raise AssertionError("Unexpected asynchronous I/O in isolated handler test")


class DiscoveryTests(unittest.TestCase):
    def setUp(self):
        # Isolate fixtures from the user's database; these are never saved or served.
        addresses = ("Hyderabad", "Bangalore", "Mumbai", "Gurugram, Haryana", "Vizag")
        fixtures = [{"id": f"fixture-{index}", "name": "Test workspace", "description": "Test fixture", "address": address,
                     "pricePerDay": 500, "wifiSpeed": 150, "availableSeats": 4, "metroDistance": 0.5,
                     "trafficScore": 20, "noiseLevel": "Low", "washroomRating": 4, "cafeteria": False, "parking": False}
                    for index, address in enumerate(addresses)]
        self.data_patch = patch.object(main.store, "data", {"workspaces": fixtures, "reviews": []})
        self.data_patch.start()

    def tearDown(self):
        self.data_patch.stop()

    def test_every_city_and_alias(self):
        with patch.object(main, "fetch_realtime_workspaces", AsyncMock(return_value=[])):
            for city in ("Hyderabad", "Bengaluru", "Bangalore", "Mumbai", "Delhi/NCR", "Delhi NCR", "Vizag", "Visakhapatnam"):
                result = resolve(main.get_workspaces(city=city))
                workspaces = result["workspaces"]
                self.assertTrue(workspaces, city)
                self.assertTrue(all(main.matches_city(item["address"], city) for item in workspaces))

    def test_empty_city_does_not_become_hyderabad(self):
        with patch.object(main, "fetch_realtime_workspaces", AsyncMock(return_value=[])):
            self.assertEqual(resolve(main.get_workspaces(city="Unknown city"))["workspaces"], [])

    def test_provider_failure_is_distinct_from_empty(self):
        with patch.object(main, "fetch_realtime_workspaces", AsyncMock(side_effect=main.HTTPException(503))):
            with self.assertRaises(main.HTTPException) as error:
                resolve(main.get_workspaces(city="Unknown city"))
            self.assertEqual(error.exception.status_code, 503)
            result = resolve(main.get_workspaces(city="Hyderabad"))
            self.assertTrue(result["warning"])

    def test_filters_and_city_requests_stay_separate(self):
        with patch.object(main, "fetch_realtime_workspaces", AsyncMock(return_value=[])):
            for city in ("Mumbai", "Hyderabad", "Delhi/NCR", "Mumbai"):
                result = resolve(main.get_workspaces(city=city, budget=800, teamSize=2))
                for workspace in result["workspaces"]:
                    self.assertTrue(main.matches_city(workspace["address"], city))
                    self.assertLessEqual(workspace["pricePerDay"], 800)
                    self.assertGreaterEqual(workspace["availableSeats"], 2)

    def test_live_results_do_not_discard_stored_city_listings(self):
        live = {"id": "fixture-live", "name": "Live test fixture", "address": "Hyderabad", "unverifiedFields": ["pricePerDay"]}
        with patch.object(main, "fetch_realtime_workspaces", AsyncMock(return_value=[live])):
            result = resolve(main.get_workspaces(city="Hyderabad"))
            self.assertEqual(len(result["workspaces"]), 2)
            self.assertEqual(len(result["recommendations"]), 1)


if __name__ == "__main__":
    unittest.main()
