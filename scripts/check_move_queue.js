// Self-check for the map move queue in app.js (moveMap / fitTo). Run: node scripts/check_move_queue.js
// It runs the real block from app.js against a fake map, so a change to the queue is tested as written.
const assert = require("assert");
const src = require("fs").readFileSync(require("path").join(__dirname, "..", "app.js"), "utf8");
const block = src.slice(src.indexOf("let moving = 0"), src.indexOf('map.on("moveend", () => moving && moveDone());') + 46);
assert(block.startsWith("let moving") && block.endsWith("moveDone());"), "move queue block not found in app.js");

const calls = [], ends = [];
const map = { on: (e, f) => e === "moveend" && ends.push(f), setView: (c) => calls.push(c), fitBounds: (b) => calls.push(b) };
const end = () => ends.forEach((f) => f());
const { fitTo, viewTo } = new Function("map", "reduced", `${block}; return { fitTo, viewTo };`)(map, false);

// A move started while one runs waits; only the latest waiting move is kept.
fitTo("a"); fitTo("b"); viewTo("c", 9);
assert.deepStrictEqual(calls, ["a"]);
end(); // "a" finished: "c" starts, "b" was replaced
assert.deepStrictEqual(calls, ["a", "c"]);
end(); // "c" finished, nothing waits: the next move starts at once
fitTo("d");
assert.deepStrictEqual(calls, ["a", "c", "d"]);
end();

// A move to the current view ends inside the call (Leaflet fires moveend at once): it must not block the next one.
map.fitBounds = (b) => { calls.push(b); end(); };
fitTo("e"); fitTo("f");
assert.deepStrictEqual(calls.slice(-2), ["e", "f"]);

console.log("move queue: ok");
