/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const ts = require("typescript")
require.extensions[".ts"] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"), { compilerOptions: { target: ts.ScriptTarget.ES2017, module: ts.ModuleKind.CommonJS, esModuleInterop: true } }).outputText, filename)
const { workspaceCatalog, mergeWorkspaceCatalog, enrichDirectoryWorkspace } = require("../lib/workspace-catalog.ts")
const { filterWorkspaces, hasWorkspaceValue } = require("../lib/workspace-data.ts")
const { AsyncCache } = require("../lib/async-cache.ts")
const { NextRequest } = require("next/server")
// Keep regression tests independent of configured live credentials.
require("../lib/places.ts").liveWorkspaces = async () => ({ workspaces: [] })
let authenticated = true, calls = 0, unavailable = false
const authModule = require.resolve("../lib/supabase-server.ts")
require.cache[authModule] = { id: authModule, filename: authModule, loaded: true, exports: { getAuthenticatedUserId: async () => { if (!authenticated) throw new Error("Sign in"); return "member" } } }
const dbModule = require.resolve("../lib/dbService.ts")
require.cache[dbModule] = { id: dbModule, filename: dbModule, loaded: true, exports: { dbService: { getWorkspaces: async () => { calls++; if (unavailable) throw new Error("DB offline"); return { workspaces: [] } } } } }
const { GET } = require("../app/api/workspaces/route.ts")
const { invalidateDiscovery } = require("../lib/discovery.ts")

test("catalog adds sourced offices in both cities without inventing rates, availability or map coordinates", () => {
  assert.equal(workspaceCatalog.length, 48)
  assert.equal(filterWorkspaces(workspaceCatalog, { city: "Hyderabad" }).length, 44)
  for (const city of ["Vizag", "Visakhapatnam", "Vishakhapatnam"]) {
    const spaces = filterWorkspaces(workspaceCatalog, { city, teamSize: 10, budget: 300 })
    assert.equal(spaces.length, 4)
    assert.ok(spaces.every(w => w.address.includes("Visakhapatnam")))
  }
  for (const space of workspaceCatalog) {
    assert.ok(new URL(space.sourceUrl).protocol === "https:")
    assert.equal(hasWorkspaceValue(space, "pricePerHour"), false)
    assert.equal(hasWorkspaceValue(space, "availableSeats"), false)
    assert.equal(hasWorkspaceValue(space, "latitude"), false)
  }
  assert.equal(filterWorkspaces(workspaceCatalog, { hourlyOnly: true }).length, 0)
  assert.equal(filterWorkspaces(workspaceCatalog, { city: "Visakhapatnam", operator: "CoKarma" }).length, 0)
  assert.ok(filterWorkspaces(workspaceCatalog, { city: "Visakhapatnam", spaceType: "Private office" }).length > 0)
  const known = enrichDirectoryWorkspace({ ...workspaceCatalog[0], pricePerHour: 500, availableSeats: 3, hourlyRateUnit: "seat" })
  assert.equal(hasWorkspaceValue(known, "pricePerHour"), true)
  assert.equal(filterWorkspaces([known], { budget: 300 }).length, 0)
  assert.equal(filterWorkspaces([known], { teamSize: 10 }).length, 0)
  assert.equal(mergeWorkspaceCatalog([known]).filter(w => w.id === known.id).length, 1)
})

test("listing requests are authenticated even with a warm shared cache and city aliases share database reads", async () => {
  invalidateDiscovery(); calls = 0; authenticated = true
  const [a, b] = await Promise.all([GET(new NextRequest("http://localhost/api/workspaces?city=Vizag")), GET(new NextRequest("http://localhost/api/workspaces?city=Visakhapatnam"))])
  assert.equal(calls, 1)
  assert.equal((await a.json()).workspaces.length, 4)
  assert.equal((await b.json()).workspaces.length, 4)
  authenticated = false
  assert.equal((await GET(new NextRequest("http://localhost/api/workspaces?city=Vizag"))).status, 401)
  authenticated = true
  assert.equal((await GET(new NextRequest("http://localhost/api/workspaces?city=unknown"))).status, 400)
  for (const coordinates of ["latitude=17", "latitude=NaN&longitude=78", "latitude=91&longitude=78"]) assert.equal((await GET(new NextRequest(`http://localhost/api/workspaces?city=Hyderabad&${coordinates}`))).status, 400)
  invalidateDiscovery(); unavailable = true
  try {
    const response = await GET(new NextRequest("http://localhost/api/workspaces?city=Vizag"))
    const result = await response.json()
    assert.equal(response.status, 200)
    assert.equal(result.workspaces.length, 4)
    assert.match(result.warning, /Live listing updates are unavailable/)
  } finally { unavailable = false; invalidateDiscovery() }
})

test("failed cache reads retry, simultaneous reads coalesce and invalidation exposes updates", async () => {
  const cache = new AsyncCache(60000, 2)
  let reads = 0
  const read = async () => ++reads
  assert.deepEqual(await Promise.all([cache.get("a", read), cache.get("a", read)]), [1, 1])
  cache.clear()
  assert.equal(await cache.get("a", read), 2)
  await assert.rejects(cache.get("bad", async () => { throw new Error("offline") }))
  assert.equal(await cache.get("bad", read), 3)
  await cache.get("c", read)
  assert.equal(await cache.get("a", read), 5)
})
