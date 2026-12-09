/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const ts = require("typescript")
// Load the production TypeScript helper without adding a test framework.
require.extensions[".ts"] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"), { compilerOptions: { target: ts.ScriptTarget.ES2017, module: ts.ModuleKind.CommonJS, esModuleInterop: true } }).outputText, filename)
const { matchesCity, normalizeCity, normalizeImageSources, workspacePrice } = require("../lib/workspace-data.ts")
// The image-handler tests isolate photo resolution from session verification.
const authModule = require.resolve("../lib/supabase-server.ts")
const photoAuth = { getAuthenticatedUserId: async () => "fixture-user" }
require.cache[authModule] = { id: authModule, filename: authModule, loaded: true, exports: photoAuth }
const records = ["Hitech City, Hyderabad", "Indiranagar, Bangalore", "Bandra, Mumbai", "Sector 44, Gurugram, Haryana", "Rushikonda, Vizag"].map(address => ({address}))

test("all five cities and naming aliases match their stored addresses", () => {
  for (const city of ["Hyderabad", "Bengaluru", "Mumbai", "Delhi/NCR", "Visakhapatnam"]) {
    const matches = records.filter(record => matchesCity(record.address, city))
    assert.ok(matches.length > 0, city)
    if (city !== "Hyderabad") assert.ok(matches.every(record => !matchesCity(record.address, "Hyderabad")))
  }
  assert.equal(normalizeCity(" bangalore "), "Bengaluru")
  assert.equal(normalizeCity("Delhi NCR"), "Delhi/NCR")
  assert.equal(normalizeCity("Vizag"), "Visakhapatnam")
  assert.ok(matchesCity("Sector 44, Gurugram, Haryana", "Delhi/NCR"))
  assert.ok(!matchesCity("Hyderabadi restaurant, Mumbai", "Hyderabad"))
})
test("image mapping handles serialized arrays, relative paths, malformed and duplicate values", () => {
  assert.deepEqual(normalizeImageSources('["/room.jpg", " /room.jpg ", "javascript:alert(1)", "invalid"]'), ["/room.jpg"])
  assert.deepEqual(normalizeImageSources([{url:"https://example.com/a.jpg"}, null]), ["https://example.com/a.jpg"])
  assert.deepEqual(normalizeImageSources("uploads/meeting.jpg"), ["/uploads/meeting.jpg"])
  assert.deepEqual(normalizeImageSources(["//other.example/image", "data:image/png;base64,abc", "https://user:password@example.com/a.jpg"]), [])
  assert.equal(normalizeImageSources("https://places.googleapis.com/v1/places/abc/photos/def/media?key=secret")[0], "/api/workspace-photo?name=places%2Fabc%2Fphotos%2Fdef")
})
test("unknown prices are never presented as free desks", () => {
  assert.equal(workspacePrice({pricePerDay:500}), "Price on request")
  assert.equal(workspacePrice({pricePerHour:100}), "INR 100")
})
test("primary palette meets normal text contrast", () => {
  const luminance = hex => hex.match(/../g).map(c => parseInt(c,16)/255).map(c => c<=.04045 ? c/12.92 : ((c+.055)/1.055)**2.4).reduce((sum,c,i)=>sum+c*[.2126,.7152,.0722][i],0)
  for (const [ink, paper] of [["3659D9","FFFFFF"],["475569","F8FAFC"],["172033","FFFFFF"],["3659D9","EEF2FF"]]) {
    const values=[luminance(ink),luminance(paper)].sort((a,b)=>b-a)
    assert.ok((values[0]+.05)/(values[1]+.05)>=4.5, `${ink} on ${paper}`)
  }
})

test("Places photo route refreshes expired references and keeps keys out of image URLs", async () => {
  const { GET } = require("../app/api/workspace-photo/route.ts")
  const { NextRequest } = require("next/server")
  const originalFetch = global.fetch
  const previousKey = process.env.GOOGLE_MAPS_API_KEY
  process.env.GOOGLE_MAPS_API_KEY = "test-key"
  const calls = []
  global.fetch = async (url, options) => {
    calls.push({url,options})
    return new Response(JSON.stringify(calls.length === 1 ? {photos:[{name:"places/test/photos/current",authorAttributions:[{displayName:"Test Author"}]}]} : {photoUri:"https://lh3.googleusercontent.com/test-photo"}), {status:200})
  }
  try {
    const response = await GET(new NextRequest("http://localhost/api/workspace-photo?name=places/test/photos/expired&metadata=1"))
    assert.equal(response.status,200)
    const data = await response.json()
    assert.equal(data.src,"https://lh3.googleusercontent.com/test-photo")
    assert.equal(data.authors[0].displayName,"Test Author")
    assert.ok(calls[1].url.includes("photos/current/media"))
    assert.ok(calls.every(call => !call.url.includes("test-key")))
  } finally {
    global.fetch = originalFetch
    if (previousKey === undefined) delete process.env.GOOGLE_MAPS_API_KEY
    else process.env.GOOGLE_MAPS_API_KEY = previousKey
  }
})

test("Places photo route rejects invalid sources and reports missing photos", async () => {
  const { GET } = require("../app/api/workspace-photo/route.ts")
  const { NextRequest } = require("next/server")
  assert.equal((await GET(new NextRequest("http://localhost/api/workspace-photo?placeId=../../secret"))).status,400)
  const originalFetch = global.fetch
  const previousKey = process.env.GOOGLE_MAPS_API_KEY
  process.env.GOOGLE_MAPS_API_KEY = "test-key"
  global.fetch = async () => new Response(JSON.stringify({photos:[]}),{status:200})
  try { assert.equal((await GET(new NextRequest("http://localhost/api/workspace-photo?placeId=test&photo=0"))).status,404) }
  finally { global.fetch = originalFetch; if (previousKey === undefined) delete process.env.GOOGLE_MAPS_API_KEY; else process.env.GOOGLE_MAPS_API_KEY = previousKey }
})
