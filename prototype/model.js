"use strict";
// Abstract, fictional state machine; not a firmware or security implementation.
const RELIVE = (function modelFactory(){
 const clone=x=>JSON.parse(JSON.stringify(x));
 const devices=()=>[
 {id:"board",name:"Motherboard",revision:"2.0",version:1,recovery:true,baseline:true},
 {id:"ssd",name:"NVMe SSD",revision:"1.1",version:1,recovery:true,baseline:true},
 {id:"gpu",name:"GPU (legacy)",revision:"1.0",version:1,recovery:false,baseline:true}];
 const packages=()=>[{id:"board",revision:"2.0",version:2,trusted:true},{id:"ssd",revision:"1.1",version:2,trusted:true}];
 function initial(online=false){return{phase:"post",online,devices:devices(),pending:null,log:[],booted:false};}
 function transition(state,event){
  const s=clone(state), log=m=>s.log.push(m), reject=m=>{log("REJECT: "+m);return s;};
  if(event.type==="reset")return initial(s.online);
  if(s.phase==="booted")return reject("already handed off");
  switch(event.type){
   case "network":s.online=!!event.online;return s;
   case "discover":if(s.phase!=="post")return reject("wrong phase");s.phase="ready";log("Local discovery complete");return s;
   case "scan":if(s.phase!=="ready")return reject("wrong phase");if(!s.online&&event.source!=="local")return reject("offline; use local package");log(event.source==="local"?"Local package catalog loaded":"Simulated remote catalog loaded");return s;
   case "stage":{
    if(s.phase!=="ready"||s.pending)return reject("maintenance busy");
    if(event.source!=="local"&&event.source!=="remote")return reject("unknown package source");
    if(event.source==="remote"&&!s.online)return reject("offline");
    const p=event.package||{},d=s.devices.find(x=>x.id===p.id);
    if(!d||p.revision!==d.revision)return reject("target/revision mismatch");
    if(p.trusted!==true)return reject("untrusted package (modeled)");
    if(!Number.isSafeInteger(p.version)||p.version<=d.version)return reject("invalid or non-increasing version");
    if(!d.recovery)return reject("no supported recovery");
    if(event.approved!==true)return reject("owner approval required");
    s.pending={id:d.id,previous:d.version,next:p.version};s.phase="staged";log("Staged inactive image; active version unchanged");return s;
   }
   case "power_loss":if(s.phase!=="staged")return reject("no staged update");s.pending=null;s.phase="post";log("Interrupted write: previous active image preserved (modeled)");return s;
   case "activate":{
    if(s.phase!=="staged"||!s.pending)return reject("no staged update");
    const p=s.pending,d=s.devices.find(x=>x.id===p.id);
    if(event.selfTest===true){d.version=p.next;log("Activation successful (modeled)");}
    else{d.version=p.previous;log("Activation failed: previous image restored (modeled)");}
    s.pending=null;s.phase="ready";return s;
   }
   case "boot":if(s.phase!=="ready"||s.pending)return reject("maintenance pending or discovery incomplete");if(!s.devices.every(d=>d.baseline))return reject("local baseline missing");s.phase="booted";s.booted=true;log("OS handoff; network not consulted");return s;
   default:return reject("unknown event");
  }
 }
 return{initial,transition,packages};
})();
if(typeof module!=="undefined") module.exports=RELIVE;
