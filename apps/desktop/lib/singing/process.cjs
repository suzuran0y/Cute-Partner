'use strict';
const {spawn}=require('node:child_process');
function run(exe,args,signal,onProgress){return new Promise((resolve,reject)=>{
  signal.throwIfAborted();let stderr='',stdout='',launchError;
  const child=spawn(exe,args,{windowsHide:true,stdio:['ignore','pipe','pipe'],env:{...process.env,PYTHONUTF8:'1',PYTHONIOENCODING:'utf-8',HF_HUB_OFFLINE:'1',TRANSFORMERS_OFFLINE:'1'}});
  const abort=()=>child.kill();signal.addEventListener('abort',abort,{once:true});
  const timeout=setTimeout(()=>{launchError=Error('音频处理超时。');child.kill();},1800000);
  child.stderr.on('data',v=>stderr=(stderr+v).slice(-12000));
  child.stdout.on('data',v=>{stdout+=v.toString();let index;while((index=stdout.indexOf('\n'))>=0){const line=stdout.slice(0,index);stdout=stdout.slice(index+1);try{onProgress?.(JSON.parse(line));}catch{}}});
  child.on('error',error=>{launchError=error;});
  child.on('close',code=>{clearTimeout(timeout);signal.removeEventListener('abort',abort);if(signal.aborted)return reject(signal.reason);if(code===0&&!launchError)return resolve();const error=Error(launchError?.code==='ENOENT'?'音频组件未安装：'+exe:launchError?.message||'音频处理失败，请查看唱歌日志。');error.details=stderr;reject(error);});
});}
module.exports={run};
