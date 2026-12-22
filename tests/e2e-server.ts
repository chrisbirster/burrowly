// This disposable inbox runs only in Playwright tests and binds to loopback.
// It is never imported by the production entry point.
import express from "express";
import { AuthStore } from "../server/db.ts";
import { configFrom } from "../server/config.ts";
import { createApp } from "../server/app.ts";
const store=new AuthStore(":memory:");
const config=configFrom({APP_ORIGIN:"http://127.0.0.1:5173",MAIL_MODE:"console"});
const links=new Map<string,string>();
const testApp=express();
testApp.get("/test-only/link",(req,res)=>res.json({link:links.get(String(req.query.email??""))??null}));
testApp.use(createApp(config,store,async(email,link)=>{links.set(email,link);}));
testApp.listen(3001,"127.0.0.1");
