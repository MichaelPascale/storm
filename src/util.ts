/* randlevels.js
 * Randomize, counterbalancing for serial order effects per Brooks (2012).
 *
 * Copyright (c) 2026, Michael P. Pascale <mpascale@bu.edu>
 * SPDX-License-Identifier: MIT
 * 
 * Last modified: 2026-12-14
 */

const sequences = [];
let lastvtx = 0
for (let j = 0; j<20; j++) {


// Random starting vertex.
let vtx = Math.floor(Math.random()*5)
let A = [];

console.log("1. Randomly chose starting vertex " + vtx);

const visited = Array(5).fill(false);
// Backward random walk until all nodes visited.
while (!visited.every(x=>x)) {
  console.log(`Ways to get to vertex ${vtx} include...`);

  let tmp = [];
  // Find incoming vertices...
  for (let itx = 0; itx < 5; itx++) {
    if (!visited[itx]) {
      console.log(`  via vertex ${itx}`);
      tmp.push([itx, vtx]);
    } 
  }

  let edge = tmp[Math.floor(Math.random()*tmp.length)];
  console.log("  i.e. edges " + tmp);
  console.log("2(a). Follow edge " + edge + " back to node " + edge[0])
  console.log("2(b). Node " + edge[0] + " was not previously visited.")

  visited[edge[0]] = true;
  A.push(edge);
  vtx = edge[0];
}

console.log("2(c). All nodes were visited at least once, following these edges:");
console.log(A.toReversed());

let tries = 0;
let E = []
let T = []
do {
  E = Array(5).fill(0).map((_,itx)=>shuffle(Array(5).fill(0).map((_,vtx)=>((A.findIndex(edge=>[itx,vtx].every((x,i)=>edge[i]==x)) >= 0) ? 5 : vtx))));

  console.log("3. Now we randomly order the edges, assigining high numbers to the visited edges.")
  console.log(E)

  vtx = lastvtx;                 
  if ((j % 5) == 0)               
   vtx = Math.floor(Math.random()*5)

  T = [vtx];
  console.log("4. Choose a random vertex " + vtx + " and add to ordered set T.");
  console.log("  T = " + T);

  while ((!E.every(x=>x.every(y => (y > 5))))) {
    console.log("5. Choose untraversed edge from vertex " + vtx + " with lowest assigned priority.")
    console.log(E[vtx])
    let min = Math.min(...E[vtx]);
    if (min > 5) {
      console.log("Error: All edges from here have been traversed.");
      break;
    }
    let ttx = E[vtx].indexOf(min);
    console.log("  That would be vertex " + ttx);
    console.log("  Traverse edge " + [vtx, ttx] + " to next node " + ttx)
    E[vtx][ttx] = 999
    console.log(  "  The edge " + [vtx, ttx] + " is marked traversed.")
    console.log(E)

    console.log("  Add this node to the ordered set T")
    T.push(ttx);
    console.log("  T = " + T)

    vtx = ttx
  }
  tries++;
  lastvtx = vtx;
} while (!E.every(x=>x.every(y => (y > 5))));

console.log("Succeeded in " + tries + " tries");
sequences.push(T)
}



import fs from 'node:fs';
fs.writeFileSync('RandKAndelseq.txt', sequences.map(x=>x.join(", ")).join("\n"), 'utf8')
