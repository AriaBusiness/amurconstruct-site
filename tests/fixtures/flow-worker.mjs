import { parentPort, workerData } from 'node:worker_threads'
import { complexes } from '../../src/data/renovation.js'
import { problems } from './flow.mjs'
const { part, of } = workerData, out = []
let n = 0
for (const p of complexes) for (let k = 0; k < p.vs.length; k++) if (n++ % of === part) for (let s = 0; s < 3; s++) out.push({ key: `${p.id}/${k}`, n: p.n, style: s, ...problems(p, k, s) })
parentPort.postMessage(out)
