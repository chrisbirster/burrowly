import { configFrom } from "./config.ts";
import { AuthStore } from "./db.ts";
import { mailer } from "./mail.ts";
import { createApp } from "./app.ts";

process.umask(0o077);
const config=configFrom();
const store=new AuthStore(config.databasePath);
const app=createApp(config,store,mailer(config));
const server=app.listen(config.port,config.host,()=>console.log("Burrowly API listening on "+config.host+":"+config.port));
function shutdown(){server.close(()=>{store.close();process.exit(0);});}
process.once("SIGINT",shutdown);process.once("SIGTERM",shutdown);
