import { resolve } from "node:path";

export interface Config {
  production: boolean; origin: string; port: number; host: string; databasePath: string;
  mailMode: "console" | "smtp"; smtpHost?: string; smtpPort: number; smtpUser?: string; smtpPass?: string; smtpFrom?: string;
  trustProxyHops: number; distDir: string;
}
function int(value:string|undefined,fallback:number,min:number,max:number):number{
  if(value===undefined||value==="")return fallback;
  const n=Number(value);if(!Number.isInteger(n)||n<min||n>max)throw new Error("Invalid integer configuration");return n;
}
export function configFrom(env:NodeJS.ProcessEnv=process.env):Config {
  const production=env.NODE_ENV==="production";
  const origin=new URL(env.APP_ORIGIN??"http://127.0.0.1:5173");
  if(!["http:","https:"].includes(origin.protocol)||origin.username||origin.password||origin.pathname!=="/"||origin.search||origin.hash)throw new Error("APP_ORIGIN must be an HTTP(S) origin, without a path or credentials");
  const mailMode=env.MAIL_MODE??"console";
  if(mailMode!=="console"&&mailMode!=="smtp")throw new Error("Invalid MAIL_MODE");
  if(production&&(!env.APP_ORIGIN||origin.protocol!=="https:"||mailMode!=="smtp"))throw new Error("Production requires HTTPS APP_ORIGIN and MAIL_MODE=smtp");
  if(mailMode==="smtp"&&(!env.SMTP_HOST||!env.SMTP_FROM||!env.SMTP_USER||!env.SMTP_PASS))throw new Error("SMTP_HOST, SMTP_FROM, SMTP_USER and SMTP_PASS are required");
  return {production,origin:origin.origin,port:int(env.PORT,3001,1,65535),host:env.HOST??"127.0.0.1",
    databasePath:env.DATABASE_PATH??resolve("data/burrowly.sqlite"),mailMode,smtpHost:env.SMTP_HOST,smtpPort:int(env.SMTP_PORT,587,1,65535),smtpFrom:env.SMTP_FROM,smtpUser:env.SMTP_USER,smtpPass:env.SMTP_PASS,trustProxyHops:int(env.TRUST_PROXY_HOPS,0,0,8),distDir:resolve("dist")};
}
