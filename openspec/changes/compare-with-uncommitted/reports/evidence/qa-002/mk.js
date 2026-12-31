const L = require("./lib");
const r = L.repo("p4");
const body = (i, v) => Array.from({ length: 30 }, (_, k) => `file ${i} line ${k} v${v}`).join("\n") + "\n";
for (let i = 0; i < 5000; i++) r.write(`d${i % 50}/f${i}.txt`, body(i, 0));
r.commit("Oldest one");
for (let c = 1; c <= 35; c++) { for (let i = (c - 1) * 100; i < c * 100; i++) r.write(`d${i % 50}/f${i}.txt`, body(i, c)); r.commit("Commit " + c); }
r.write("live.txt", "0\n");
console.log("made");
