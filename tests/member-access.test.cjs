/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const ts = require("typescript")
require.extensions[".ts"] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename,"utf8"),{compilerOptions:{target:ts.ScriptTarget.ES2017,module:ts.ModuleKind.CommonJS,esModuleInterop:true}}).outputText,filename)
const { safeNextPath, requiresMember, isAdminUser } = require("../lib/access-policy.ts")
const { hourlyQuote, validateVisit } = require("../lib/booking-rules.ts")
const { bookingCalendar, bookingLocalDate } = require("../lib/calendar.ts")
const { NextRequest } = require("next/server")

test("every member destination is protected and return URLs stay on this site",()=>{
  for (const route of ["/dashboard","/compare?ids=a","/favorites","/profile","/bookings","/workspace/venue","/admin","/api/chat","/api/workspace-photo"]) assert.equal(requiresMember(route.split("?")[0]),true)
  assert.equal(requiresMember("/"),false)
  for (const route of ["https://evil.example","//evil.example","/\\evil.example","/login"]) assert.equal(safeNextPath(route),"/dashboard")
  assert.equal(safeNextPath("/dashboard?city=Vizag"),"/dashboard?city=Vizag")
  assert.equal(isAdminUser({user_metadata:{role:"admin"}}),false)
  assert.equal(isAdminUser({app_metadata:{role:"admin"}}),true)
})

test("anonymous member routes fail closed even without configured authentication",async()=>{
  const previousUrl=process.env.NEXT_PUBLIC_SUPABASE_URL,previousKey=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  delete process.env.NEXT_PUBLIC_SUPABASE_URL; delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  const { middleware }=require("../middleware.ts")
  try {
    for(const path of ["/dashboard?city=Vizag","/compare","/favorites","/profile","/bookings","/workspace/test"]){
      const result=await middleware(new NextRequest(`http://localhost${path}`,{headers:{cookie:'coworkiq_session=%7B%22id%22%3A%22fake%22%7D'}}))
      assert.equal(result.status,307)
      const target=new URL(result.headers.get("location")); assert.equal(target.pathname,"/login"); assert.equal(target.searchParams.get("next"),path)
    }
    assert.equal((await middleware(new NextRequest("http://localhost/api/chat"))).status,401)
  } finally {
    if(previousUrl===undefined)delete process.env.NEXT_PUBLIC_SUPABASE_URL;else process.env.NEXT_PUBLIC_SUPABASE_URL=previousUrl
    if(previousKey===undefined)delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;else process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY=previousKey
  }
})

test("hourly quotes use explicitly entered rates and the correct billing unit",()=>{
  assert.equal(hourlyQuote({pricePerDay:800},2,3),null)
  assert.equal(hourlyQuote({pricePerHour:100,hourlyRateUnit:"seat"},2,3),600)
  assert.equal(hourlyQuote({pricePerHour:250,hourlyRateUnit:"room"},2,3),500)
  assert.equal(hourlyQuote({pricePerHour:100,hourlyRateUnit:"seat",unverifiedFields:["pricePerHour"]},2,3),null)
})

test("visit validation rejects invalid dates, durations and team sizes",()=>{
  const input={date:"2099-04-20",time:"10:00 AM",teamSize:3,durationHours:2,purpose:"Team meeting",requestType:"Hourly"}
  assert.equal(validateVisit(input).timestamp.toISOString(),"2099-04-20T04:30:00.000Z")
  for(const changes of [{date:"2099-02-30"},{date:"2000-01-01"},{teamSize:0},{teamSize:1.5},{durationHours:9},{time:"24:00 AM"},{purpose:""},{requestType:"Instant"}]) assert.throws(()=>validateVisit({...input,...changes}))
})

test("calendar export preserves the India date and only exports confirmed requests",()=>{
  const booking={id:"fixture",date:"2099-04-19T18:30:00Z",time:"10:00 AM",durationHours:2,purpose:"Team meeting\nATTENDEE:example",status:"Confirmed"}
  assert.equal(bookingLocalDate(booking.date),"2099-04-20")
  const calendar=bookingCalendar(booking)
  assert.ok(calendar.includes("DTSTART:20990420T043000Z"))
  assert.ok(calendar.includes("DTEND:20990420T063000Z"))
  assert.ok(!calendar.includes("\r\nATTENDEE:"))
  assert.throws(()=>bookingCalendar({...booking,status:"Pending"}))
})
