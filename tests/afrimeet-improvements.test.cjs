const assert=require('node:assert/strict');
const fs=require('node:fs');
const crypto=require('node:crypto');
const meetings=fs.readFileSync('modules/collaboration/meetings.js','utf8');
const visio=fs.readFileSync('modules/collaboration/visio.js','utf8');
const html=fs.readFileSync('index.html','utf8');

// Absents stay visible, but outside the connected-participant grid.
assert.match(visio,/id="am-presence"/);
assert.match(visio,/am-absent-chip/);
// Absent detail is a full-width panel below the scrolling row, not inline
// inside it (inline landed off-screen right on phones: tap looked dead).
assert.match(visio,/am-presence-row/);
assert.match(visio,/touchez un absent/);
assert.match(visio,/Détail ▾/);
// Photo 08:19: two-row chip grid, round avatar restored, full name wraps,
// Masquer on its own visible row, compact detail, single tile keeps ratio.
assert.match(visio,/\.am-absent-chip\{display:grid;grid-template-columns:40px minmax\(0,1fr\) auto/);
assert.match(visio,/#am-presence \.am-chip-face\{grid-row:1\/3;width:40px;height:40px;border-radius:50%/);
assert.match(visio,/\.am-chip-name\{grid-column:2;grid-row:1;white-space:normal/);
assert.match(visio,/\.am-chip-more\{grid-column:3;grid-row:2/);
assert.match(visio,/\.am-presence-row\{overflow:visible\}/);
assert.match(visio,/section\[data-columns="1"\]\{grid-auto-rows:auto;align-content:start\}/);
assert.match(visio,/strip\.replaceChildren\(row,\.\.\.\(detail\?\[detail\]:\[\]\)\)/);
assert.match(visio,/detail\.scrollIntoView/);
// Contrast pass: near-solid text surfaces, deep ink in light theme,
// absence word no longer fades out.
assert.match(visio,/--am-ink:#10251c/);
assert.match(visio,/--am-glass-fill:#fffffff2/);
assert.match(visio,/am-absence-status\[data-state="absent"\]\{animation:none;opacity:1\}/);
assert.match(visio,/aside input::placeholder,#poll input::placeholder\{color:#3d5548;opacity:1\}/);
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
// Countdown stays visible for invitees: meetings read is decoupled from
// attendance/pointage failures, countdown ticks in card and list alike.
assert.match(meetings,/Promise\.allSettled\(\[\s*readMeetings\(\)/);
assert.match(meetings,/data-countdown-start/);
assert.match(meetings,/querySelectorAll\("\[data-countdown-start\]"\)/);
assert.match(meetings,/Number\(m\.start\)>Date\.now\(\)\?countdownMarkup/);
assert.doesNotMatch(meetings,/id="mtDigit/);
// Approved members see meetings + countdown even outside the frozen invitee
// list (professional mailbox vs personal login); check-in stays invitee-gated
// with the verified professional alias accepted server-side.
assert.match(meetings,/function isApprovedMember\(\)/);
assert.match(meetings,/visibleMeeting\(m\)\{return isAdmin\(\)\|\|isCens\(\)\|\|isApprovedMember\(\)/);
assert.match(meetings,/invited\(m,professionalEmail\(\)\)/);
const approvedVisibility=fs.readFileSync('supabase/migrations/20270102093000_meeting_approved_visibility.sql','utf8');
assert.match(approvedVisibility,/create policy af_meet_select/);
assert.doesNotMatch(approvedVisibility,/value->'invitees'\) @>/);
assert.match(approvedVisibility,/afrimail_accounts a/);
