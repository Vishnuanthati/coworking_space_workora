/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const ts = require("typescript")
require.extensions[".ts"] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"), { compilerOptions: { target: ts.ScriptTarget.ES2017, module: ts.ModuleKind.CommonJS, esModuleInterop: true } }).outputText, filename)
const { getChatbotResponse, summarizeReviews } = require("../lib/ai.ts")
const { groqCompletion } = require("../lib/groq.ts")
const { workspaceCatalog } = require("../lib/workspace-catalog.ts")

test("Groq uses server authorization, bounded history and JSON responses; recommendations stay in the requested city", async () => {
  const previous = process.env.GROQ_API_KEY, model = process.env.GROQ_MODEL, fetch = global.fetch
  const office = workspaceCatalog.find(w => w.id === "directory-isprout-lansum")
  process.env.GROQ_API_KEY = "test-only-key"
  delete process.env.GROQ_MODEL
  global.fetch = async (url, options) => {
    assert.equal(url, "https://api.groq.com/openai/v1/chat/completions")
    assert.equal(options.headers.Authorization, "Bearer test-only-key")
    const body = JSON.parse(options.body)
    assert.equal(body.model, "openai/gpt-oss-20b")
    assert.equal(body.response_format.type, "json_object")
    assert.equal(body.messages.at(-1).content, "Show offices in Vizag")
    assert.ok(body.messages.length <= 12)
    assert.ok(!body.messages[0].content.includes("Hyderabad"))
    return { ok: true, json: async () => ({ choices: [{ message: { content: JSON.stringify({ text: "Explore Lansum Square.", recommendedWorkspaceIds: [office.id, office.id, "directory-isprout-orbit", "made-up-id"] }) } }] }) }
  }
  try {
    const history = Array.from({ length: 30 }, () => ({ role: "user", parts: ["hello"] }))
    const result = await getChatbotResponse("Show offices in Vizag", history, workspaceCatalog)
    assert.deepEqual(result.recommendedWorkspaces.map(w => w.id), [office.id])
  } finally {
    global.fetch = fetch
    if (previous === undefined) delete process.env.GROQ_API_KEY; else process.env.GROQ_API_KEY = previous
    if (model === undefined) delete process.env.GROQ_MODEL; else process.env.GROQ_MODEL = model
  }
})

test("provider errors and malformed output use grounded fallbacks without inventing prices or review claims", async () => {
  const previous = process.env.GROQ_API_KEY, fetch = global.fetch, warn = console.warn
  process.env.GROQ_API_KEY = "test-only-key"
  console.warn = () => {}
  try {
    global.fetch = async () => ({ ok: false, status: 429 })
    assert.equal(await groqCompletion([{ role: "user", content: "hello" }]), null)
    global.fetch = async () => ({ ok: true, json: async () => ({ choices: [{ message: { content: "invalid JSON" } }] }) })
    const response = await getChatbotResponse("Vizag under 300 per hour", [], workspaceCatalog)
    assert.equal(response.recommendedWorkspaces.length, 3)
    assert.match(response.text, /venue confirmation/)
    assert.ok(response.recommendedWorkspaces.every(w => w.address.includes("Visakhapatnam")))
    const summary = await summarizeReviews([{ rating: 4, comment: "Helpful staff", pros: ["Helpful staff"], cons: [] }])
    assert.deepEqual(summary.pros, ["Helpful staff"])
    assert.deepEqual(summary.cons, [])
    assert.ok(!summary.summary.includes("parking"))
    delete process.env.GROQ_API_KEY
    global.fetch = async () => { throw new Error("Should not call provider without a key") }
    assert.equal(await groqCompletion([]), null)
  } finally {
    global.fetch = fetch; console.warn = warn
    if (previous === undefined) delete process.env.GROQ_API_KEY; else process.env.GROQ_API_KEY = previous
  }
})
