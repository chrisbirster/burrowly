import { DatabaseSync } from "node:sqlite";
import { dirname } from "node:path";
import { mkdirSync } from "node:fs";
import { randomBytes, randomUUID, createHash } from "node:crypto";

export const LINK_TTL=15*60*1000;
export const SESSION_TTL=30*24*60*60*1000;
export const hash=(value:string)=>createHash("sha256").update(value).digest("hex");
export const newSecret=()=>randomBytes(32).toString("base64url");
export type Account={id:string;email:string};
export class AuthStore {
  readonly db:DatabaseSync;
  constructor(path:string){
    if(path!==":memory:")mkdirSync(dirname(path),{recursive:true,mode:0o700});
    this.db=new DatabaseSync(path);
    this.db.exec(`
      PRAGMA foreign_keys=ON;
      PRAGMA journal_mode=WAL;
      PRAGMA busy_timeout=5000;
      CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, created_at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS magic_links(token_hash TEXT PRIMARY KEY, email TEXT NOT NULL, intent_hash TEXT NOT NULL, expires_at INTEGER NOT NULL);
      CREATE INDEX IF NOT EXISTS magic_links_expiry ON magic_links(expires_at);
      CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL);
      CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);
      CREATE TABLE IF NOT EXISTS rate_limits(key TEXT PRIMARY KEY, count INTEGER NOT NULL, expires_at INTEGER NOT NULL);
    `);
  }
  clean(now:number){this.db.prepare("DELETE FROM magic_links WHERE expires_at<=?").run(now);this.db.prepare("DELETE FROM sessions WHERE expires_at<=?").run(now);this.db.prepare("DELETE FROM rate_limits WHERE expires_at<=?").run(now);}
  allow(key:string,max:number,windowMs:number,now:number):boolean{
    // One atomic statement; a new fixed window begins after expiration.
    const row=this.db.prepare(`INSERT INTO rate_limits VALUES(?,1,?)
      ON CONFLICT(key) DO UPDATE SET count=CASE WHEN expires_at<=? THEN 1 ELSE count+1 END,
      expires_at=CASE WHEN expires_at<=? THEN excluded.expires_at ELSE expires_at END
      RETURNING count`).get(hash(key),now+windowMs,now,now) as {count:number};
    return row.count<=max;
  }
  issue(email:string,intent:string,now:number):string{
    const token=newSecret();
    this.db.prepare("INSERT INTO magic_links VALUES(?,?,?,?)").run(hash(token),email,hash(intent),now+LINK_TTL);
    return token;
  }
  discard(token:string){this.db.prepare("DELETE FROM magic_links WHERE token_hash=?").run(hash(token));}
  redeem(token:string,intent:string,now:number,previousSession?:string):{user:Account;session:string}|null{
    this.db.exec("BEGIN IMMEDIATE");
    try{
      const row=this.db.prepare("DELETE FROM magic_links WHERE token_hash=? AND intent_hash=? AND expires_at>? RETURNING email").get(hash(token),hash(intent),now) as {email:string}|undefined;
      if(!row){this.db.exec("ROLLBACK");return null;}
      this.db.prepare("INSERT INTO users(id,email,created_at) VALUES(?,?,?) ON CONFLICT(email) DO NOTHING").run(randomUUID(),row.email,now);
      const user=this.db.prepare("SELECT id,email FROM users WHERE email=?").get(row.email) as Account;
      const session=newSecret();
      this.db.prepare("INSERT INTO sessions VALUES(?,?,?)").run(hash(session),user.id,now+SESSION_TTL);
      if(previousSession)this.logout(previousSession);
      this.db.exec("COMMIT");return{user,session};
    }catch(e){this.db.exec("ROLLBACK");throw e;}
  }
  lookup(token:string,now:number):Account|null{
    return (this.db.prepare("SELECT users.id,users.email FROM sessions JOIN users ON users.id=sessions.user_id WHERE token_hash=? AND expires_at>?").get(hash(token),now) as Account|undefined)??null;
  }
  logout(token:string){this.db.prepare("DELETE FROM sessions WHERE token_hash=?").run(hash(token));}
  close(){this.db.close();}
}
