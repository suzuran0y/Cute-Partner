'use strict';
const fs = require('node:fs');

function readPerformance(file) {
  try {
    const sidecar = file+'.performance.json';
    if (fs.statSync(sidecar).size>1_600_000) return null;
    const signal = JSON.parse(fs.readFileSync(sidecar,'utf8'));
    for (const envelope of [signal.vocal,signal.backing]) {
      if (envelope===null) continue;
      if (!Array.isArray(envelope?.values)||envelope.values.length>31000||
        !Number.isFinite(envelope.duration)||envelope.step!==.02||!Number.isFinite(envelope.reference)||
        !envelope.values.every(value=>Number.isFinite(value)&&value>=0&&value<=1)) return null;
    }
    if(signal.pitch!=null&&(
      signal.pitch.step!==.04||!Array.isArray(signal.pitch.values)||signal.pitch.values.length>15100||
      !signal.pitch.values.every(value=>Number.isFinite(value)&&value>=0&&value<=1)))delete signal.pitch;
    return signal;
  } catch { return null; }
}

function wavSamples(bytes) {
  if (bytes.toString('ascii',0,4)!=='RIFF'||bytes.toString('ascii',8,12)!=='WAVE') return null;
  let format, data;
  for(let offset=12;offset+8<=bytes.length;){
    const size=bytes.readUInt32LE(offset+4),start=offset+8;
    if(start+size>bytes.length)return null;
    const tag=bytes.toString('ascii',offset,offset+4);
    if(tag==='fmt '&&size>=16)format={type:bytes.readUInt16LE(start),channels:bytes.readUInt16LE(start+2),rate:bytes.readUInt32LE(start+4),bits:bytes.readUInt16LE(start+14)};
    if(tag==='data')data=bytes.subarray(start,start+size);
    offset=start+size+(size%2);
  }
  if(!format||!data||![1,2].includes(format.channels)||!((format.type===1&&format.bits===16)||(format.type===3&&format.bits===32)))return null;
  const stride=format.bits/8;
  return {...format,frames:Math.floor(data.length/(stride*format.channels)),sample(frame,channel){
    const index=(frame*format.channels+channel)*stride;
    if(index<0||index+stride>data.length)return 0;
    return stride===4?data.readFloatLE(index):data.readInt16LE(index)/32768;
  }};
}

function envelope(values, duration) {
  const audible=values.filter(value=>value>.0025).sort((a,b)=>a-b);
  return {values,step:.02,duration,reference:Math.max(.025,audible[Math.floor((audible.length-1)*.85)]||0)};
}

// Existing separated versions are recoverable because the original mix adds a centered voice to a known backing track.
function recoverSeparated(mixedBytes, backingFile, sourceStart, backingGain) {
  try {
    const mix=wavSamples(mixedBytes), backing=wavSamples(fs.readFileSync(backingFile));
    if(!mix||!backing||mix.rate!==backing.rate||mix.rate!==24000||mix.channels!==2||backing.channels!==2)return null;
    const vocal=[], music=[], step=mix.rate*.02, first=Math.round(sourceStart*mix.rate);
    const limit=sample=>Math.max(-.9999,Math.min(.9999,sample*backingGain));
    for(let start=0;start<mix.frames;start+=step){
      const end=Math.min(mix.frames,start+step);let voiceEnergy=0,musicEnergy=0;
      for(let i=start;i<end;i++){
        const left=limit(backing.sample(first+i,0)), right=limit(backing.sample(first+i,1));
        const voice=(mix.sample(i,0)+mix.sample(i,1)-left-right)/2;
        voiceEnergy+=voice*voice;musicEnergy+=(left*left+right*right)/2;
      }
      vocal.push(Math.sqrt(voiceEnergy/(end-start)));music.push(Math.sqrt(musicEnergy/(end-start)));
    }
    return {vocal:envelope(vocal,mix.frames/mix.rate),backing:envelope(music,mix.frames/mix.rate)};
  } catch { return null; }
}

module.exports={readPerformance,recoverSeparated};
