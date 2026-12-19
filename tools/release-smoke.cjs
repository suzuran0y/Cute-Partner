'use strict';
// Two local Windows builds, unique data roots and no calls to a chat model.
// node tools/release-smoke.cjs <1.0.1 build dir> <1.1.0 build dir> <results dir>
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {spawn}=require('node:child_process'),assert=require('node:assert/strict');
const {createInstaller}=require('../integrations/harness/installer.cjs');
const {createRequire}=require('node:module');
const {_electron}=createRequire(path.resolve(process.env.DESKTOP_HOST_NODE_MODULES||'node_modules','release-check.cjs'))('playwright');
const [prior,candidate,output]=process.argv.slice(2).map(s=>path.resolve(s));
const id='rc-'+crypto.randomBytes(5).toString('hex'),scratch=path.join(output,id);
const fixture='Upgrade-'+id.slice(-8),book=path.join(scratch,'fixture.cpbackup');
const report={checks:[],networkModelCalls:0};
const hash=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
function passed(name){report.checks.push(name);fs.writeFileSync(path.join(scratch,'results.json'),JSON.stringify(report,null,2)+'\n');console.log('PASS',name)}
async function install(directory,expected,home){
 const release=JSON.parse(fs.readFileSync(path.join(directory,'release.json'),'utf8'));
 assert.equal(release.version,expected);
 const file=path.join(directory,path.basename(release.url));
 assert.equal(fs.statSync(file).size,release.bytes);assert.equal(hash(file),release.sha256);
 const installer=createInstaller({home,release,run:(exe,args,opts)=>{
   assert.equal(exe,'powershell.exe');
   return spawn(exe,[...args,'-LocalArchive',file],{...opts,stdio:['ignore','ignore','inherit']});
 }});
 assert.equal((await installer.install()).installed,false);
 const app=await installer.install({confirm:true});
 assert.equal(installer.installed(),app.root);
 assert((await installer.install({confirm:true})).alreadyInstalled);
 const root=app.root;
 assert(!fs.existsSync(path.join(root,'apps/desktop/.runtime')));
 assert(!fs.existsSync(path.join(root,'.git')));
 for(const row of require(path.join(root,'tools/release-resources.json')).files){
   assert.equal(hash(path.join(root,row.path)),row.sha256,row.path);
 }
 if(expected==='1.1.0'){
   for(const f of require(path.join(root,'apps/desktop/lib/runtime-assets.cjs')).readPack().files){
     assert(fs.existsSync(path.join(root,'characters/default',f)),f);
   }
   assert(fs.existsSync(path.join(root,'Start-Cute-Partner.cmd')));
   assert.deepEqual(fs.readdirSync(path.join(root,'characters/default/model'),{recursive:true}).filter(f=>f.endsWith('.moc3')).map(f=>path.basename(f)),['head-v3.moc3']);
   for(const file of ['lib/singing/service.cjs','ui/singing-player.js','optional-modules/singing/conversion/worker.py',
    'optional-modules/singing/conversion/separate.py','optional-modules/singing/install-separation.ps1']){
     assert(fs.existsSync(path.join(root,'apps/desktop',file)),file);
   }
 }
 passed('SHA and installer '+expected+' '+path.basename(home));
 return root;
}
async function open(root,label,run){
 const desktop=path.join(root,'apps/desktop');
 // Use the packaged startup helper, including its verified local runtime cache.
 const exe=require(path.join(desktop,'tools/prepare-runtime.cjs')).prepare();
 const env={...process.env};delete env.ELECTRON_RUN_AS_NODE;delete env.NODE_PATH;
 const app=await _electron.launch({executablePath:exe,args:[desktop,'--presence-check='+id,'--mute-audio'],cwd:desktop,env,timeout:45000});
 const panel=await app.firstWindow(),errors=[];
 try{
   await panel.waitForURL('**/presence-panel.html');
   for(const win of app.windows())win.on('pageerror',e=>errors.push(e.message));
   await panel.waitForFunction(async()=>!!window.desktop&&(await window.desktop.getPresence()).ready,null,{timeout:35000});
   const get=async name=>{
     for(let i=0;i<200;i++){
       const win=app.windows().find(w=>w.url().endsWith('/'+name+'.html'));
       if(win)return win;
       await panel.waitForTimeout(100);
     }
     throw Error('Missing window '+name);
   };
   const pet=await get('presence');
   await pet.waitForFunction(()=>window.presenceDebug?.state.frames>5);
   const info=await panel.evaluate(()=>window.desktop.getPresence());
   if(info.characterVariant==='b-r01'){
     await panel.waitForTimeout(900);
     const shown=await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().filter(w=>w.isVisible()).map(w=>new URL(w.webContents.getURL()).pathname));
     assert.deepEqual(shown,['/presence.html']);
     await pet.evaluate(()=>window.desktop.showPanel());
     await panel.waitForFunction(()=>!document.hidden);
   }
   await run({panel,app,info,pet,get});
   assert.deepEqual(errors,[]);passed(label);
 }finally{if(app.process().exitCode===null)await app.close().catch(()=>{})}
}
async function main(){
 fs.mkdirSync(scratch,{recursive:true});
 const home=path.join(scratch,'升级测试'),old=await install(prior,'1.0.1',home);
 const profile=path.join(old,'apps/desktop/.runtime/presence-check',id);
 fs.mkdirSync(profile,{recursive:true});
 fs.writeFileSync(path.join(profile,'companion-settings.json'),JSON.stringify({communicationMode:'text',voiceAutoSend:false,persona:fixture,voiceShortcut:'F8',shortcutVersion:2}));
 await open(old,'1.0.1 export',async({panel,app,get})=>{
   const reader=await get('reader');
   const d=await reader.evaluate(name=>window.desktop.createDrawer({name}),fixture);assert(d.ok,d.error);
   assert(await (await get('debug')).evaluate(()=>window.desktop.setScale(.83)));
   await app.evaluate(({dialog},file)=>{dialog.showSaveDialog=async()=>({canceled:false,filePath:file})},book);
   const r=await panel.evaluate(()=>window.desktop.dataCommand({action:'export'}));assert(r.ok,r.error);
   assert(fs.statSync(book).size>0);
 });
 const source=hash(book);
 const fresh=await install(candidate,'1.1.0',path.join(scratch,'fresh'));
 await open(fresh,'clean B-r01 and optional singing panel',async({panel,info,pet})=>{
   assert.equal(info.characterVariant,'b-r01');assert.equal(info.parameters,19);assert.equal(info.textures,1);
   await panel.locator('[data-page="actions"]').click();
   assert.equal(await panel.locator('#character-variant, #character-apply').count(),0);
   await panel.locator('[data-page="singing"]').click();
   await panel.locator('#sing-train-open').waitFor({state:'attached'});
   const s=await panel.evaluate(()=>window.desktop.getSinging());
   assert.equal(s.settings.enabled,false);assert.equal(s.songs.length,0);
   await pet.screenshot({path:path.join(scratch,'first-run.png'),omitBackground:true});
 });
 const upgrade=await install(candidate,'1.1.0',home);
 assert.notEqual(upgrade,old);
 assert(fs.existsSync(path.join(old,'characters/default/model/character.moc3')));
 assert(!fs.existsSync(path.join(upgrade,'characters/default/model/character.moc3')));
 passed('original model kept only in prior installation, B-r01 only in 1.1.0');
 await open(upgrade,'1.1.0 import and restart request',async({panel,app})=>{
   await app.evaluate(({dialog,app},f)=>{dialog.showOpenDialog=async()=>({canceled:false,filePaths:[f]});app.relaunch=()=>{globalThis.requested=true}},book);
   const p=await panel.evaluate(()=>window.desktop.dataCommand({action:'import'}));assert(p.ok,p.error);
   assert.equal(p.value.kind,'import');
   const result=await panel.evaluate(token=>window.desktop.dataCommand({action:'commit',token,confirmation:'载入备份'}),p.value.token);
   assert(result.ok,result.error);assert(result.value.restartRequired);
   // Restart explicitly in the same isolated profile instead of detaching a process.
 });
 await open(upgrade,'restart restored scale, mode, shortcut, persona and SQLite drawer',async({info,panel,get})=>{
   const s=await panel.evaluate(()=>window.desktop.getSettings());
   assert.equal(s.persona,fixture);assert.equal(s.communicationMode,'text');assert.equal(s.voiceAutoSend,false);
   assert.equal(s.voiceShortcut,'F8');assert.equal(info.scale,.83);assert.equal(info.characterVariant,'b-r01');
   const reader=await get('reader');
   assert(await reader.evaluate(name=>window.desktop.getDrawers().then(r=>JSON.stringify(r).includes(name)),fixture));
 });
 assert.equal(hash(book),source);
 assert(fs.existsSync(path.join(profile,'memory/memory.sqlite')));
 passed('original installation and exported backup retained');
 console.log(path.join(scratch,'results.json'));
}
main().catch(e=>{console.error(e.message,e.stack?.split('\n').slice(1,4).join('\n'));process.exitCode=1});
