import {test} from "node:test";
import assert from "node:assert/strict";
import {once} from "node:events";
import { AuthStore, hash, LINK_TTL, SESSION_TTL, newSecret } from "../server/db.ts";
import { configFrom } from "../server/config.ts";
import { createApp, normalizeEmail } from "../server/app.ts";
import { mailer } from "../server/mail.ts";

test("database: hashed, single-use, expiring, intent-bound magic links; hashed sessions",()=>{
 const store=new AuthStore(":memory:"), t=10000, intent=newSecret();
 try{
  const token=store.issue("player@example.test",intent,t);
  const row=store.db.prepare("SELECT * FROM magic_links").get()!;
  assert.equal(row.token_hash,hash(token));assert.equal(row.intent_hash,hash(intent));assert.ok(!JSON.stringify(row).includes(token));
  assert.equal(store.redeem(token,newSecret(),t),null);
  const result=store.redeem(token,intent,t+1)!;assert.ok(result);
  assert.equal(store.redeem(token,intent,t+2),null);
  assert.deepEqual(store.lookup(result.session,t+2),result.user);
  assert.equal(store.db.prepare("SELECT token_hash FROM sessions").get()!.token_hash,hash(result.session));
  const next=store.issue("player@example.test",intent,t+3),r2=store.redeem(next,intent,t+4,result.session)!;
  assert.equal(r2.user.id,result.user.id);assert.equal(store.lookup(result.session,t+5),null);
  assert.equal(store.lookup(r2.session,t+4+SESSION_TTL),null);
  const expired=store.issue("player@example.test",intent,t);assert.equal(store.redeem(expired,intent,t+LINK_TTL),null);
  store.logout(r2.session);assert.equal(store.lookup(r2.session,t+10),null);
 }finally{store.close();}
});
test("production must use HTTPS and SMTP; no console fallback",()=>{
 assert.throws(()=>configFrom({NODE_ENV:"production"}));
 assert.throws(()=>configFrom({NODE_ENV:"production",APP_ORIGIN:"https://example.test",MAIL_MODE:"console"}));
 assert.throws(()=>configFrom({NODE_ENV:"production",APP_ORIGIN:"https://example.test",MAIL_MODE:"smtp"}));
 assert.throws(()=>mailer({...configFrom({}),production:true}));
 assert.equal(normalizeEmail(" Player@Example.Test "),"player@example.test");
 for(const v of ["bad","a@b","a..b@example.test","a@example.test\nBcc: bad@example.test",null])assert.equal(normalizeEmail(v),null);
});
test("HTTP: request, same-browser confirmation, cookie session, replay rejection, logout, origin and throttles", async()=>{
 const config=configFrom({APP_ORIGIN:"http://127.0.0.1:5173"}),store=new AuthStore(":memory:");
 const inbox:{email:string;link:string}[]=[];
 const app=createApp(config,store,async(email,link)=>{inbox.push({email,link});},()=>10000);
 const server=app.listen(0,"127.0.0.1");await once(server,"listening");
 const address=server.address();assert.ok(address&&typeof address!=="string");const base="http://127.0.0.1:"+address.port;
 const post=(path:string,body:unknown,cookie="",origin=config.origin)=>fetch(base+path,{method:"POST",headers:{"Content-Type":"application/json",Origin:origin,...(cookie?{Cookie:cookie}:{})},body:JSON.stringify(body)});
 const cookiePair=(res:Response,name:string)=>{const cookie=res.headers.getSetCookie().find(c=>c.startsWith(name+"="));assert.ok(cookie);assert.match(cookie,/HttpOnly/i);assert.match(cookie,/SameSite=Lax/i);return cookie.split(";")[0];};
 try{
   assert.equal((await fetch(base+"/api/health")).status,200);
   assert.equal((await post("/api/auth/request",{email:"player@example.test"},"","https://evil.example")).status,403);
   const sent=await post("/api/auth/request",{email:"player@example.test"});assert.equal(sent.status,202);assert.deepEqual(await sent.json(),{ok:true});
   const intent=cookiePair(sent,"burrowly_intent");assert.equal(inbox.length,1);assert.equal(inbox[0].email,"player@example.test");
   const link=new URL(inbox[0].link);assert.equal(link.origin,config.origin);assert.equal(link.pathname,"/auth/verify");assert.equal(link.search,"");
   const token=new URLSearchParams(link.hash.slice(1)).get("token")!;
   assert.equal((await post("/api/auth/verify",{token})).status,401);
   const accepted=await post("/api/auth/verify",{token},intent);assert.equal(accepted.status,200);
   const session=cookiePair(accepted,"burrowly_session");
   const account=await (await fetch(base+"/api/auth/me",{headers:{Cookie:session}})).json();assert.equal(account.user.email,"player@example.test");
   assert.equal((await post("/api/auth/verify",{token},intent)).status,401);
   assert.equal((await post("/api/auth/logout",{},session)).status,200);
   assert.deepEqual(await (await fetch(base+"/api/auth/me",{headers:{Cookie:session}})).json(),{user:null});
   for(let i=0;i<4;i++)assert.equal((await post("/api/auth/request",{email:"player@example.test"})).status,202);
   assert.equal(inbox.length,3);
   for(let i=0;i<11;i++)await post("/api/auth/request",{email:"other"+i+"@example.test"});
   assert.equal((await post("/api/auth/request",{email:"last@example.test"})).status,429);
 }finally{await new Promise<void>(r=>server.close(()=>r()));store.close();}
});
test("production response: Secure host-only cookies and static deep links",async()=>{
 const config={...configFrom({APP_ORIGIN:"http://127.0.0.1:5173"}),production:true,origin:"https://burrowly.example.test"};
 const store=new AuthStore(":memory:");
 let token:string="";
 const app=createApp(config,store,async(_email,link)=>{token=new URLSearchParams(new URL(link).hash.slice(1)).get("token")!;},()=>20000);
 const server=app.listen(0,"127.0.0.1");await once(server,"listening");
 const address=server.address();assert.ok(address&&typeof address!=="string");const base="http://127.0.0.1:"+address.port;
 try{
  const req=(path:string,body:unknown,cookie?:string)=>fetch(base+path,{method:"POST",headers:{Origin:config.origin,"Content-Type":"application/json",...(cookie?{Cookie:cookie}:{})},body:JSON.stringify(body)});
  const requested=await req("/api/auth/request",{email:"prod@example.test"});const intent=requested.headers.getSetCookie().find(c=>c.startsWith("__Host-burrowly_intent="))!;
  assert.match(intent,/Secure/i);assert.match(intent,/HttpOnly/i);assert.match(intent,/Path=\//);assert.doesNotMatch(intent,/Domain=/i);
  const verified=await req("/api/auth/verify",{token},intent.split(";")[0]);assert.equal(verified.status,200);
  const session=verified.headers.getSetCookie().find(c=>c.startsWith("__Host-burrowly="))!;assert.match(session,/Secure/i);assert.match(session,/HttpOnly/i);assert.match(session,/SameSite=Lax/i);assert.doesNotMatch(session,/Domain=/i);
  assert.equal((await fetch(base+"/api/nope")).status,404);
  assert.equal((await fetch(base+"/assets/nonexistent.js")).status,404);
  // A production build is intentionally not required for unit-test execution.
  const {existsSync}=await import("node:fs");
  if(existsSync(config.distDir+"/index.html")){
   const deep=await fetch(base+"/login",{headers:{Accept:"text/html"}});assert.equal(deep.status,200);assert.match(await deep.text(),/<div id="root">/);
   assert.equal(deep.headers.get("referrer-policy"),"no-referrer");
  }
 }finally{await new Promise<void>(r=>server.close(()=>r()));store.close();}
});
