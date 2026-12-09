/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const ts = require("typescript")
const React = require("react")
const { renderToStaticMarkup } = require("react-dom/server")
const compile = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"), { compilerOptions: { target: ts.ScriptTarget.ES2017, module: ts.ModuleKind.CommonJS, esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX } }).outputText, filename)
require.extensions[".ts"] = compile; require.extensions[".tsx"] = compile
const navigationModule = require.resolve("next/navigation")
require.cache[navigationModule] = { id: navigationModule, filename: navigationModule, loaded: true, exports: { useRouter: () => ({ replace: () => {}, push: () => {}, refresh: () => {} }), useSearchParams: () => new URLSearchParams(), usePathname: () => "/login" } }
const { GoogleMapView } = require("../components/workspace/GoogleMapView.tsx")
const { PhotoFrame } = require("../components/motion/PhotoFrame.tsx")
const { workspaceCatalog } = require("../lib/workspace-catalog.ts")

test("Vizag renders an address map even when listings have no exact coordinates or SDK", () => {
  const space = workspaceCatalog.find(w => w.id === "directory-isprout-lansum")
  const markup = renderToStaticMarkup(React.createElement(GoogleMapView, { spaces: [space], selectedSpace: space, city: "Visakhapatnam", onSelectSpace: () => {} }))
  assert.match(markup, /<iframe/)
  assert.match(markup, /maps\.google\.com\/maps\?q=/)
  assert.match(markup, /Visakhapatnam/)
  assert.ok(!markup.includes("Price on request"))
  assert.ok(!markup.includes("Explore the office neighborhood"))
})

test("empty venue photography renders a local clearly-labelled illustrative fallback", () => {
  const markup = renderToStaticMarkup(React.createElement(PhotoFrame, { sources: [], venueFallback: true, alt: "Office photo" }))
  assert.match(markup, /illustrative-workspace/)
  assert.match(markup, /not a photograph of this venue/)
  assert.ok(!markup.includes("Photo unavailable"))
  for (const name of ["iksana-wtc.jpg", "works9to9-website.webp", "illustrative-workspace.jpg"]) assert.ok(fs.statSync(require("node:path").join(__dirname, "../public/workspace-photos", name)).size > 1000)
})

test("login starts blank and discourages silent saved-credential population", () => {
  const Login = require("../app/login/page.tsx").default
  const markup = renderToStaticMarkup(React.createElement(Login))
  const email = markup.match(/<input[^>]*id="login-email"[^>]*>/)?.[0]
  const password = markup.match(/<input[^>]*id="login-password"[^>]*>/)?.[0]
  assert.ok(email && password)
  assert.match(email, /value=""/)
  assert.match(password, /value=""/)
  assert.match(email, /readOnly=""/)
  assert.match(password, /readOnly=""/)
  assert.match(email, /autoComplete="off"/)
  assert.match(password, /autoComplete="new-password"/)
})
