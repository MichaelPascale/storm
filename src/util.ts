/* utils.ts
 *
 * Copyright (c) 2026, Michael P. Pascale <mpascale@bu.edu>
 * SPDX-License-Identifier: MIT
 * 
 * Last modified: 2026-12-15
 */

import { JsPsych } from "jspsych";

// Randomize, counterbalancing for serial order effects per Brooks (2012).
function storm_rand_kandel(jsPsych: JsPsych, levels = 5, trials = 115) {

    // Sequences will be generated and chained together to cover the number of trials.
    const J = Math.ceil(trials / (levels ** 2));
    const sequences = [];
    let lastvtx = 0

    for (let j = 0; j < J; j++) {
        // Random starting vertex.
        let vtx = Math.floor(Math.random() * 5)
        let A = [];

        const visited = Array(5).fill(false);
        // Backward random walk until all nodes visited.
        while (!visited.every(x => x)) {

            let tmp = [];
            // Enumerate incoming edges with unvisited vertices.
            for (let itx = 0; itx < 5; itx++) {
                if (!visited[itx]) {
                    tmp.push([itx, vtx]);
                }
            }

            // Select a random edge from those coming from the univisited neighbors.
            const edge = tmp[Math.floor(Math.random() * tmp.length)]!;

            // Mark the incoming vertex as visited.
            visited[edge[0]!] = true;

            // Consider that vertex, moving backward.
            A.push(edge);
            vtx = edge[0]!;
        }


        let tries = 0;
        let E = []
        let T = []
        do {
            // Assign random priorities to each edge. Edges which are already in set A should be given the highest number (lowest priority).
            E = Array(5).fill(0).map((_, itx) => jsPsych.randomization.shuffle(Array(5).fill(0).map((_, vtx) => ((A.findIndex(edge => [itx, vtx].every((x, i) => edge[i] == x)) >= 0) ? 5 : vtx))));

            // Choose a random starting vertex, or continue the last chain.
            vtx = lastvtx;
            if ((j % 5) == 0)
                vtx = Math.floor(Math.random() * 5);

            // Begin the list of traversed vertices.
            T = [vtx];

            // Repeat until every edge is traversed...
            while ((!E.every(x => x.every(y => (y > 5))))) {
                
                // From the current vertex, find the edge with the lowest assigned priorities.
                let min = Math.min(...E[vtx]!);
                if (min > 5) {
                    break;
                }
                let ttx = E[vtx]!.indexOf(min);

                // Mark the edge as traversed and do not revisit.
                E[vtx]![ttx] = 999

                // Consider the next vertex after traversing the edge.
                T.push(ttx);
                vtx = ttx
            }
            
            // NOTE: This was previously printed to record the number of tries this takes.
            tries++;

            // Record the last vertex so that this chain may be continued.
            lastvtx = vtx;

        // If not every edge was traversed, then try a different random path.
        } while (!E.every(x => x.every(y => (y > 5))));

        sequences.push(T)
    }

    // Link the chained sequences together and truncate to the number of trials.
    return sequences.map(x => x.slice(0, x.length - 1)).flat().slice(0, trials);
}

export { storm_rand_kandel };