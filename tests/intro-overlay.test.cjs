// The professional-address verification and first-use screens must never
// interrupt the opening video: verification runs silently behind it and
// any screen appears only after the intro ends.
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const account = fs.readFileSync(path.join(root, 'modules/auth/account-management.js'), 'utf8');
const firstUse = fs.readFileSync(path.join(root, 'afriflow-first-use.js'), 'utf8');
const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
let failures = 0;
function check(name, ok) { console.log((ok ? 'ok' : 'FAIL') + ' - ' + name); if (!ok) failures++; }

check('introPlaying detects the playing intro', account.includes('function introPlaying()') && account.includes('af-intro-finished'));
check('afterIntro waits for intro-finish event', account.includes('afriflow:intro-finish') && account.includes('function afterIntro()'));
check('check() no longer renders the verification screen immediately',
  !/request\.checking=true;[^}]*?renderCheck\(request,false\);\s*\n\s*if\(!sb/.test(account));
check('verification screen only after intro if still checking',
  account.includes('introGate.then(()=>{if(request.checking&&!request.decided'));
check('activation screen waits for intro (both paths)',
  (account.match(/request\.decided=true;await introGate;if\(current\(run,account,sb\)\)render\(/g) || []).length === 2);
check('failed verification screen waits for intro',
  account.includes('await introGate;if(current(run,account,sb))renderCheck(request,true)'));
check('existing address still settles silently', account.includes('existingPrefix') && account.includes('settle(run,true)'));
check('first-use modal waits for intro end',
  firstUse.includes('waitingIntro') && firstUse.includes("afriflow:intro-finish"));
check('index loads account-management with a cache hash',
  /account-management\.js\?v=[0-9a-f]{16}/.test(index));
check('index loads first-use with a cache hash',
  /afriflow-first-use\.js\?v=[0-9a-f]{16}/.test(index));

if (failures) { console.error(failures + ' failure(s)'); process.exit(1); }
console.log('intro-overlay: all checks passed');
