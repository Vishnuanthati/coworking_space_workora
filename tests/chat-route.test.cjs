/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const ts = require("typescript")
require.extensions[".ts"] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"), { compilerOptions: { target: ts.ScriptTarget.ES2017, module: ts.ModuleKind.CommonJS, esModuleInterop: true } }).outputText, filename)
const { NextRequest } = require("next/server")
const { workspaceCatalog } = require("../lib/workspace-catalog.ts")
let authenticated = true
const lookups = []
const auth = require.resolve("../lib/supabase-server.ts")
require.cache[auth] = { id: auth, filename: auth, loaded: true, exports: { getAuthenticatedUserId: async () => { if (!authenticated) throw new Error("Sign in"); return "member" } } }
const discovery = require.resolve("../lib/discovery.ts")
require.cache[discovery] = { id: discovery, filename: discovery, loaded: true, exports: { discoverWorkspaces: async (filters, options) => { lookups.push({ filters, options }); return { workspaces: workspaceCatalog } } } }
const { POST } = require("../app/api/chat/route.ts")
const send = body => POST(new NextRequest("http://localhost/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }))

test("chat route requires authentication, validates input and skips live Maps for grounded recommendations", async () => {
  authenticated = false
  assert.equal((await send({ message: "hello" })).status, 401)
  assert.equal(lookups.length, 0)
  authenticated = true
  for (const body of [null, [], { message: "" }, { message: "hello", history: [{}] }, { message: "a".repeat(2001) }]) assert.equal((await send(body)).status, 400)
  assert.equal(lookups.length, 0)
  const response = await send({ message: "Need a space under \u20b9500 near Hitech City", city: "Vizag", history: [] })
  assert.equal(response.status, 200)
  assert.deepEqual(lookups.at(-1), { filters: { city: "Hyderabad" }, options: { includeLive: false } })
  const result = await response.json()
  assert.equal(result.recommendedWorkspaces.length, 3)
  assert.match(result.text, /hourly, daily or monthly/)
  const followup = await send({ message: "per day", history: [{ role: "user", parts: ["Vizag under 500"] }], city: "Hyderabad" })
  const daily = await followup.json()
  assert.equal(daily.pricingUnit, "day")
  assert.ok(daily.recommendedWorkspaces.every(w => w.address.includes("Visakhapatnam")))
})
