const source=require("node:fs").readFileSync("modules/collaboration/meetings.js","utf8");
const check=require("node:assert/strict");
const test=require("node:test");
const setup=new Function("window","mark","toast",`
const joining=new Set(),me=()=>"member",SB=()=>true,fh=()=>"",setTimeout=f=>f();
const paintPointageAvatar=()=>{},drawCard=()=>{};
const pointageScreen=()=>({querySelector:()=>({append(){},remove(){},focus(){}}),classList:{add(){},remove(){}},remove(){}});const document={createElement:()=>({style:{},append(){}})};
${source.slice(source.indexOf("function okUrl"),source.indexOf("function uid"))}
${source.slice(source.indexOf("async function joinMeeting"),source.indexOf("async function mark("))}
return joinMeeting;`);
for(const [mode,link,expected] of [
  ["visio","","internal"],["audio","","internal"],["onsite","","stamp"],
  ["teams","https://teams.microsoft.com/l/example","native"],
  [undefined,"https://teams.live.com/meet/123","native"],
  ["meet","https://meet.google.com/abc-defg-hij","browser"],
  ["zoom","https://us02web.zoom.us/j/123","browser"],
  ["meet","https://meet.google.com.example.org/test",null],
  ["zoom","https://zoom.us@example.com/j/123",null],
  ["teams","https://meet.google.com/test",null],
  ["audio","https://teams.live.com/test",null],
  ["visio","denied",null],["unknown","",null]
])test(String(mode)+" "+link,async()=>{
  const calls=[];
  const join=setup({
    AfriVisio:{open:()=>calls.push("internal")},
    location:{assign:()=>calls.push("browser")},
    AfriFlowNative:{openTeams:()=>{calls.push("native");return {ok:true}}}
  },async()=>{if(link==="denied")throw Error("Non invité");return {meeting:{mode,link},record:{at:1}}},()=>calls.push("stamp"));
  const result=await join("mabcdef");
  check.equal(result.ok,!!expected);
  check.equal(calls.join(","),expected||"");
});
