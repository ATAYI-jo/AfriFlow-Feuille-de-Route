const assert=require('node:assert/strict');
const fs=require('node:fs');
const crypto=require('node:crypto');
const meetings=fs.readFileSync('modules/collaboration/meetings.js','utf8');
const visio=fs.readFileSync('modules/collaboration/visio.js','utf8');
const html=fs.readFileSync('index.html','utf8');

// Absents stay visible, but outside the connected-participant grid.
assert.match(visio,/id="am-presence"/);
assert.match(visio,/am-absent-chip/);
assert.match(visio,/présent.*absent/s);
assert.doesNotMatch(visio,/tile\.className="am-absent"/);
// Only one primary screen share; additional shares are miniatures.
assert.match(visio,/am-share-primary/);
assert.match(visio,/am-share-mini/);
// Honest card states, complete meeting pagination and escaped duration.
assert.match(meetings,/Chargement des réunions/);
assert.match(meetings,/Réunions indisponibles/);
assert.match(meetings,/async function readMeetings/);
assert.doesNotMatch(meetings,/\.limit\(300\)/);
assert.match(meetings,/esc\(durationLabel\(m\)\)/);
assert.doesNotMatch(meetings,/\+m\.dur\+' min/);
// Pointage can be closed and times out instead of trapping the user.
assert.match(meetings,/Fermer l’attente/);
assert.match(meetings,/25000/);
assert.match(meetings,/aria-modal/);
// Meeting type can switch before start and is locked afterwards.
assert.match(meetings,/Changer le type de réunion/);
assert.match(meetings,/Verrouillé : la réunion a déjà commencé/);
assert.match(meetings,/modeChangedAt/);
// Visio is lazy-loaded with a content-hash version, not loaded for every visitor.
assert.doesNotMatch(html,/modules\/collaboration\/visio\.js\?v=/);
const version=meetings.match(/visio\.js\?v=([a-f0-9]{16})/)?.[1];
assert.equal(version,crypto.createHash('sha256').update(visio).digest('hex').slice(0,16));
console.log('AfriMeet improvements verified.');
// iPhone: minimal direct capture on iOS 27, image presentation fallback below it.
assert.match(visio,/getDisplayMedia\(\{video:true\}\)/);
assert.match(visio,/Présenter un contenu/);
assert.match(visio,/canvas\.captureStream\(fps\)/);
assert.match(fs.readFileSync('_headers','utf8'),/display-capture=\(self\)/);
// Older iOS honest presentation fallback: AfriFlow view, image, video, PDF/text.
assert.match(visio,/Présenter un contenu/);
assert.match(visio,/Vue AfriFlow actuelle/);
assert.match(visio,/Ce n’est pas tout l’écran du téléphone/);
assert.match(visio,/presentVideo/);
assert.match(visio,/presentPdf/);
assert.match(visio,/presentText/);
assert.match(visio,/foreignObject/);
assert.match(visio,/canvas\.captureStream\(fps\)/);
