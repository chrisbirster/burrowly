import type { BoardSize, Mark, Puzzle } from "../../shared/puzzle.ts";
import { generate, won } from "../../shared/puzzle.ts";
export type Kind = "daily" | "practice";
export interface Saved {seed: string; marks: Mark[]; seconds: number; done: boolean}
export type Stats = {wins: Record<string,number>};
const prefix = "burrowly-v1:";
export const load = <T,>(key: string, fallback: T): T => {try{return JSON.parse(localStorage.getItem(prefix+key)??"null")??fallback;}catch{return fallback;}};
export function save(key: string, data: unknown): void { try {localStorage.setItem(prefix+key,JSON.stringify(data));}catch{} }
export function dateKey(d=new Date()): string {return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");}
export function loadStats(): Stats {
  const s=load<Stats>("stats",{wins:{}});
  return s&&s.wins&&typeof s.wins==="object"?s:{wins:{}};
}
export function dayStreak(stats: Stats): number {
  const days=new Set(Object.keys(stats.wins).map(k=>k.split("/")[0]));
  let streak=0,k=days.has(dateKey())?0:1;
  for(;;k++){const d=new Date();d.setDate(d.getDate()-k);if(!days.has(dateKey(d)))return streak;streak++;}
}
export interface Game { puzzle: Puzzle; key: string; kind: Kind; day: string; marks: Mark[]; seconds: number; done: boolean; history: Mark[][]; hinted: number; message:string; tone:""|"bad"|"win" }
export function newGame(n: BoardSize, kind: Kind, force=false): Game {
  const day=dateKey(), key=kind==="daily"?"daily/"+day+"/"+n:"practice/"+n;
  const old=force?null:load<Saved|null>(key,null);
  const seed=kind==="daily"?"daily:"+day+":"+n:old?.seed||("practice:"+n+":"+crypto.randomUUID());
  const puzzle=generate(n,seed);
  const marks:Mark[]=old?.seed===seed&&Array.isArray(old.marks)&&old.marks.length===n*n?old.marks.map(m=>m==="beaver"?"beaver":m==="x"?"x":(m as string)==="rabbit"?"beaver":""):Array<Mark>(n*n).fill("");
  const seconds=old?.seed===seed&&Number.isFinite(old.seconds)?Math.max(0,Math.floor(old.seconds)):0;
  const done=won(puzzle,marks);
  return {puzzle,key,kind,day,marks,seconds,done,history:[],hinted:-1,message:done?"Riverbank complete! All beavers are home.":"Place beavers or mark empty squares.",tone:done?"win":""};
}
export const persist=(g:Game)=>save(g.key,{seed:g.puzzle.seed,marks:g.marks,seconds:g.seconds,done:g.done});
export const fmt=(s:number)=>Math.floor(s/60)+":"+String(s%60).padStart(2,"0");
