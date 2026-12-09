/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const ts = require("typescript")
require.extensions[".ts"] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"), { compilerOptions: { target: ts.ScriptTarget.ES2017, module: ts.ModuleKind.CommonJS, esModuleInterop: true } }).outputText, filename)
const { workspaceCatalog } = require("../lib/workspace-catalog.ts")
const { filterWorkspaces, hasWorkspaceValue } = require("../lib/workspace-data.ts")
const { rankByDistance, nearestSupportedCity, workspaceCoordinates, validCoordinates } = require("../lib/geo.ts")
const { liveWorkspaces, workspaceFromPlace, mergeLiveWorkspaces, liveWorkspaceById, enrichLiveWorkspace } = require("../lib/places.ts")

test("a user in Uppal sees DSL offices before western Hyderabad without applying a filter", () => {
  const point = { latitude: 17.4025091, longitude: 78.5612562 }
  const ranked = rankByDistance(filterWorkspaces(workspaceCatalog, { city: "Hyderabad" }), point)
  assert.equal(nearestSupportedCity(point), "Hyderabad")
  assert.ok(ranked[0].name.includes("DSL Abacus"))
  assert.ok(ranked[1].name.includes("DSL Abacus"))
  assert.equal(ranked[0].distanceApproximate, true)
  assert.equal(workspaceCoordinates(ranked[0]), null)
  assert.ok(ranked.find(w => w.locality === "Kondapur").distanceKm > 10)
  assert.equal(rankByDistance(ranked, null)[0].distanceKm, undefined)
  assert.equal(nearestSupportedCity({ latitude: 17.72, longitude: 83.3 }), "Visakhapatnam")
  assert.equal(nearestSupportedCity({ latitude: 0, longitude: 0 }), null)
  assert.equal(validCoordinates({ latitude: 91, longitude: 0 }), false)
  assert.equal(validCoordinates({ latitude: NaN, longitude: 78 }), false)
})

test("live discovery paginates and includes nearby venues while keeping other cities and API keys out of results", async () => {
  const previousKey = process.env.GOOGLE_MAPS_API_KEY, previousBrowser = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY, fetch = global.fetch
  process.env.GOOGLE_MAPS_API_KEY = "test-places-key"
  delete process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY
  const calls = []
  const place = (id, city = "Hyderabad") => ({ id, displayName: { text: `Office ${id}` }, formattedAddress: `Uppal, ${city}`, location: { latitude: 17.403, longitude: 78.562 }, photos: [{ name: `places/${id}/photos/a` }] })
  global.fetch = async (url, options) => {
    assert.equal(url, "https://places.googleapis.com/v1/places:searchText")
    assert.equal(options.headers["X-Goog-Api-Key"], "test-places-key")
    const body = JSON.parse(options.body); calls.push(body)
    assert.ok(options.headers["X-Goog-FieldMask"].includes("nextPageToken"))
    if (body.rankPreference === "DISTANCE") {
      assert.equal(body.textQuery, "coworking space")
      assert.equal(body.locationBias.circle.radius, 12000)
      return { ok: true, json: async () => ({ places: [place("nearby"), place("another-city", "Mumbai")] }) }
    }
    const page = body.pageToken || "first"
    return { ok: true, json: async () => ({ places: [place(page)], ...(page === "first" ? { nextPageToken: "second" } : page === "second" ? { nextPageToken: "third" } : {}) }) }
  }
  try {
    const filters = { city: "Hyderabad", latitude: 17.40321, longitude: 78.56234 }
    const result = await liveWorkspaces(filters)
    assert.equal(calls.length, 4)
    assert.equal(result.workspaces.length, 4)
    assert.ok(result.workspaces.some(w => w.id === "gp-nearby"))
    assert.ok(!JSON.stringify(result).includes("test-places-key"))
    assert.ok(result.workspaces.every(w => !hasWorkspaceValue(w, "availableSeats")))
    assert.ok(result.workspaces.every(w => w.images[0].startsWith("/api/workspace-photo?placeId=")))
    await liveWorkspaces(filters)
    assert.equal(calls.length, 4)
    assert.equal((await liveWorkspaceById("gp-nearby")).id, "gp-nearby")
    assert.equal(calls.length, 4)
    await liveWorkspaces({ ...filters, latitude: 17.48, longitude: 78.38 })
    assert.equal(calls.length, 5, "a new device-location bucket reuses the city-wide pages")
    await liveWorkspaces({ city: "Hyderabad" })
    assert.equal(calls.length, 5, "city-only browsing also reuses the same city-wide pages")
    global.fetch = async () => ({ ok: false, status: 403 })
    const denied = await liveWorkspaces({ city: "Visakhapatnam", locality: "Denied-provider-fixture" })
    assert.equal(denied.workspaces.length, 0)
    assert.match(denied.warning, /Live nearby lookup is unavailable/)
  } finally {
    global.fetch = fetch
    if (previousKey === undefined) delete process.env.GOOGLE_MAPS_API_KEY; else process.env.GOOGLE_MAPS_API_KEY = previousKey
    if (previousBrowser === undefined) delete process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY; else process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY = previousBrowser
  }
})

test("provider enrichment preserves operator rates and keeps numbered office centres distinct", () => {
  const first = workspaceCatalog.find(w => w.id === "directory-awfis-dsl-abacus")
  const second = workspaceCatalog.find(w => w.id === "directory-awfis-dsl-abacus-2")
  const live = workspaceFromPlace({ id: "fixture-dsl-2", displayName: { text: "Awfis DSL Abacus IT Park 2" }, formattedAddress: "Uppal, Hyderabad", location: { latitude: 17.4, longitude: 78.56 } })
  const merged = mergeLiveWorkspaces([first, { ...second, pricePerHour: 250, hourlyRateUnit: "seat" }], [live])
  assert.equal(merged.length, 2)
  assert.equal(merged[0].placeId, undefined)
  assert.equal(merged[1].placeId, "fixture-dsl-2")
  assert.equal(merged[1].pricePerHour, 250)
  assert.ok(workspaceCoordinates(merged[1]))
  const saved = enrichLiveWorkspace({ ...live, pricePerHour: 300, availableSeats: 5 })
  assert.equal(hasWorkspaceValue(saved, "pricePerHour"), true)
  assert.equal(hasWorkspaceValue(saved, "availableSeats"), true)
  assert.equal(hasWorkspaceValue(saved, "wifiSpeed"), false)
})
