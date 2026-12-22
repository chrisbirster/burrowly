import { createSignal, createMemo, For, onCleanup } from "solid-js";
import { sizes, occupied, conflicting, letters, excluded, findSolutions, won, getHint } from "../../shared/puzzle.ts";
import type { BoardSize, Mark } from "../../shared/puzzle.ts";
import { dayStreak, fmt, loadStats, newGame, persist, save } from "../lib/progress.ts";
import type { Game, Kind } from "../lib/progress.ts";

const palette=["#e5cf9a","#aecac0","#ccbfdf","#f0bea6","#bfd4a2","#b9d0e7","#ead6df","#d7beaa"];
export default function GamePage(){
  const [game,setGame]=createSignal<Game>(newGame(6,"daily"));
  const [mode,setMode]=createSignal<Exclude<Mark,"">>("beaver");
  const [stats,setStats]=createSignal(loadStats());
  const placed=createMemo(()=>occupied(game().marks));
  const bad=createMemo(()=>conflicting(game().puzzle.n,game().puzzle.regions,placed()));
  const update=(g: Game)=>{setGame(g);persist(g);};
  const tell=(message:string,tone:Game["tone"]="",hinted=-1)=>update({...game(),message,tone,hinted});
  const begin=(n:BoardSize,kind:Kind,force=false)=>{
    try{persist(game());update(newGame(n,kind,force));}catch{tell("Could not generate a habitat. Try again.","bad");}
  };
  const timer=window.setInterval(()=>{const g=game();if(!g.done&&!document.hidden)update({...g,seconds:g.seconds+1});},1000);
  onCleanup(()=>window.clearInterval(timer));
  const change=(i:number, value:Exclude<Mark,"">)=>{
    const g=game(); if(g.done)return;
    const marks=g.marks.slice();marks[i]=marks[i]===value?"":value;
    const completed=won(g.puzzle,marks);
    const invalid=conflicting(g.puzzle.n,g.puzzle.regions,occupied(marks)).size>0;
    if(completed&&g.kind==="daily"){
      const next={wins:{...stats().wins,[g.day+"/"+g.puzzle.n]:g.seconds}};
      setStats(next);save("stats",next);
    }
    update({...g,marks,done:completed,history:[...g.history,g.marks],hinted:-1,tone:completed?"win":invalid?"bad":"",
      message:completed?"Riverbank complete! Finished in "+fmt(g.seconds)+".":invalid?"Red outlines mark beavers that break a rule.":"Keep going! Use marks to rule out empty spots."});
  };
  function undo(){const g=game();if(!g.history.length||g.done)return;update({...g,marks:g.history.at(-1)!,history:g.history.slice(0,-1),hinted:-1,message:"Last move undone.",tone:""});}
  function hint(){const g=game();if(g.done)return;const h=getHint(g.puzzle,g.marks);if(h)tell(h.message,h.error?"bad":"",h.cell);}
  function check(){const g=game();if(g.done){tell("Riverbank complete!","win");return;}if(bad().size){tell("Some beavers are in conflict. Look for red outlines.","bad");return;}const possible=findSolutions(g.puzzle.n,g.puzzle.regions,placed(),excluded(g.marks),1).length>0;tell(possible?"Your choices are consistent with a complete solution.":"At least one placement or empty mark needs to change.",possible?"":"bad");}
  function reset(){const g=game();if(window.confirm("Reset this habitat? Your current marks will be cleared."))update({...g,marks:Array<Mark>(g.puzzle.n**2).fill(""),history:[],done:false,seconds:0,hinted:-1,tone:"",message:"Fresh start!"});}
  function border(i:number,other:number){return game().puzzle.regions[i]===game().puzzle.regions[other]?"1px solid #3e534725":"2px solid #3e5347";}
  return <section id="burrowly-game" aria-label="Burrowly Beaver Logic">
    <div class="b-intro"><div><h1>Beaver Logic</h1><p>Find a cozy spot for every beaver along the riverbank.</p></div><span class="b-date">{game().kind==="daily"?game().day:"Practice habitat"}</span></div>
    <div class="b-shell">
      <div class="b-play">
        <div class="b-bar"><div class="b-group" aria-label="Board size"><For each={sizes}>{n=><button aria-pressed={game().puzzle.n===n?"true":"false"} onClick={()=>begin(n,game().kind)}>{n}×{n}</button>}</For></div><div class="b-group" aria-label="Puzzle mode"><button aria-pressed={game().kind==="daily"?"true":"false"} onClick={()=>begin(game().puzzle.n,"daily")}>Daily</button><button aria-pressed={game().kind==="practice"?"true":"false"} onClick={()=>begin(game().puzzle.n,"practice")}>Practice</button></div></div>
        <div class="b-bar"><span class="b-count">{placed().length} / {game().puzzle.n} beavers</span><span class="b-count">{fmt(game().seconds)}</span></div>
        <div class="b-progress"><span style={{width:Math.min(100,placed().length/game().puzzle.n*100)+"%"}}/></div>
        <div class="b-board" role="group" aria-label="Puzzle board" style={{"grid-template-columns":"repeat("+game().puzzle.n+", minmax(0, 1fr))"}}>
          <For each={Array.from({length:game().puzzle.n**2},(_,i)=>i)}>{i=>
            <button class={"b-cell"+(bad().has(i)?" b-bad":"")+(game().hinted===i?" b-hint":"")} data-cell={i} data-state={game().marks[i]} disabled={game().done}
              aria-label={"Row "+(Math.floor(i/game().puzzle.n)+1)+", column "+(i%game().puzzle.n+1)+", habitat "+letters[game().puzzle.regions[i]]+", "+(game().marks[i]||"unmarked")}
              style={{background:palette[game().puzzle.regions[i]],"border-top":i>=game().puzzle.n?border(i,i-game().puzzle.n):"0","border-left":i%game().puzzle.n?border(i,i-1):"0"}}
              onClick={()=>change(i,mode())} onContextMenu={e=>{e.preventDefault();change(i,"x");}}
              onKeyDown={e=>{const n=game().puzzle.n,d=e.key==="ArrowLeft"&&i%n>0?-1:e.key==="ArrowRight"&&i%n<n-1?1:e.key==="ArrowUp"&&i>=n?-n:e.key==="ArrowDown"&&i<n*(n-1)?n:0;if(d){e.preventDefault();e.currentTarget.parentElement?.querySelector<HTMLButtonElement>('[data-cell="'+(i+d)+'"]')?.focus();}}}>
              <span class="b-region">{letters[game().puzzle.regions[i]]}</span><span class="b-mark" aria-hidden="true">{game().marks[i]==="beaver"?"🦫":game().marks[i]==="x"?"×":""}</span>
            </button>
          }</For>
        </div>
        <div class="b-tools"><button aria-pressed={mode()==="beaver"?"true":"false"} onClick={()=>setMode("beaver")}>🦫 Place beaver</button><button aria-pressed={mode()==="x"?"true":"false"} onClick={()=>setMode("x")}>× Mark empty</button></div>
        <div class="b-actions"><button disabled={!game().history.length||game().done} onClick={undo}>↶ Undo</button><button disabled={game().done} onClick={hint}>✦ Hint</button><button onClick={check}>✓ Check</button><button onClick={reset}>Reset</button></div>
        <div class={"b-status "+game().tone} role="status" aria-live="polite">{game().message}</div>
      </div>
      <aside class="b-panel"><h2>How to play</h2><p>Place exactly one beaver in each of these.</p><div class="b-rules">
        <div class="b-rule"><i>↔</i><div><strong>Every row</strong><small>One beaver across each row.</small></div></div>
        <div class="b-rule"><i>↕</i><div><strong>Every column</strong><small>One beaver down each column.</small></div></div>
        <div class="b-rule"><i>▦</i><div><strong>Every habitat</strong><small>One beaver per colored, lettered region.</small></div></div>
        <div class="b-rule"><i>×</i><div><strong>Give them space</strong><small>No touching, even at a corner.</small></div></div>
      </div><h2>Your riverbank</h2><div class="b-stats"><div class="b-stat"><strong>{Object.keys(stats().wins).length}</strong><span>Daily puzzles solved</span></div><div class="b-stat"><strong>{dayStreak(stats())}</strong><span>Day streak</span></div></div><div class="b-more"><button onClick={()=>begin(game().puzzle.n,"practice",true)}>New practice puzzle</button></div></aside>
    </div><p class="b-footer">One unique solution · Puzzle progress stays on this device</p>
  </section>;
}
