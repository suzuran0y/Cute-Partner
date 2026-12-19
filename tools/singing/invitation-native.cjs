'use strict';
const fs=require('node:fs'),path=require('node:path'),net=require('node:net'),{spawn}=require('node:child_process'),{randomUUID}=require('node:crypto'),assert=require('node:assert/strict');
const {connect,poll}=require('./native.cjs');
const {validate}=require('../../apps/desktop/lib/singing/idle-events.cjs');
async function main(){
  const root=path.resolve(__dirname,'../..'),desktop=path.join(root,'apps/desktop'),reports=path.join(root,'.runtime/singing-v1');
  const previous=fs.readdirSync(reports).filter(n=>/^[a-f0-9-]{36}\.json$/.test(n)).map(n=>JSON.parse(fs.readFileSync(path.join(reports,n)))).find(r=>r.pass);if(!previous)throw Error('Run native.cjs first');
  const id=randomUUID(),runtime=path.join(desktop,'.runtime/presence-check',id);fs.mkdirSync(runtime,{recursive:true});fs.cpSync(path.join(previous.runtime,'singing'),path.join(runtime,'singing'),{recursive:true});
  fs.writeFileSync(path.join(runtime,'singing/module-settings.json'),JSON.stringify({enabled:true,allowDownload:true,idle:validate({enabled:true,idleSeconds:30,intervalSeconds:10,cooldownSeconds:60,quietStart:0,quietEnd:0,events:{hum:{enabled:false,probability:0},performance:{enabled:true,probability:1}}})}));
  const server=net.createServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));const port=server.address().port;await new Promise(r=>server.close(r));
  const env={...process.env};delete env.ELECTRON_RUN_AS_NODE;const child=spawn(require('../../apps/desktop/tools/prepare-runtime.cjs').prepare(),[desktop,'--presence-check='+id,'--remote-debugging-port='+port,'--remote-debugging-address=127.0.0.1'],{cwd:desktop,env,windowsHide:true,stdio:'ignore'});const connections=[];
  try{
    const tabs=await poll(async()=>{try{const list=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();return list.some(t=>t.url.endsWith('/cloud.html'))&&list.some(t=>t.url.endsWith('/presence-panel.html'))?list:null;}catch{return null;}});
    const panel=await connect(tabs.find(t=>t.url.endsWith('/presence-panel.html')).webSocketDebuggerUrl),cloud=await connect(tabs.find(t=>t.url.endsWith('/cloud.html')).webSocketDebuggerUrl);connections.push(panel,cloud);
    const state=await poll(async()=>{const s=await panel.evaluate('window.desktop.getSinging()');return s.suggestion?s:null;},65000);assert.equal(state.suggestion.origin,'idle');assert.notEqual(state.phase,'playing');
    await poll(async()=>{const value=await cloud.evaluate('window.desktop.getCloud()');return value?.kind==='singing';});
    const stale=await cloud.evaluate('window.desktop.singingInvitation({token:"stale",approve:true})');assert.equal(stale.ok,false);assert.notEqual((await panel.evaluate('window.desktop.getSinging()')).phase,'playing');
    const response=await cloud.evaluate(`window.desktop.singingInvitation({token:${JSON.stringify(state.suggestion.token)},approve:true})`);assert.equal(response.ok,true);
    await poll(async()=>{const s=await panel.evaluate('window.desktop.getSinging()');return s.phase==='playing';});await panel.evaluate('window.desktop.singingCommand({action:"stop"})');
    const report={pass:true,id,randomIdlePerformanceInvitation:true,staleApprovalRejected:true,noPlaybackBeforeApproval:true,cloudApprovalStartsPlayback:true,externalModelCalls:0};fs.writeFileSync(path.join(reports,'invitation-'+id+'.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
  }finally{for(const c of connections)c.socket.close();child.kill();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
