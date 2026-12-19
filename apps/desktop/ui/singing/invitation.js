(() => {
  const host=window.desktop;
  const box=document.createElement('div');box.className='input-actions';box.hidden=true;
  const approve=document.createElement('button'),dismiss=document.createElement('button'),notice=document.createElement('p');
  approve.textContent='好呀';dismiss.textContent='这次先不唱';box.append(approve,dismiss,notice);document.getElementById('cloud-flow').append(box);
  let token;
  host.onCloud(value=>{box.hidden=value?.kind!=='singing';token=value?.kind==='singing'?value.id.slice('singing:'.length):null;notice.textContent='';});
  async function answer(value){if(!token)return;const result=await host.singingInvitation({token,approve:value});if(!result.ok)notice.textContent=result.error;}
  approve.onclick=()=>answer(true);dismiss.onclick=()=>answer(false);
})();
