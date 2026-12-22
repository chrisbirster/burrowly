import {test} from "node:test";
import assert from "node:assert/strict";
import { generate, findSolutions, conflicting, neighbors, sizes, won, getHint } from "../shared/puzzle.ts";
import type { Mark } from "../shared/puzzle.ts";

for (const n of sizes) test(n+"x"+n+": 40 deterministic, connected unique boards",()=>{
  for(let i=0;i<40;i++){
    const seed="regression-"+i,p=generate(n,seed);
    assert.deepEqual(generate(n,seed),p);
    assert.deepEqual(findSolutions(n,p.regions),[p.solution]);
    assert.equal(conflicting(n,p.regions,p.solution).size,0);
    assert.equal(new Set(p.solution.map(x=>Math.floor(x/n))).size,n);
    assert.equal(new Set(p.solution.map(x=>x%n)).size,n);
    for(let z=0;z<n;z++){
      const cells=p.regions.flatMap((id,i)=>id===z?[i]:[]);
      const seen=new Set([cells[0]]);for(const cell of seen)for(const j of neighbors(cell,n))if(p.regions[j]===z)seen.add(j);
      assert.equal(seen.size,cells.length);
    }
    const marks=Array<Mark>(n*n).fill("");
    const hint=getHint(p,marks);assert.ok(hint&&p.solution.includes(hint.cell));
    for(const cell of p.solution)marks[cell]="beaver";
    assert.ok(won(p,marks));assert.equal(getHint(p,marks),null);
  }
});
test("invalid row, region, column, touching and exclusions fail",()=>{
  const p=generate(6,"rule-tests");
  assert.equal(findSolutions(6,p.regions,[0,1]).length,0);
  assert.equal(findSolutions(6,p.regions,[0,6]).length,0);
  assert.equal(findSolutions(6,p.regions,[0,7]).length,0);
  assert.equal(findSolutions(6,p.regions,[],[p.solution[0]]).length,0);
  assert.equal(findSolutions(6,p.regions,[36]).length,0);
  assert.ok(conflicting(6,p.regions,[0,7]).has(0));
});
