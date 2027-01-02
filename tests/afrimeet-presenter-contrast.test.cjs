const fs=require('fs'),assert=require('assert');
const v=fs.readFileSync('modules/collaboration/visio.js','utf8');
assert(v.includes('#am-present-sheet button{min-height:44px;background:#eef5f0;color:#10251c'));
assert(v.includes(':host([data-am-theme="dark"]) #am-presenter button,:host([data-am-theme="dark"]) #am-present-sheet button{background:#2a3d35;color:#f4faf5'));
assert(v.includes('#am-present-sheet button small{color:inherit'));
console.log('presenter contrast ok');
