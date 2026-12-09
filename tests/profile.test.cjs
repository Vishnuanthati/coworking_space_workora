/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const ts = require("typescript")
require.extensions[".ts"] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"), { compilerOptions: { target: ts.ScriptTarget.ES2017, module: ts.ModuleKind.CommonJS, esModuleInterop: true } }).outputText, filename)
const { dbService, prisma } = require("../lib/dbService.ts")

test("saving a known directory office preserves existing operator data and rejects arbitrary catalog IDs", async () => {
  const previous = process.env.DATABASE_URL, upsert = prisma.workspace.upsert
  process.env.DATABASE_URL = "postgresql://fixture:fixture@database.invalid/coworking"
  let query
  prisma.workspace.upsert = async args => { query = args; return args.create }
  try {
    await dbService.ensureDirectoryWorkspace("directory-isprout-lansum")
    assert.equal(query.where.id, "directory-isprout-lansum")
    assert.deepEqual(query.update, {})
    assert.equal(query.create.pricePerHour, null)
    assert.equal(query.create.availableSeats, 0)
    assert.equal(query.create.sourceUrl, undefined)
    query = undefined
    await dbService.ensureDirectoryWorkspace("arbitrary-unlisted-id")
    assert.equal(query, undefined)
  } finally {
    prisma.workspace.upsert = upsert
    if (previous === undefined) delete process.env.DATABASE_URL; else process.env.DATABASE_URL = previous
  }
})

test("new accounts can create profiles without falling back to sample storage", async () => {
  const previousUrl = process.env.DATABASE_URL
  const findUnique = prisma.user.findUnique
  const upsert = prisma.user.upsert
  process.env.DATABASE_URL = "postgresql://fixture:fixture@database.invalid/coworking"
  let query
  prisma.user.findUnique = async () => null
  prisma.user.upsert = async args => {
    query = args
    return { ...args.create, createdAt: new Date("2026-12-08T00:00:00Z"), updatedAt: new Date("2026-12-08T00:00:00Z") }
  }
  try {
    assert.equal(await dbService.getUserProfile("new-member"), null)
    const profile = await dbService.updateUserProfile("new-member", { email: "member@example.com", name: "Member", preferredBudget: 150 })
    assert.equal(profile.id, "new-member")
    assert.equal(profile.email, "member@example.com")
    assert.equal(query.create.preferredBudget, 150)
    assert.deepEqual(query.create.preferredAmenities, [])
    assert.equal(query.update.name, "Member")
    assert.equal(query.update.id, undefined)
  } finally {
    prisma.user.findUnique = findUnique
    prisma.user.upsert = upsert
    if (previousUrl === undefined) delete process.env.DATABASE_URL
    else process.env.DATABASE_URL = previousUrl
  }
})
