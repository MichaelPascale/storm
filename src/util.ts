/* utils.ts
 *
 * Copyright (c) 2026, Michael P. Pascale <mpascale@bu.edu>
 * SPDX-License-Identifier: MIT
 * 
 * Last modified: 2026-12-16
 */

// Randomize, counterbalancing for serial order effects per Brooks (2012).
function storm_rand_kandel(levels = 5, chains = 5, start: number | undefined = undefined) {

    // Sequences will be generated and chained together to cover the number of trials.
    const sequences = [];
    let lastvtx = NaN;

    for (let j = 0; j < chains; j++) {

        // Random starting vertex.
        if (isNaN(lastvtx)) {
            if (start === undefined)
                start = Math.floor(Math.random() * levels)
        } else {
            start = lastvtx
        }
        // start = isNaN(lastvtx) ? Math.floor(Math.random() * levels) : lastvtx;

        let vtx = start;
        let ttx: number = NaN;

        // Keep track of visited edges and vertices;
        const A: number[][] = Array(levels).fill(0).map(_ => Array(levels).fill(0));
        const visited = Array(levels).fill(false);
        visited[vtx] = true;

        // Backward random walk until all nodes visited.
        while (!visited.every(x => x)) {

            const tmp: [number, number][] = [];
            // Enumerate incoming edges with unvisited vertices.
            for (let itx = 0; itx < levels; itx++) {
                if (!visited[itx]) {
                    tmp.push([itx, vtx]);
                }
            }

            // Select a random edge from those coming from the univisited neighbors.
            [vtx, ttx] = tmp[Math.floor(Math.random() * tmp.length)]!;

            // Consider the incoming vertex, marking the edge as visited.
            A[vtx]![ttx] = 1;
            visited[vtx] = true;
        }
        
        // Assign random priorities [0, 1) to each edge not already visited. Visited edges have priority 1.
        let E = A.map(x => x.map(v => v ? 1 : Math.random()));

        let T = [start];
        vtx = start;

        // Repeat until every edge is traversed...
        while ((!E.every(x => x.every(y => (y > 1))))) {

            // From the current vertex, find the edge with the lowest assigned priorities.
            let min = Math.min(...E[vtx]!);
            if (min > 1) {
                break;
            }
            ttx = E[vtx]!.indexOf(min);

            // Mark the edge as traversed and do not revisit.
            E[vtx]![ttx] = Infinity;

            // Consider the next vertex after traversing the edge.
            T.push(ttx);
            vtx = ttx
        }

        // Record the last vertex so that this chain may be continued.
        lastvtx = vtx;
        sequences.push(T)
    }

    // Link the chained sequences together.
    return sequences.map((x, i) => x.slice(0, x.length - (i == (chains - 1) ? 0 : 1))).flat();
}

// Generate a truncated Kandel sequence, but ensure an equal number in each condition.
function storm_rand_kandel_trunc(levels = 5, trials = 115, start: number | undefined = undefined) {
    if ((trials % levels) > 0)
        throw Error("Number of trials is not divisible by the number of conditions.");

    const chains = Math.ceil(trials / (levels ** 2));
    const each = trials / levels;

    let seq = [];
    let tab: number[] = [];
    do {
        // Generate a random sequence and truncate to the number of trials.
        seq = storm_rand_kandel(levels, chains, start).slice(0, trials);
        tab = seq.reduce((acc, cur) => { acc[cur]++; return acc; }, Array(5).fill(0));

    // Repeat until a sequence is generated with equal numbers of each condition.
    } while (!tab.every(x => x == each))

    return seq;
}

export { storm_rand_kandel, storm_rand_kandel_trunc };
