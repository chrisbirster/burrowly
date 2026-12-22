import express from "express";
import type { Request, Response, NextFunction } from "express";
import helmet from "helmet";
import { join } from "node:path";
import { SESSION_TTL, LINK_TTL, AuthStore, newSecret } from "./db.ts";
import type { Config } from "./config.ts";
import type { SendLink } from "./mail.ts";

const validToken=(token:unknown):token is string=>typeof token==="string"&&/^[A-Za-z0-9_-]{43}$/.test(token);
export function normalizeEmail(input:unknown):string|null{
  if(typeof input!=="string"||input.length>254)return null;
  const email=input.trim().toLowerCase();
  if(!/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.[a-z]{2,63}$/.test(email)||email.includes(".."))return null;
  return email;
}
export function createApp(config:Config,store:AuthStore,sendLink:SendLink,now:()=>number=Date.now){
  const app=express();
  app.disable("x-powered-by");
  if(config.trustProxyHops>0)app.set("trust proxy",config.trustProxyHops);
  app.use(helmet({referrerPolicy:{policy:"no-referrer"},strictTransportSecurity:config.production?undefined:false}));
  app.use("/api",(_req,res,next)=>{res.set("Cache-Control","no-store");next();});
  app.use(express.json({limit:"8kb"}));
  const cookieName=config.production?"__Host-burrowly":"burrowly_session";
  const intentName=config.production?"__Host-burrowly_intent":"burrowly_intent";
  const cookieOptions={httpOnly:true,secure:config.production,sameSite:"lax" as const,path:"/"};
  const cookie=(req:Request,name:string):string|undefined=>{
    const raw=req.headers.cookie?.split(";").map(v=>v.trim()).find(v=>v.startsWith(name+"="))?.slice(name.length+1);
    return validToken(raw)?raw:undefined;
  };
  const originGuard=(req:Request,res:Response,next:NextFunction)=>{
    if(req.get("origin")!==config.origin||!req.is("application/json")){res.status(403).json({error:"Forbidden"});return;}
    next();
  };
  app.get("/api/health",(_req,res)=>res.json({status:"ok"}));
  app.post("/api/auth/request",originGuard,async(req,res)=>{
    const email=normalizeEmail(req.body?.email);
    if(!email){res.status(400).json({error:"Enter a valid email address"});return;}
    const time=now(),ip=req.ip??"unknown";
    store.clean(time);
    if(!store.allow("request-ip:"+ip,15,15*60*1000,time)){res.status(429).json({error:"Try again later"});return;}
    // Email throttling returns the same generic accepted response (no account enumeration).
    if(!store.allow("request-email:"+email,3,15*60*1000,time)){res.status(202).json({ok:true});return;}
    const intent=newSecret(),token=store.issue(email,intent,time);
    res.cookie(intentName,intent,{...cookieOptions,maxAge:LINK_TTL});
    const link=config.origin+"/auth/verify#token="+token;
    try{await sendLink(email,link);}catch{store.discard(token);console.error("Magic-link delivery failed");}
    res.status(202).json({ok:true});
  });
  app.post("/api/auth/verify",originGuard,(req,res)=>{
    const time=now();
    store.clean(time);
    if(!store.allow("verify-ip:"+(req.ip??"unknown"),30,15*60*1000,time)){res.status(429).json({error:"Try again later"});return;}
    const token=req.body?.token;
    if(!validToken(token)){res.status(401).json({error:"Invalid or expired link"});return;}
    const intent=cookie(req,intentName);
    if(!intent){res.status(401).json({error:"Invalid or expired link"});return;}
    const result=store.redeem(token,intent,time,cookie(req,cookieName));
    if(!result){res.status(401).json({error:"Invalid or expired link"});return;}
    res.clearCookie(intentName,cookieOptions);
    res.cookie(cookieName,result.session,{...cookieOptions,maxAge:SESSION_TTL});
    res.json({user:result.user});
  });
  app.get("/api/auth/me",(req,res)=>{
    const token=cookie(req,cookieName);
    res.json({user:token?store.lookup(token,now()):null});
  });
  app.post("/api/auth/logout",originGuard,(req,res)=>{
    const token=cookie(req,cookieName);
    if(token)store.logout(token);
    res.clearCookie(cookieName,cookieOptions);res.json({ok:true});
  });
  app.use("/api",(_req,res)=>res.status(404).json({error:"Not found"}));
  if(config.production){
    app.use(express.static(config.distDir,{index:false,fallthrough:true}));
    // SPA deep links, but missing built assets must be 404 rather than HTML.
    app.get("/{*path}",(req,res)=>{if(req.path.startsWith("/assets/")||!req.accepts("html")){res.sendStatus(404);return;}res.sendFile(join(config.distDir,"index.html"));});
  }
  app.use((error:unknown,_req:Request,res:Response,_next:NextFunction)=>{
    const err=error as {status?:number};
    if(typeof err.status==="number"&&err.status>=400&&err.status<500){res.status(err.status).json({error:"Invalid request"});return;}
    console.error("Request failed");res.status(500).json({error:"Internal error"});
  });
  return app;
}
