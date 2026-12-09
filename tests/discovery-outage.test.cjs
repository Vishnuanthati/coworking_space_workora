/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")
const ts = require("typescript")
require.extensions[".ts"] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"), { compilerOptions: { target: ts.ScriptTarget.ES2017, module: ts.ModuleKind.CommonJS, esModuleInterop: true } }).outputText, filename)

const authModule = require.resolve("../lib/supabase-server.ts")
let authenticated = true
require.cache[authModule] = { id: authModule, filename: authModule, loaded: true, exports: {
  getAuthenticatedUserId: async () => { if (!authenticated) throw new Error("Sign in to continue."); return "member" },
  getAuthenticatedAccessToken: async () => { if (!authenticated) throw new Error("Sign in to continue."); return "test-token" },
} }
const { dbService, prisma } = require("../lib/dbService.ts")
const { fastApiFetch } = require("../lib/fastApiClient.ts")
const { searchWorkspaces } = require("../actions/workspaces.ts")
// Keep regression tests independent of configured live credentials.
require("../lib/places.ts").liveWorkspaces = async () => ({ workspaces: [] })

test("signed-in development discovery survives a database outage without losing city filters or bypassing authentication", async () => {
  const previous = { mode: process.env.NODE_ENV, database: process.env.DATABASE_URL, api: process.env.FASTAPI_URL }
  const readFile = fs.readFileSync, exists = fs.existsSync, findMany = prisma.workspace.findMany, logError = console.error
  const dbPath = path.resolve(__dirname, "../lib/mock_db.json")
  const fixture = city => ({ id: city, name: `${city} workspace`, address: city, description: "Stored listing", pricePerHour: 100, availableSeats: 5, wifiSpeed: 100, metroDistance: 1, noiseLevel: "Low", washroomRating: 4, trafficScore: 20, images: [] })
  process.env.NODE_ENV = "development"
  process.env.DATABASE_URL = "postgresql://fixture:fixture@unreachable.invalid/coworking"
  delete process.env.FASTAPI_URL
  prisma.workspace.findMany = async () => { throw new Error("Database unreachable") }
  console.error = () => {}
  fs.existsSync = filename => path.resolve(String(filename)) === dbPath || exists(filename)
  fs.readFileSync = (filename, ...args) => path.resolve(String(filename)) === dbPath ? JSON.stringify({ workspaces: [fixture("Hyderabad"), fixture("Vizag")], reviews: [], users: [], favorites: [], bookings: [], locations: [] }) : readFile(filename, ...args)
  try {
    const result = await searchWorkspaces({ city: "Hyderabad", budget: 300, teamSize: 1 })
    assert.ok(result.workspaces.some(w => w.id === "Hyderabad"))
    assert.ok(result.workspaces.every(w => w.address.includes("Hyderabad")))
    assert.match(result.warning, /locally stored listings/)
    assert.equal(result.recommendations.length, 1)
    const vizag = await searchWorkspaces({ city: "Visakhapatnam" })
    assert.ok(vizag.workspaces.some(w => w.id === "Vizag"))
    assert.ok(vizag.workspaces.every(w => /Vizag|Visakhapatnam/.test(w.address)))
    authenticated = false
    await assert.rejects(searchWorkspaces({ city: "Hyderabad" }), /Sign in/)
    authenticated = true
    process.env.NODE_ENV = "production"
    await assert.rejects(dbService.getWorkspaces({ city: "Hyderabad" }), /Workspace database unavailable/)
  } finally {
    authenticated = true
    fs.readFileSync = readFile; fs.existsSync = exists; prisma.workspace.findMany = findMany; console.error = logError
    for (const [key, value] of Object.entries({ NODE_ENV: previous.mode, DATABASE_URL: previous.database, FASTAPI_URL: previous.api })) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value
    }
  }
})

test("optional backend makes no request when disabled and preserves authorization errors when enabled", async () => {
  const previousUrl = process.env.FASTAPI_URL, fetch = global.fetch
  let calls = 0
  global.fetch = async (url, options) => {
    calls++
    assert.equal(url, "http://localhost:8000/api/workspaces")
    assert.equal(options.headers.Authorization, "Bearer test-token")
    assert.ok(options.signal)
    return { ok: false, status: 401 }
  }
  try {
    delete process.env.FASTAPI_URL
    assert.equal(await fastApiFetch("/api/workspaces"), null)
    assert.equal(calls, 0)
    process.env.FASTAPI_URL = "http://localhost:8000/"
    await assert.rejects(fastApiFetch("/api/workspaces"), /Check your session/)
    assert.equal(calls, 1)
  } finally {
    global.fetch = fetch
    if (previousUrl === undefined) delete process.env.FASTAPI_URL; else process.env.FASTAPI_URL = previousUrl
  }
})
