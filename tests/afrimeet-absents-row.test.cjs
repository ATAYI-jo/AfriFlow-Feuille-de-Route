const fs=require("fs"),assert=require("assert");
const v=fs.readFileSync("modules/collaboration/visio.js","utf8");
assert(v.includes("ONE horizontally scrolling line"));
assert(/\.am-presence-row\{flex-wrap:nowrap;overflow-x:auto;overflow-y:hidden/.test(v));
assert(/\.am-absent-chip\{display:flex;flex:none;width:auto;max-width:230px/.test(v));
assert(v.includes("prevScroll"));
assert(v.includes("am-presence-detail"));
console.log("afrimeet-absents-row OK");
