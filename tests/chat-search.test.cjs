/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const ts = require("typescript")
require.extensions[".ts"] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"), { compilerOptions: { target: ts.ScriptTarget.ES2017, module: ts.ModuleKind.CommonJS, esModuleInterop: true } }).outputText, filename)
const { resolveChatSearch, retrieveChatWorkspaces, matchesChatArea } = require("../lib/chat-search.ts")
const { workspaceCatalog } = require("../lib/workspace-catalog.ts")
const { getChatbotResponse } = require("../lib/ai.ts")
const user = text => ({ role: "user", parts: [text] })

test("the screenshot budget query returns local offices and clarifies billing without inventing prices", async () => {
  for (const area of ["Hitech City", "Hi-Tech City", "HITEC City"]) {
    const message = `Need a space under \u20b9500 near ${area}`
    const search = resolveChatSearch(message)
    assert.equal(search.city, "Hyderabad")
    assert.equal(search.locality, "HITEC City")
    assert.equal(search.budget, 500)
    assert.equal(search.budgetUnit, undefined)
    const result = await getChatbotResponse(message, [], workspaceCatalog)
    assert.equal(result.recommendedWorkspaces.length, 3)
    assert.ok(result.recommendedWorkspaces.every(w => matchesChatArea(w, "HITEC City")))
    assert.match(result.text, /hourly, daily or monthly budget/)
    assert.match(result.text, /can't confirm.*within your budget/)
    assert.doesNotMatch(result.text, /couldn't find|no matching/)
  }
})

test("follow-ups preserve constraints, city changes clear the old neighborhood, and resets remove filters", () => {
  const history = [user("Hitech City under 500"), user("per day")]
  assert.deepEqual(resolveChatSearch("for 10 people", history), { city: "Hyderabad", locality: "HITEC City", budget: 500, budgetUnit: "day", teamSize: 10 })
  const changed = resolveChatSearch("Vizag", history)
  assert.equal(changed.city, "Visakhapatnam")
  assert.equal(changed.locality, undefined)
  assert.equal(changed.budget, 500)
  assert.deepEqual(resolveChatSearch("reset", history), { city: "Hyderabad" })
  assert.equal(resolveChatSearch("quiet offices", [], "Vizag").city, "Visakhapatnam")
})

test("budget retrieval uses the requested rate period and preserves unknown rates", () => {
  const base = workspaceCatalog.find(w => matchesChatArea(w, "HITEC City"))
  const office = (id, hour, day) => ({ ...base, id, pricePerHour: hour, pricePerDay: day, unverifiedFields: [] })
  const spaces = [office("expensive", 800, 400), office("unknown", null, 900), office("affordable", 300, 700)]
  const hourly = retrieveChatWorkspaces({ city: "Hyderabad", budget: 500, budgetUnit: "hour" }, spaces)
  assert.deepEqual(hourly.pool.map(w => w.id), ["affordable", "unknown"])
  assert.equal(hourly.needsPriceConfirmation, true)
  const daily = retrieveChatWorkspaces({ city: "Hyderabad", budget: 500, budgetUnit: "day" }, spaces)
  assert.deepEqual(daily.pool.map(w => w.id), ["expensive"])
  assert.equal(daily.needsPriceConfirmation, false)
})

test("invalid model recommendations cannot suppress real local matches", async () => {
  const previous = process.env.GROQ_API_KEY, fetch = global.fetch
  process.env.GROQ_API_KEY = "test-only-key"
  try {
    for (const output of [
      { text: "No offices were found", recommendedWorkspaceIds: [] },
      { text: "Explore Hyderabad", recommendedWorkspaceIds: ["made-up-id", "directory-isprout-orbit"] },
    ]) {
      global.fetch = async () => ({ ok: true, json: async () => ({ choices: [{ message: { content: JSON.stringify(output) } }] }) })
      const result = await getChatbotResponse("Show offices in Vizag", [], workspaceCatalog)
      assert.equal(result.recommendedWorkspaces.length, 3)
      assert.ok(result.recommendedWorkspaces.every(w => w.address.includes("Visakhapatnam")))
      assert.doesNotMatch(result.text, /No offices were found/)
    }
  } finally {
    global.fetch = fetch
    if (previous === undefined) delete process.env.GROQ_API_KEY; else process.env.GROQ_API_KEY = previous
  }
})
