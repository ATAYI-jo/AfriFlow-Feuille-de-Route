const assert=require('node:assert/strict');
const fs=require('node:fs');
const css=fs.readFileSync('afriflow-contrast-fix.css','utf8');
const snow=fs.readFileSync('afriflow-snow.js','utf8');
// Phone sidebar: first tap navigates; hover must not consume it on touch.
assert.match(css,/#side button \{touch-action: manipulation;\}/);
assert.match(css,/@media \(hover: none\)/);
assert.match(css,/#side \.nv:hover \{background: transparent !important;\}/);
// Brushing snow off a button with a short press must not swallow its click.
assert.match(snow,/Math\.hypot\(p\.x-stroke\.start\.x,p\.y-stroke\.start\.y\)>=28/);
console.log('sidebar-first-tap ok');
