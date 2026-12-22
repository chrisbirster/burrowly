import nodemailer from "nodemailer";
import type { Config } from "./config.ts";
export type SendLink=(email:string,link:string)=>Promise<void>;
export function mailer(config:Config):SendLink{
  if(config.mailMode==="console"){
    if(config.production)throw new Error("Console mail is never allowed in production");
    return async (_email,link)=>{console.info("[LOCAL DEVELOPMENT ONLY] Magic link:",link);};
  }
  const transport=nodemailer.createTransport({
    host:config.smtpHost,port:config.smtpPort,secure:config.smtpPort===465,requireTLS:config.smtpPort!==465,
    auth:{user:config.smtpUser,pass:config.smtpPass},connectionTimeout:15000,greetingTimeout:15000,socketTimeout:20000
  });
  return async(email,link)=>{await transport.sendMail({
    from:config.smtpFrom,to:email,subject:"Sign in to Burrowly",
    text:"Your Burrowly sign-in link (expires in 15 minutes):\n\n"+link+"\n\nOpen the link and confirm sign-in. If you didn't request it, ignore this email."
  });};
}
