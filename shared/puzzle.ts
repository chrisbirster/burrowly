export const sizes = [4, 6, 8] as const;
export type BoardSize = (typeof sizes)[number];
export type Mark = "" | "beaver" | "x";
export interface Puzzle { n: BoardSize; regions: number[]; solution: number[]; seed: string; attempts: number }
export function rng(seed: string) {
  let a = 2166136261;
  for (const c of seed) a = Math.imul(a ^ c.charCodeAt(0), 16777619) >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function shuffle<T>(a: T[], rand: () => number): T[] {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export function neighbors(i: number, n: number): number[] {
  const r = Math.floor(i / n), c = i % n;
  return [r > 0 ? i - n : -1, r < n - 1 ? i + n : -1, c > 0 ? i - 1 : -1, c < n - 1 ? i + 1 : -1].filter(j => j >= 0);
}
export function findSolutions(n: BoardSize, regions: readonly number[], placed: readonly number[] = [], excluded: readonly number[] = [], limit = 2): number[][] {
  if (regions.length !== n * n || regions.some(z => !Number.isInteger(z) || z < 0 || z >= n) || [...placed, ...excluded].some(i => !Number.isInteger(i) || i < 0 || i >= n * n) || limit < 1) return [];
  const required = Array<number>(n).fill(-1), forbidden = new Set(excluded);
  for (const i of placed) { const r = Math.floor(i / n), c = i % n; if (required[r] !== -1 && required[r] !== c) return []; required[r] = c; }
  const out: number[][] = [], path: number[] = [];
  function dfs(r: number, cols: number, zones: number, last: number): void {
    if (out.length >= limit) return;
    if (r === n) { out.push(path.slice()); return; }
    for (let c = 0; c < n; c++) {
      const i = r * n + c, z = regions[i];
      if ((required[r] !== -1 && required[r] !== c) || forbidden.has(i) || (cols & (1 << c)) || (zones & (1 << z)) || (r > 0 && Math.abs(c - last) <= 1)) continue;
      path.push(i); dfs(r + 1, cols | (1 << c), zones | (1 << z), c); path.pop();
    }
  }
  dfs(0, 0, 0, -99); return out;
}
export function generate(n: BoardSize, seed: string): Puzzle {
  const rand = rng(seed), universe = Array.from({length:n}, (_, i) => i);
  for (let attempt = 0; attempt < 30000; attempt++) {
    const cols = shuffle(universe.slice(), rand);
    if (cols.some((c,r) => r > 0 && Math.abs(c - cols[r-1]) <= 1)) continue;
    const regions = Array<number>(n*n).fill(-1), solution = cols.map((c,r) => r*n+c);
    const lockCount = n === 4 ? 1 : n === 8 ? 2 : (rand() < .55 ? 1 : 0);
    const locked = new Set(shuffle(universe.slice(),rand).slice(0,lockCount));
    solution.forEach((i,r) => regions[i] = r);
    let unfilled = n*n-n, failed = false;
    while (unfilled) {
      const frontier: [number,number][] = [];
      for (let i=0;i<regions.length;i++) {
        if(regions[i]<0 || locked.has(regions[i])) continue;
        for(const j of neighbors(i,n)) if(regions[j]===-1) frontier.push([j,regions[i]]);
      }
      if(!frontier.length){failed=true;break;}
      const [i,z]=frontier[Math.floor(rand()*frontier.length)]; regions[i]=z; unfilled--;
    }
    if(failed) continue;
    const sols=findSolutions(n,regions);
    if(sols.length===1) return {n,regions,solution:sols[0],seed,attempts:attempt+1};
  }
  throw new Error("Unable to generate a unique board");
}
export function conflicting(n: BoardSize, regions: readonly number[], placed: readonly number[]): Set<number> {
  const bad = new Set<number>();
  for(let a=0;a<placed.length;a++) for(let b=a+1;b<placed.length;b++){
    const i=placed[a],j=placed[b],r=Math.floor(i/n),s=Math.floor(j/n),c=i%n,d=j%n;
    if(r===s||c===d||regions[i]===regions[j]||(Math.abs(r-s)<=1&&Math.abs(c-d)<=1)){bad.add(i);bad.add(j);}
  }
  return bad;
}
export const occupied = (marks: readonly Mark[]) => marks.flatMap((m,i)=>m==="beaver"?[i]:[]);
export const excluded = (marks: readonly Mark[]) => marks.flatMap((m,i)=>m==="x"?[i]:[]);
export function won(p: Puzzle, marks: readonly Mark[]) { const a=occupied(marks); return a.length===p.n && conflicting(p.n,p.regions,a).size===0; }
export const letters = "ABCDEFGH";
export function getHint(p: Puzzle, marks: readonly Mark[]): {cell: number; message: string; error?: boolean} | null {
  const placed=occupied(marks), crosses=excluded(marks), {n,regions,solution}=p;
  const bad=placed.find(i=>!solution.includes(i));
  if(bad!==undefined) return {cell:bad,message:"The highlighted beaver cannot be part of the unique solution. Try removing it.",error:true};
  const wrongX=crosses.find(i=>solution.includes(i));
  if(wrongX!==undefined) return {cell:wrongX,message:"The highlighted square was ruled out incorrectly. Remove its mark.",error:true};
  const candidates=Array.from({length:n*n},(_,i)=>i).filter(i=>!placed.includes(i)&&!conflicting(n,regions,[...placed,i]).size);
  const units: [string,(i:number)=>boolean][]=[];
  for(let k=0;k<n;k++) units.push(["row "+(k+1),i=>Math.floor(i/n)===k],["column "+(k+1),i=>i%n===k],["habitat "+letters[k],i=>regions[i]===k]);
  for(const [label,inUnit] of units){if(placed.some(inUnit))continue;const available=candidates.filter(inUnit);if(available.length===1)return{cell:available[0],message:"Only one eligible square remains in "+label+". Place a beaver there."};}
  const cell=solution.find(i=>!placed.includes(i));
  return cell===undefined?null:{cell,message:"Solver hint: the highlighted square is part of the unique solution."};
}
