"use strict";
// Abstract, fictional state machine; not a firmware or security implementation.
const RELIVE = (function modelFactory(){
 const clone=x=>JSON.parse(JSON.stringify(x));
 const devices=()=>[
 {id:"board",name:"Motherboard BIOS / UEFI",revision:"2.0",version:1,recovery:true,independentRecovery:true,baseline:true},
 {id:"ssd",name:"NVMe SSD",revision:"1.1",version:1,recovery:true,baseline:true},
 {id:"gpu",name:"GPU (legacy)",revision:"1.0",version:1,recovery:false,baseline:true}];
 const packages=()=>[{id:"board",revision:"2.0",version:2,trusted:true},{id:"ssd",revision:"1.1",version:2,trusted:true}];
 function initial(online=false){return{phase:"post",mode:"normal",online,devices:devices(),pending:null,plan:null,catalog:false,log:[],booted:false,step:0};}
 function transition(state,event){
  const s=clone(state), log=m=>s.log.push(m), reject=m=>{log("REJECT: "+m);return s;};
  if(event.type==="reset")return initial(s.online);
  if(s.phase==="booted")return reject("already handed off");
  switch(event.type){
   case "network":s.online=!!event.online;return s;
   case "enter":if(s.phase!=="post")return reject("choose a path only at startup");if(!["normal","maintenance","recovery"].includes(event.mode))return reject("unknown boot path");s.mode=event.mode;s.phase=event.mode==="normal"?"ready":event.mode==="maintenance"?"post":"recovery";s.step=event.mode==="maintenance"?1:0;log(event.mode.toUpperCase()+" path selected (simulated)");return s;
   case "discover":if(s.phase!=="post"||s.mode!=="maintenance")return reject("explicit maintenance entry required");s.phase="ready";s.step=2;log("Step 2: fictional hardware inventory discovered (simulated)");return s;
   case "report":if(s.phase!=="ready"||s.mode!=="maintenance"||s.step!==2)return reject("discover inventory first");s.step=3;log("Step 3: identity and capabilities reported; unsupported fields remain unknown or unmanaged");return s;
   case "scan":if(s.phase!=="ready"||s.mode!=="maintenance"||s.step<3)return reject("report inventory first");if(!s.online&&event.source!=="local")return reject("offline; use local package");s.catalog=true;s.step=4;log(event.source==="local"?"Step 4: local package catalog loaded (simulated)":"Step 4: remote catalog lookup completed (simulated network)");return s;
   case "check":if(s.phase!=="ready"||s.mode!=="maintenance"||!s.catalog||s.step!==4)return reject("find packages first");s.step=5;log("Step 5: exact compatibility and package dependencies checked (simulated)");return s;
   case "plan":if(s.phase!=="ready"||s.mode!=="maintenance"||!s.catalog||s.step!==5)return reject("find packages and check compatibility first");{
    const d=s.devices.find(x=>x.id===event.target);if(!d)return reject("unknown target");
    const p=packages().find(x=>x.id===d.id);s.plan={id:d.id,revision:d.revision,current:d.version,next:p?p.version:null,recovery:d.recovery};s.step=6;
    log("Step 6: update plan presented for "+d.name+"; owner approval is required (simulated)");return s;
   }
   case "stage":{
    if(s.phase!=="ready"||s.mode!=="maintenance"||s.step!==6||!s.plan||s.pending)return reject("present an update plan first");
    if(event.source!=="local"&&event.source!=="remote")return reject("unknown package source");
    if(event.source==="remote"&&!s.online)return reject("offline");
    const p=event.package||{},d=s.devices.find(x=>x.id===p.id);
    if(!d||p.id!==s.plan.id||p.revision!==d.revision)return reject("target/revision mismatch; compatibility unknown");
    if(p.trusted!==true)return reject("untrusted package (modeled)");
    if(!Number.isSafeInteger(p.version)||p.version<=d.version)return reject("invalid or non-increasing version");
    if(!d.recovery)return reject("no supported recovery");
    if(d.id==="board"&&!d.independentRecovery)return reject("no supported independent recovery");
    if(event.approved!==true)return reject("owner approval required");
    if(Array.isArray(p.dependencies)&&p.dependencies.some(dep=>!s.devices.some(dev=>dev.id===dep)))return reject("unmet package dependency");
    s.pending={id:d.id,previous:d.version,next:p.version};s.phase="staged";s.step=7;log("Step 7: owner approval recorded (simulated); candidate staged (simulated), active version unchanged");return s;
   }
   case "power_loss":if(s.phase==="platform_confirm"){s.phase="recovery_required";log("Interrupted platform activation; independent recovery required (simulated)");return s;}if(s.phase!=="staged")return reject("no staged update");s.pending=null;s.phase="recovery";s.mode="recovery";s.step=0;log("Simulated interruption. Recovery path selected; prior active image preserved (model assertion only)");return s;
   case "platform_restart":{
    if(s.phase!=="staged"||s.pending?.id!=="board")return reject("no staged platform update");
    s.phase=event.postOk===true?"platform_confirm":"recovery_required";
    log(event.postOk===true?"Candidate BIOS reached POST; confirmation pending (simulated)":"Candidate BIOS failed before POST; coordinator unavailable (simulated)");return s;
   }
   case "platform_confirm":{
    if(s.phase!=="platform_confirm"||s.pending?.id!=="board")return reject("no pending platform confirmation");
    if(event.selfTest!==true){s.phase="recovery_required";log("Platform confirmation failed; independent recovery required (simulated)");return s;}
    s.devices.find(x=>x.id==="board").version=s.pending.next;s.pending=null;s.phase="post";s.mode="normal";s.step=0;log("BIOS activation confirmed across modeled reset");return s;
   }
   case "platform_recover":{
    if(s.phase!=="recovery_required"||s.pending?.id!=="board")return reject("no pending platform recovery");
    const d=s.devices.find(x=>x.id==="board");
    if(!d.independentRecovery||event.recoveryOk!==true){s.phase="service_required";log("Independent recovery failed; service required (simulated)");return s;}
    d.version=s.pending.previous;s.pending=null;s.phase="post";s.mode="normal";s.step=0;log("Independent recovery restored previous BIOS (simulated)");return s;
   }
   case "recover":if(s.phase!=="recovery")return reject("recovery path not active");s.phase="ready";s.mode="normal";s.step=0;log("Recovery action completed (simulated); local recovery option selected");return s;
   case "activate":{
    if(s.phase!=="staged"||!s.pending)return reject("no staged update");
    const p=s.pending,d=s.devices.find(x=>x.id===p.id);
    if(p.id==="board")return reject("BIOS activation requires platform restart and confirmation");
    if(event.selfTest===true){d.version=p.next;log("Simulated activation passed its fictional self-test");}
    else{d.version=p.previous;log("Simulated activation failed; prior fictional image selected");}
    s.pending=null;s.phase="ready";s.step=7;return s;
   }
   case "boot":if(!["post","ready"].includes(s.phase)||s.pending)return reject("maintenance pending or platform unavailable");if(!s.devices.every(d=>d.baseline))return reject("local baseline missing");s.phase="booted";s.booted=true;s.step=8;log("Step 8: handoff to unmodified OS; network not consulted (simulated)");return s;
   default:return reject("unknown event");
  }
 }
 return{initial,transition,packages};
})();
if(typeof module!=="undefined") module.exports=RELIVE;
