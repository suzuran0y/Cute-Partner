(() => {
  'use strict';
  const host=window.desktop, page=document.getElementById('page-singing');
  page.innerHTML=`<section class="settings-panel singing-settings">
  <div class="food-heading"><h2>唱歌</h2><div class="sing-inline"><button id="sing-module-help-open" class="icon-button info-button" aria-label="唱歌组件说明" title="唱歌组件说明">i</button><label class="status-option"><input id="sing-enabled" type="checkbox" role="switch" aria-label="启用唱歌" disabled>启用</label></div></div>
  <dialog id="sing-module-help" class="sing-help-dialog" aria-labelledby="sing-module-help-title"><div class="food-heading"><h3 id="sing-module-help-title">唱歌组件说明</h3><button id="sing-module-help-close" aria-label="关闭组件说明">×</button></div><dl class="sing-folder-info"><dt>默认本地音乐目录</dt><dd id="sing-default-folder"></dd><dt>当前本地音乐目录</dt><dd id="sing-local-folder"></dd><dt>网易云下载目录</dt><dd id="sing-netease-folder"></dd></dl><label>网易云客户端显示的会员状态 <select id="sing-netease-vip"><option value="unknown">待确认</option><option value="yes">有 VIP</option><option value="no">无 VIP</option></select></label><p class="note"><span id="sing-membership-detail"></span> 已下载的文件可直接入库。</p><button id="sing-netease-login" type="button">登录网易云</button><p id="sing-dependencies" role="status"></p><p class="note">音频整理使用 FFmpeg，换声使用 CosyVoice3，人声分离使用 Demucs，NCM 导入使用 ncmdump。</p><button id="sing-ncmdump-open">下载 ncmdump</button></dialog>
  <p>角色音色 · <span id="sing-voice"></span></p>
  <div class="sing-motion-controls">
    <label class="status-option"><input id="sing-motion-enabled" type="checkbox" role="switch" disabled>随音乐摆动</label>
    <label class="sing-motion-strength">动作强度 <input id="sing-motion-strength" type="range" min="25" max="150" step="5" value="100" disabled><output id="sing-motion-value" for="sing-motion-strength">100%</output></label>
    <p id="sing-motion-note" class="note"></p>
  </div>
  <div id="sing-library-page"><div class="sing-library-grid"><div class="sing-card"><h3>找歌曲</h3>
  <label for="sing-source">音乐渠道</label><div class="sing-inline"><select id="sing-source" disabled><option value="netease">网易云音乐</option><option value="audius">Audius</option><option value="local">本地音乐</option></select><button id="sing-import" disabled>选择文件夹</button></div>
  <p id="sing-netease-status" class="note" role="status" hidden></p>
  <form id="sing-search-form" class="buttons"><input id="sing-search" type="search" placeholder="输入歌名" aria-label="搜索歌名" aria-describedby="sing-search-status" maxlength="120" autocomplete="off" disabled><button id="sing-search-submit" type="submit" disabled>搜索</button></form>
  <p id="sing-search-status" class="note" role="status"></p>
  <div id="sing-search-matches" hidden>
    <fieldset id="sing-search-results"><legend>搜索结果</legend><div id="sing-search-options"></div></fieldset>
  </div></div>
  <div class="sing-card"><h3>已入库</h3><p class="note">点歌播放原版，唱歌使用角色自唱版本。</p>
  <div id="sing-library" role="group" aria-label="曲库"></div>
  <div class="buttons"><button id="sing-original">点播原曲</button><button id="sing-play">唱歌</button><button id="sing-hum">哼唱</button><button id="sing-train-open">训练</button><button id="sing-remove" class="quiet-danger">删除</button></div>
  <details id="sing-removed-section" hidden><summary>已删除歌曲</summary><div id="sing-removed"></div></details>
  <dialog id="sing-remove-confirm" class="sing-help-dialog"><h3>删除曲库歌曲</h3><p id="sing-remove-title"></p><p class="note">歌曲和自唱版本会移到「已删除歌曲」，可以恢复。</p><form method="dialog" class="buttons"><button value="cancel" autofocus>取消</button><button id="sing-remove-confirmed" type="button" class="quiet-danger">删除</button></form></dialog>
  <div id="sing-suggestion" hidden><p id="sing-suggestion-title"></p><div class="buttons"><button id="sing-approve">开始</button><button id="sing-dismiss">取消</button></div></div></div></div>
  <details><summary>空闲事件设置</summary><p class="note">每次检查最多触发一种事件，未抽中则继续安静待机。表演歌唱始终先邀请你；哼唱只使用已保存的哼唱版。</p>
  <label><input id="sing-auto" type="checkbox">启用空闲随机事件</label>
  <div class="sing-grid"><label>连续空闲（秒）<input id="sing-idle" type="number" min="30" max="86400"></label><label>抽样间隔（秒）<input id="sing-interval" type="number" min="10" max="3600"></label><label>事件冷却（秒）<input id="sing-cooldown" type="number" min="60" max="86400"></label><label>安静时段起始（时）<input id="sing-quiet-start" type="number" min="0" max="23"></label><label>安静时段结束（时，相同则关闭）<input id="sing-quiet-end" type="number" min="0" max="23"></label></div>
  <div class="sing-grid"><label><input id="sing-hum-enabled" type="checkbox">小声哼唱</label><label>哼唱概率（%）<input id="sing-hum-probability" type="number" min="0" max="100" step="1"></label><label><input id="sing-performance-enabled" type="checkbox">表演邀请（需要允许）</label><label>邀请概率（%）<input id="sing-performance-probability" type="number" min="0" max="100" step="1"></label></div></details>
  <label class="status-option"><input id="sing-download-enabled" type="checkbox">允许她从网上下载选中的歌曲</label>
  <button id="sing-settings-save">保存设置</button></div>
  <div id="sing-training-page" hidden><button id="sing-back">← 返回曲库</button>
  <div class="food-heading"><h3 id="sing-training-title"></h3><button id="sing-help-open" class="icon-button info-button" aria-label="演唱参数说明" title="演唱参数说明">i</button></div>
  <dialog id="sing-help" class="sing-help-dialog" aria-labelledby="sing-help-title"><div class="food-heading"><h3 id="sing-help-title">演唱参数怎么调</h3><button id="sing-help-close" aria-label="关闭说明">×</button></div>
  <dl><dt>人声分离</dt><dd>先把主唱和伴奏分开，仅主唱换声，最后混回立体声伴奏。分离模型有时会留下原唱或分错少量背景音。</dd><dt>转调</dt><dd>从 0 开始，每次试半个到一个半音。分离开启时，转调只改变模型处理主唱的音区，输出会回到原曲调性。</dd><dt>参考引导</dt><dd>可先对比 0.7 与 0.5。数值更高不一定更像角色。</dd><dt>人声与伴奏音量</dt><dd>开启分离后分别控制两轨。人声被盖住时，可以先把伴奏降到 35%–50%，再把人声提高到 120%–150%。调整后生成片段试听，原曲的音量不变。</dd><dt>随机种子</dt><dd>控制生成起点。对照其他参数时可保持 42。</dd><dt>AI 试唱</dt><dd>试听后填写听感反馈，或用同一组参数换一段复测。</dd></dl></dialog>
  <div class="sing-training-grid"><div class="sing-card"><h4>演唱与混音</h4>
  <div class="sing-grid"><label>角色预设<select id="sing-presets"><option value="">选择预设</option></select></label>
  <label>转调（半音）<input id="sing-pitch" type="range" min="-6" max="6" step="0.5" value="0"><output id="sing-pitch-value" for="sing-pitch"></output></label>
  <label>参考引导强度<input id="sing-guidance" type="range" min="0" max="1.5" step="0.1" value="0.7"><output id="sing-guidance-value" for="sing-guidance"></output></label>
  <label>人声音量<input id="sing-gain" type="range" min="0.1" max="2.5" step="0.05" value="0.85"><output id="sing-gain-value" for="sing-gain"></output></label>
  <label>伴奏音量<input id="sing-backing-gain" type="range" min="0" max="1" step="0.05" value="0.65"><output id="sing-backing-gain-value" for="sing-backing-gain"></output></label>
  <label>随机种子<input id="sing-seed" type="range" min="0" max="2147483647" step="1" value="42"><output id="sing-seed-value" for="sing-seed"></output></label></div>
  </div>
  <div class="sing-card">
  <fieldset class="sing-segment"><legend>歌曲时间线</legend>
    <div class="buttons"><label class="status-option"><input id="sing-separate" type="checkbox">分离人声，保留伴奏</label><button id="sing-analyze">分离并定位</button></div>
    <p id="sing-separation-status" class="note"></p>
    <div class="sing-timeline"><div class="sing-timeline-track"></div><div id="sing-active-range"></div><div id="sing-selected-range"></div><div id="sing-vocal-marker" hidden></div>
    <input id="sing-start-handle" type="range" min="0" step="0.01" aria-label="片段起点"><input id="sing-end-handle" type="range" min="0" step="0.01" aria-label="片段终点"></div>
    <div class="sing-time-labels"><span>0:00</span><span id="sing-track-end"></span></div>
    <div class="sing-grid"><label>起点（秒）<input id="sing-preview-start" type="number" min="0" step="0.01"></label><label>终点（秒）<input id="sing-preview-end" type="number" min="0" step="0.01"></label><label>固定长度（秒）<input id="sing-fixed-length" type="number" min="0.05" step="0.01" value="12"></label></div>
    <div class="buttons"><label class="status-option"><input id="sing-lock-length" type="checkbox">锁定长度</label><button id="sing-jump-vocal">跳到人声</button></div>
    <label for="sing-manual-vocal">人工人声起点（秒）</label>
    <div class="buttons"><input id="sing-manual-vocal" type="number" min="0" step="0.01" placeholder="自动识别"><button id="sing-save-vocal">保存起点</button><button id="sing-use-vocal">用选段起点</button><button id="sing-reset-vocal">恢复自动</button></div>
    <p id="sing-markers" class="note"></p>
    <div class="buttons"><button id="sing-original-training">试听原曲</button><button id="sing-draft-play">试听换声</button></div>
  </fieldset>
  <div class="buttons"><button id="sing-preview">生成片段</button><button id="sing-full">生成整首</button><select id="sing-kind" aria-label="生成类型"><option value="sing">演唱</option><option value="hum">哼唱</option><option value="both">全部</option></select></div></div>
  <div class="sing-card"><h4>AI 试唱</h4><label for="sing-feedback">试听反馈</label><textarea id="sing-feedback" maxlength="600" rows="2" placeholder="例如：有点尖，保持旋律，声音柔和一点。"></textarea>
  <div class="buttons"><button id="sing-ai">AI 试唱</button></div><p class="note">提交反馈会调用 DeepSeek，只发送文字和调音参数，可能计入伙食费。</p>
  </div><div class="sing-card"><label for="sing-drafts">试听稿或已保存版本</label><div class="sing-inline"><select id="sing-drafts"></select><button id="sing-version-play">播放</button></div><p id="sing-draft-description" class="note"></p>
  <div class="buttons"><button id="sing-load-draft">复用参数</button><button id="sing-draft-save" aria-describedby="sing-save-help">保存整首</button></div>
  <p id="sing-save-help" class="note">保存整首演唱时会一并制作无伴奏哼唱。</p>
  <div class="buttons"><input id="sing-preset-name" type="text" maxlength="48" aria-label="角色预设名称" placeholder="角色预设名称"><button id="sing-preset-save">保存预设</button></div>
  <h4>已保存版本</h4><div id="sing-versions"></div></div></div></div>
  <div class="buttons"><button id="sing-pause" disabled>暂停</button><button id="sing-stop" disabled>停止</button></div><p id="sing-status" role="status"></p><p id="sing-notice" role="status"></p>
  </section>`;
  const $=id=>document.getElementById('sing-'+id);let state,selected,training,settingsLoaded=false;
  let toggling=false, changingSource=false, changingMotion=false, searchTimer, searchRevision=0, pendingDownload, pendingRemoval, composing=false;
  let searchMatches=[],neteaseStatus,neteaseRevision=0,openingNeteaseLogin=false;
  const sourceNames={netease:'网易云音乐',audius:'Audius',local:'本地音乐'};
  async function command(action,args={}){ $('notice').textContent='';try{const result=await host.singingCommand({action,...args});if(!result.ok)throw Error(result.error);return result.value;}catch(error){$('notice').textContent=error.message;} }
  function loadSettings(s){$('enabled').checked=s.enabled;$('download-enabled').checked=s.allowDownload;const idle=s.idle;$('auto').checked=idle.enabled;for(const [id,key]of [['idle','idleSeconds'],['interval','intervalSeconds'],['cooldown','cooldownSeconds'],['quiet-start','quietStart'],['quiet-end','quietEnd']])$(id).value=idle[key];for(const kind of ['hum','performance']){$(kind+'-enabled').checked=idle.events[kind].enabled;$(kind+'-probability').value=idle.events[kind].probability*100;}}
  function song(){return state?.songs.find(row=>row.id===selected);}
  function canSearch(){return !!(state?.enabled && (state.settings.allowDownload||state.settings.source==='local'||state.settings.source==='netease'&&(state.settings.neteaseFolder||neteaseStatus?.folder)) && !toggling&&!changingSource);}
  function iconButton(text,label,className,action){
    const button=document.createElement('button');
    button.type='button';button.className=className;button.textContent=text;
    button.title=label;button.setAttribute('aria-label',label);button.onclick=action;
    return button;
  }
  function currentMembership(){
    const detected=neteaseStatus?.membership;
    return detected&&detected!=='unknown'?detected:state.settings.neteaseVip;
  }
  function canDownload(match){
    if(match.local||match.localUrl||match.downloadable!==false)return true;
    return match.restriction==='vip';
  }
  function renderDownload(){
    const buttons=$('search-options').querySelectorAll('.sing-track-download');
    for(const [index,button] of buttons.entries())button.disabled=!canSearch()||!canDownload(searchMatches[index])||state.active||!!pendingDownload||openingNeteaseLogin;
  }
  function renderSearchResults(){
    $('search-options').replaceChildren(...searchMatches.map(match=>{
      const row=document.createElement('div');row.className='sing-search-track';
      const description=document.createElement('span');description.className='sing-track-description';
      const access=match.localUrl?'已下载':match.restriction==='vip'?(currentMembership()==='yes'?'':'需 VIP'):match.downloadable===false?'不可下载':'';
      description.textContent=[match.title,match.artists,match.album,access].filter(Boolean).join(' · ');
      if(match.license){const license=document.createElement('small');license.textContent=match.license;description.append(license);}
      const label=match.local||match.localUrl?'入库《'+match.title+'》':'下载《'+match.title+'》';
      const download=iconButton('⤓',label,'sing-track-download',()=>downloadMatch(match));
      const info=iconButton('i','查看《'+match.title+'》的网页','icon-button info-button',()=>command('open-music-page',{url:match.url,title:match.title}));
      row.append(description,download,info);return row;
    }));
    $('search-matches').hidden=!searchMatches.length;
    renderDownload();
  }
  function renderNeteaseStatus(){
    const status=$('netease-status'),vip=currentMembership();
    status.hidden=state.settings.source!=='netease'||!state.enabled;
    status.textContent=!neteaseStatus?'正在检查网易云客户端…':[
      neteaseStatus.accountConnected?'已登录，可直连下载':'需账号权限的曲目会先打开网易云登录窗口',
      neteaseStatus.accountConnected?(vip==='yes'?'VIP':vip==='no'?'无 VIP':''):neteaseStatus.installed?'':'未检测到网易云音乐客户端',
      !neteaseStatus.folder?'下载目录未找到，可点「选择文件夹」':''
    ].filter(Boolean).join('。');
    status.hidden||=!status.textContent;
    $('netease-folder').textContent=neteaseStatus?.folder||state.settings.neteaseFolder||'未找到，可在网易云渠道选择文件夹。';
    $('membership-detail').textContent=neteaseStatus?.membership==='yes'?'已检测到 VIP。':neteaseStatus?.membership==='no'?'已检测到无 VIP。':neteaseStatus?.accountConnected?'网易云未返回会员状态，可手动标注。':'登录后自动检查会员。';
    $('netease-login').textContent=neteaseStatus?.accountConnected?'打开网易云账号':'登录网易云';
    $('netease-login').disabled=openingNeteaseLogin;
  }
  async function refreshNetease(){
    const revision=++neteaseRevision;
    const result=await host.singingCommand({action:'netease-status'}).catch(()=>null);
    if(revision!==neteaseRevision||!result?.ok)return;
    const oldFolder=neteaseStatus?.folder;
    neteaseStatus=result.value;renderNeteaseStatus();renderSearchResults();
    if(state.settings.source==='netease'&&oldFolder!==neteaseStatus.folder)scheduleSearch();
  }
  async function connectNetease(){
    if(openingNeteaseLogin)return false;
    openingNeteaseLogin=true;renderNeteaseStatus();renderDownload();
    const result=await command('netease-login');
    if(result){neteaseRevision++;neteaseStatus=result;}
    openingNeteaseLogin=false;renderNeteaseStatus();renderSearchResults();
    return !!neteaseStatus?.accountConnected;
  }
  function scheduleSearch(immediate=false){
    clearTimeout(searchTimer);
    const revision=++searchRevision;
    const query=$('search').value.trim();
    searchMatches=[];
    const source=state?.settings.source;
    const listFiles=source==='local'||source==='netease'&&(state.settings.neteaseFolder||neteaseStatus?.folder);
    $('search-submit').disabled=!canSearch()||(!query&&!listFiles);
    renderSearchResults();
    if(!canSearch()){
      $('search-status').textContent=!state?.enabled?'启用唱歌后可以搜索曲目。':'可选择文件夹，或允许网上下载后搜索。';
      return;
    }
    $('search-status').textContent=query?'正在搜索'+sourceNames[source]+'…':listFiles?'正在查找文件夹中的音乐…':'';
    if(!query&&!listFiles)return;
    searchTimer=setTimeout(async()=>{
      try{
        const result=await host.singingCommand({action:'search',query});
        if(revision!==searchRevision)return;
        if(!result.ok)throw Error(result.error);
        searchMatches=result.value;
        $('search-status').textContent=searchMatches.length?'':query?'没有找到曲目，可以换个关键词。':'文件夹内没有找到可识别的音乐。';
        renderSearchResults();
      }catch(error){if(revision===searchRevision)$('search-status').textContent=error.message;}
    },immediate?0:350);
  }
  function renderSelection(){
    for(const button of $('library').querySelectorAll('.sing-library-song'))button.setAttribute('aria-pressed',String(button.dataset.id===selected));
    const unavailable=!song()||!state.enabled;
    $('train-open').disabled=unavailable;
    for(const id of ['original','play','hum','remove'])$(id).disabled=unavailable||state.active;
  }
  const sliderKeys=['pitch','guidance','gain','backing-gain','seed'];
  let newestDraft, preferVocalStart=false;
  const trainingSong=()=>state?.songs.find(row=>row.id===training);
  const formatTime=seconds=>`${Math.floor(seconds/60)}:${(seconds%60).toFixed(2).padStart(5,'0')}`;
  const range=()=>{const start=Number($('preview-start').value);return {start,seconds:Number($('preview-end').value)-start};};
  const selectedDraft=()=>state?.drafts.find(row=>row.id===$('drafts').value&&row.songId===training);
  const selectedVersion=()=>trainingSong()?.versions.find(row=>row.id===$('drafts').value);
  function readouts(){
    for(const key of sliderKeys)$(key+'-value').value=['gain','backing-gain'].includes(key)?Math.round(Number($(key).value)*100)+'%':$(key).value;
    const humming=$('kind').value==='hum';
    $('separate').disabled=humming;
    $('backing-gain').disabled=humming||!$('separate').checked;
  }
  function applyParameters(value){
    $('kind').value=value.kind;
    for(const key of sliderKeys)$(key).value=key==='backing-gain'?(value.backingGain??1):value[key];
    $('separate').checked=value.separate;
    readouts();
  }
  function setRange(start,end,changed='start'){
    const duration=trainingSong()?.seconds||0;
    const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
    const minimum=Math.min(.05,duration);
    start=clamp(Number.isFinite(start)?start:0,0,duration-minimum);
    end=clamp(Number.isFinite(end)?end:duration,minimum,duration);
    if($('lock-length').checked){
      const length=clamp(Number($('fixed-length').value)||12,minimum,duration);
      start=clamp(changed==='end'?end-length:start,0,duration-length);
      end=start+length;
      $('fixed-length').value=length.toFixed(2);
    }else if(end-start<minimum){
      if(changed==='end')end=start+minimum;else start=end-minimum;
    }
    $('preview-start').value=start.toFixed(2);$('preview-end').value=end.toFixed(2);
    $('start-handle').value=start;$('end-handle').value=end;
    paintTimeline();renderDraft();
  }
  function paintTimeline(){
    const row=trainingSong();if(!row)return;
    const {start,seconds}=range();
    const position=(element,offset,length)=>{element.style.left=(offset/row.seconds*100)+'%';element.style.width=(length/row.seconds*100)+'%';};
    position($('selected-range'),start,seconds);
    const bounds=row.timeline?.song;
    $('active-range').hidden=!bounds;
    if(bounds)position($('active-range'),bounds.start,bounds.end-bounds.start);
    $('start-handle').setAttribute('aria-valuetext',formatTime(start));
    $('end-handle').setAttribute('aria-valuetext',formatTime(start+seconds));
    $('track-end').textContent=formatTime(row.seconds);
    const vocal=row.timeline?.vocal;
    const manual=Number.isFinite(row.vocalStart),vocalStart=manual?row.vocalStart:vocal?.start;
    $('vocal-marker').hidden=!Number.isFinite(vocalStart);
    if(Number.isFinite(vocalStart))$('vocal-marker').style.left=(vocalStart/row.seconds*100)+'%';
    const label=manual?`人工人声起点 ${formatTime(vocalStart)}`:vocal&&`自动人声 ${formatTime(vocal.start)}–${formatTime(vocal.end)}`;
    $('markers').textContent=[bounds&&`歌曲 ${formatTime(bounds.start)}–${formatTime(bounds.end)}`,label,`选中 ${seconds.toFixed(2)} 秒`].filter(Boolean).join(' · ');
  }
  function openTraining(){
    const row=song();if(!row)return;
    training=row.id;newestDraft=state.drafts.filter(d=>d.songId===row.id).at(-1)?.id;preferVocalStart=false;
    $('library-page').hidden=true;$('training-page').hidden=false;$('training-title').textContent=row.title;
    $('drafts').value='';$('presets').value='';$('feedback').value='';$('lock-length').checked=false;
    applyParameters({kind:'sing',pitch:0,guidance:.7,gain:.85,backingGain:row.latest?1:.65,seed:42,separate:true,...row.latest?.params});
    for(const key of ['preview-start','preview-end','start-handle','end-handle','fixed-length'])$(key).max=row.seconds;
    $('manual-vocal').max=row.seconds;$('manual-vocal').value=row.vocalStart??'';
    const start=row.vocalStart??row.timeline?.vocal?.start??0;setRange(start,start+12);
    renderTraining();
  }
  function renderTraining(){
    const row=trainingSong();if(!row)return;
    const before=$('drafts').value, drafts=state.drafts.filter(d=>d.songId===training).reverse();
    const latest= drafts[0];
    const options=drafts.map(d=>new Option(`${d.reason?'AI · ':''}${d.segment?formatTime(d.segment.start)+'–'+formatTime(d.segment.start+d.segment.seconds):'整首'} · ${d.params.kind==='hum'?'哼唱':'演唱'} · ${d.createdAt.slice(11,19)}`,d.id));
    options.push(...row.versions.map(v=>new Option(`${v.id===row.latest?.id?'最新自唱版':v.id===row.hum?.id?'最新哼唱版':'已保存'} · ${v.voice} · ${v.params.kind==='hum'?'哼唱':'演唱'}`,v.id)));
    $('drafts').replaceChildren(...options);
    if(latest&&latest.id!==newestDraft){
      newestDraft=latest.id;$('drafts').value=latest.id;
      if(latest.reason){applyParameters(latest.params);$('feedback').value='';}
    }else if(options.some(option=>option.value===before))$('drafts').value=before;
    const presetId=$('presets').value;
    $('presets').replaceChildren(new Option('选择已保存的预设',''),...(state.presets||[]).map(preset=>new Option(preset.name,preset.id)));
    if(state.presets?.some(preset=>preset.id===presetId))$('presets').value=presetId;
    $('versions').replaceChildren(...row.versions.map((v,i)=>{const p=document.createElement('p');p.textContent=`${i===0?'最近保存 · ':''}${v.params.kind==='hum'?'哼唱':'演唱'} · ${v.voice} · ${v.createdAt} · 转调 ${v.params.pitch}`;return p;}));
    $('separation-status').textContent=row.timeline?'已分离，后续试唱会复用音轨。':state.separationAvailable?'首次分离将处理整首歌曲。':'未发现 Demucs，分离模式暂不可用。';
    $('analyze').disabled=state.active||!state.enabled||!state.separationAvailable||!!row.timeline;
    $('jump-vocal').disabled=!Number.isFinite(row.vocalStart)&&!row.timeline?.vocal;
    if(document.activeElement!==$('manual-vocal'))$('manual-vocal').value=row.vocalStart??'';
    for(const key of ['manual-vocal','save-vocal','use-vocal','reset-vocal'])$(key).disabled=state.processing||!state.enabled;
    $('reset-vocal').disabled ||= !Number.isFinite(row.vocalStart);
    if(preferVocalStart&&row.timeline){preferVocalStart=false;jumpToVocal();}else paintTimeline();
    renderDraft();
  }
  function renderDraft(){
    const row=trainingSong();if(!row)return;
    const draft=selectedDraft(), version=selectedVersion(), candidate=draft||version;
    const {seconds}=range();
    const blocked=state.active||!state.enabled;
    const blockedPlayback=!state.enabled||(state.active&&!state.canSwitchPlayback);
    const invalidSegment=seconds+.011<Math.min(3,row.seconds)||seconds>20.01;
    $('preview').disabled=blocked||invalidSegment;
    $('ai').disabled=blocked||invalidSegment;
    $('full').disabled=blocked;
    $('original-training').disabled=blockedPlayback;
    $('draft-play').disabled=blockedPlayback||!candidate;
    $('version-play').disabled=blockedPlayback||!candidate;
    $('original-training').textContent=state.canSwitchPlayback?'切换到选段原曲':'试听原曲';
    $('draft-play').textContent=state.canSwitchPlayback?'切换到选段换声':'试听换声';
    $('version-play').textContent=state.canSwitchPlayback?'切换播放':'播放';
    $('load-draft').disabled=!state.enabled||!candidate;
    $('draft-save').disabled=blocked||!draft||draft.preview;
    $('preset-save').disabled=blocked||!candidate;
    $('draft-description').textContent=candidate?`${candidate.voice} · 转调 ${candidate.params.pitch} · 引导 ${candidate.params.guidance} · 人声 ${Math.round(candidate.params.gain*100)}%${candidate.params.separate?' · 伴奏 '+Math.round((candidate.params.backingGain??1)*100)+'%':''}${draft?.reason?'。'+draft.reason:''}`:'尚无试听稿。';
  }
  function jumpToVocal(){
    const row=trainingSong(),start=row?.vocalStart??row?.timeline?.vocal?.start;
    if(Number.isFinite(start))setRange(start,start+(range().seconds||12));
  }
  function renderMotion(){
    const settings=state.settings.motion;
    $('motion-enabled').checked=state.motionEnabled;
    $('motion-enabled').disabled=!state.enabled||changingMotion;
    $('motion-strength').disabled=!state.enabled||!state.motionEnabled||changingMotion;
    if(document.activeElement!==$('motion-strength')||changingMotion)$('motion-strength').value=Math.round(settings.strength*100);
    $('motion-value').value=$('motion-strength').value+'%';
    $('motion-note').textContent=settings.enabled===null&& !state.motionEnabled
      ?'「减少动态」已开启。可以单独打开音乐摆动。':'这项设置单独控制唱歌和听歌时的摆动。';
  }
  function paint(value){const wasSearchable=canSearch(),previous=state?.settings;state=value;if(!settingsLoaded){loadSettings(value.settings);settingsLoaded=true;}
    $('enabled').checked=value.enabled;
    $('enabled').disabled=value.active||toggling;
    renderMotion();
    const {source,localFolder,neteaseFolder,neteaseVip}=value.settings;
    $('source').value=source;
    $('source').disabled=value.active||changingSource;
    $('import').textContent=source==='audius'?'导入本地歌曲':'选择文件夹';
    $('default-folder').textContent=value.defaultMusicFolder;
    $('local-folder').textContent=localFolder||value.defaultMusicFolder;
    $('netease-vip').value=neteaseVip;
    $('netease-vip').disabled=value.active||changingSource;
    renderNeteaseStatus();
    $('search').placeholder='输入歌名搜索'+sourceNames[source];
    $('search').disabled=!canSearch();
    if(wasSearchable!==canSearch()||source!==previous?.source||localFolder!==previous?.localFolder||neteaseFolder!==previous?.neteaseFolder)scheduleSearch();
    if(neteaseVip!==previous?.neteaseVip)renderSearchResults();
    if(source==='netease'&&(source!==previous?.source||neteaseFolder!==previous?.neteaseFolder))void refreshNetease();
    if(pendingDownload&&!value.active&&['ready','error','stopped'].includes(value.phase)){
      const added=value.songs.find(row=>row.source===pendingDownload.url&&row.originalReady);
      if(added){selected=added.id;$('search-status').textContent=`《${added.title}》已入库，可点播原曲。`;}
      else if(value.error)$('search-status').textContent=value.error;
      else if(value.phase==='stopped')$('search-status').textContent='已取消这次下载。';
      pendingDownload=null;
    }
    if(pendingDownload&&value.phase==='waiting-download')$('search-status').textContent='请在网易云客户端点下载。找到文件后会自动入库。';
    $('voice').textContent=value.voice||'未选择角色音色';
    if(!value.songs.some(row=>row.id===selected))selected=value.songs[0]?.id;
    $('library').replaceChildren(...value.songs.map(row=>{
      const item=document.createElement('div');item.className='sing-library-row';
      const button=document.createElement('button');button.type='button';button.className='sing-library-song';button.dataset.id=row.id;
      const title=document.createElement('span');title.textContent=row.title;
      const learned=document.createElement('small');learned.textContent=row.latest?'已学会':'待练习';
      button.append(title,learned);button.onclick=()=>{selected=row.id;renderSelection();};
      const info=iconButton('i','查看《'+row.title+'》的网页','icon-button info-button',()=>command('open-music-page',{id:row.id}));
      item.append(button,info);return item;
    }));renderSelection();renderTraining();
    $('removed-section').hidden=!value.removedSongs?.length;
    $('removed').replaceChildren(...(value.removedSongs||[]).map(row=>{
      const item=document.createElement('div');item.className='sing-inline';
      const name=document.createElement('span');name.textContent=row.title;
      const restore=document.createElement('button');restore.textContent='恢复';restore.disabled=value.active||!value.enabled;
      restore.onclick=async()=>{if(await command('restore-song',{id:row.id})){selected=row.id;renderSelection();}};
      item.append(name,restore);return item;
    }));
    const labels={idle:'准备好了。',ready:'准备好了。',downloading:'正在获取歌曲…','waiting-download':'请在网易云客户端点下载。找到文件后会自动入库。',importing:'正在整理原曲…',separating:'正在分离人声和伴奏…',coaching:'AI 正在选择试唱参数…',practicing:'练习中，正在转换角色音频…','saving-hum':'正在制作无伴奏哼唱，完成后一起保存…',starting:'准备播放…',playing:value.mode==='original'?'正在播放原曲':value.mode==='hum'?'小声哼唱中':'正在演唱',pausing:'正在暂停…',paused:'已暂停',completed:'播放结束',stopped:'已经停止',error:'处理失败'};
    $('status').dataset.phase=value.phase;$('status').textContent=value.error||`${labels[value.phase]||value.phase}${value.progress?` ${value.progress.done}/${value.progress.total} 段`:''}`;
    $('pause').disabled=!['playing','paused'].includes(value.phase);$('pause').textContent=value.phase==='paused'?'继续':'暂停';$('stop').disabled=!value.active;
    $('import').disabled=value.active||changingSource||!value.enabled;
    $('settings-save').disabled=value.active||toggling;
    renderDownload();
    $('suggestion').hidden=!value.suggestion;if(value.suggestion)$('suggestion-title').textContent=`${value.suggestion.origin==='idle'?'她想为你表演':'歌曲请求'}：《${value.suggestion.title}》 · ${value.suggestion.mode==='original'?'播放原曲':'角色演唱'}`;
  }
  $('library').onkeydown=event=>{if(!['ArrowUp','ArrowDown'].includes(event.key))return;event.preventDefault();const rows=state.songs,index=rows.findIndex(r=>r.id===selected),next=rows[Math.max(0,Math.min(rows.length-1,index+(event.key==='ArrowDown'?1:-1)))];if(next){selected=next.id;renderSelection();[...$('library').querySelectorAll('.sing-library-song')].find(b=>b.dataset.id===selected)?.focus();}};
  $('enabled').onchange=async()=>{
    toggling=true;$('enabled').disabled=true;$('settings-save').disabled=true;$('search').disabled=true;
    renderDownload();
    const updated=await command('set-enabled',{enabled:$('enabled').checked});
    toggling=false;
    paint(updated||state);
    scheduleSearch();
  };
  async function saveMotion(enabled,strength){
    changingMotion=true;
    $('motion-enabled').disabled=true;$('motion-strength').disabled=true;
    const updated=await command('set-motion',{motion:{enabled,strength}});
    if(updated)state=updated;
    changingMotion=false;
    $('motion-strength').value=Math.round(state.settings.motion.strength*100);
    renderMotion();
  }
  $('motion-enabled').onchange=()=>saveMotion($('motion-enabled').checked,state.settings.motion.strength);
  $('motion-strength').oninput=()=>{$('motion-value').value=$('motion-strength').value+'%';};
  $('motion-strength').onchange=()=>saveMotion(state.settings.motion.enabled,Number($('motion-strength').value)/100);
  $('settings-save').onclick=async()=>{const n=id=>Number($(id).value);const settings={enabled:state.enabled,allowDownload:$('download-enabled').checked,idle:{enabled:$('auto').checked,idleSeconds:n('idle'),intervalSeconds:n('interval'),cooldownSeconds:n('cooldown'),quietStart:n('quiet-start'),quietEnd:n('quiet-end'),events:Object.fromEntries(['hum','performance'].map(k=>[k,{enabled:$(k+'-enabled').checked,probability:n(k+'-probability')/100}]))}};if(await command('configure',{settings}))$('notice').textContent='设置已保存。';};
  async function changeSource(action,args){
    changingSource=true;$('source').disabled=true;$('search').disabled=true;++searchRevision;renderDownload();
    const updated=await command(action,args);
    changingSource=false;paint(updated||state);scheduleSearch();
  }
  $('source').onchange=()=>changeSource('set-source',{source:$('source').value});
  $('netease-vip').onchange=()=>changeSource('set-netease-vip',{value:$('netease-vip').value});
  $('netease-login').onclick=connectNetease;
  $('ncmdump-open').onclick=()=>command('open-music-page',{source:'ncmdump'});
  $('import').onclick=()=>state.settings.source==='audius'?command('import'):changeSource('choose-music-folder');
  $('search').oninput=event=>{if(!event.isComposing)scheduleSearch();};
  $('search').oncompositionstart=()=>{composing=true;};
  $('search').oncompositionend=()=>{composing=false;scheduleSearch();};
  $('search-form').onsubmit=event=>{event.preventDefault();if(!composing)scheduleSearch(true);};
  async function downloadMatch(match){
    if(!canDownload(match)||pendingDownload||state.active||openingNeteaseLogin)return;
    const existing=state.songs.find(row=>row.source===match.url&&row.originalReady);
    if(existing){
      selected=existing.id;renderSelection();
      $('search-status').textContent=`《${existing.title}》已在曲库，可点播原曲。`;
      return;
    }
    if(match.restriction==='vip'&&!match.localUrl&&!neteaseStatus?.accountConnected){
      $('search-status').textContent='请在网易云窗口登录，再关闭窗口返回。';
      if(!await connectNetease()){
        $('search-status').textContent='网易云尚未登录。登录后可直接下载此曲目。';
        return;
      }
      if(state.settings.source!=='netease'||state.active)return;
    }
    pendingDownload=match;
    const verb=match.local||match.localUrl?'导入':'下载';
    $('search-status').textContent=`正在${verb}《${match.title}》…`;
    renderDownload();
    if(!await command('download',{url:match.url})){
      pendingDownload=null;renderDownload();
      $('search-status').textContent=$('notice').textContent;
    }
  }
  $('original').onclick=()=>command('play',{id:selected,mode:'original'});$('play').onclick=()=>command('play',{id:selected,mode:'sing'});$('hum').onclick=()=>command('play',{id:selected,mode:'hum'});$('train-open').onclick=openTraining;
  $('remove').onclick=()=>{const row=song();if(!row)return;pendingRemoval=row.id;$('remove-title').textContent=`删除《${row.title}》？`;$('remove-confirm').showModal();};
  $('remove-confirmed').onclick=async()=>{
    $('remove-confirmed').disabled=true;
    if(await command('remove-song',{id:pendingRemoval}))$('remove-confirm').close();
    $('remove-confirmed').disabled=false;
  };
  $('back').onclick=()=>{training=null;$('training-page').hidden=true;$('library-page').hidden=false;};
  const parameters=()=>{
    const kind=$('kind').value==='hum'?'hum':'sing',humming=kind==='hum';
    return {kind,pitch:Number($('pitch').value),guidance:Number($('guidance').value),gain:Number($('gain').value),backingGain:humming?0:Number($('backing-gain').value),seed:Number($('seed').value),separate:humming||$('separate').checked};
  };
  for(const key of sliderKeys)$(key).oninput=readouts;
  $('separate').onchange=readouts;
  $('kind').onchange=readouts;
  $('help-open').onclick=()=>$('help').showModal();$('help-close').onclick=()=>$('help').close();
  $('module-help-open').onclick=async()=>{
    $('module-help').showModal();$('dependencies').textContent='正在检查本机组件…';
    void refreshNetease();
    const value=await command('dependencies');
    $('dependencies').textContent=value?`FFmpeg ${value.ffmpeg?'已就绪':'未找到'} · CosyVoice3 ${value.cosyVoice?'已就绪':'未找到'} · Demucs ${value.separator?'已就绪':'未找到'} · ncmdump ${value.ncmdump?'已就绪':'未找到'}`:'无法取得组件状态。';
  };
  $('module-help-close').onclick=()=>$('module-help').close();
  $('preview-start').onchange=()=>setRange(Number($('preview-start').value),Number($('preview-end').value));
  $('preview-end').onchange=()=>setRange(Number($('preview-start').value),Number($('preview-end').value),'end');
  $('start-handle').oninput=()=>setRange(Number($('start-handle').value),Number($('preview-end').value));
  $('end-handle').oninput=()=>setRange(Number($('preview-start').value),Number($('end-handle').value),'end');
  $('fixed-length').onchange=()=>{if($('lock-length').checked)setRange(range().start,Number($('preview-end').value));};
  $('lock-length').onchange=()=>setRange(range().start,Number($('preview-end').value));
  $('jump-vocal').onclick=jumpToVocal;
  async function markVocal(seconds){if(await command('mark-vocal-start',{id:training,seconds}))$('manual-vocal').value=seconds??'';}
  $('save-vocal').onclick=()=>{const input=$('manual-vocal');if(input.value.trim())return markVocal(Number(input.value));$('notice').textContent='请输入人声开始的秒数。';};
  $('use-vocal').onclick=()=>markVocal(range().start);
  $('reset-vocal').onclick=()=>markVocal(null);
  $('analyze').onclick=async()=>{preferVocalStart=true;if(!await command('analyze',{id:training}))preferVocalStart=false;};
  $('preview').onclick=()=>command('train',{id:training,params:parameters(),preview:range(),target:$('kind').value});
  $('full').onclick=()=>command('train',{id:training,params:parameters(),target:$('kind').value});
  $('original-training').onclick=()=>command('compare',{id:training,segment:range(),replace:state.canSwitchPlayback});
  $('ai').onclick=()=>{const feedback=$('feedback').value.trim();return command('ai-trial',{id:training,params:parameters(),segment:range(),feedback,draftId:feedback?(selectedDraft()||selectedVersion())?.id:undefined});};
  $('presets').onchange=()=>{const preset=state.presets.find(row=>row.id===$('presets').value);if(preset)applyParameters(preset.params);};
  $('load-draft').onclick=()=>{const candidate=selectedDraft()||selectedVersion();if(candidate)applyParameters(candidate.params);};
  $('preset-save').onclick=async()=>{const preset=await command('preset-save',{id:training,name:$('preset-name').value,draftId:(selectedDraft()||selectedVersion())?.id});if(preset){$('preset-name').value='';$('presets').value=preset.id;$('notice').textContent='角色预设已保存。';}};
  $('drafts').onchange=renderDraft;
  $('draft-play').onclick=()=>command('compare',{id:training,segment:range(),draftId:selectedDraft()?.id,versionId:selectedVersion()?.id,replace:state.canSwitchPlayback});
  $('version-play').onclick=()=>command('version-play',{id:training,draftId:selectedDraft()?.id,versionId:selectedVersion()?.id,replace:state.canSwitchPlayback});
  $('draft-save').onclick=async()=>{const version=await command('draft-save',{id:selectedDraft()?.id});if(version?.id){$('drafts').value=version.id;renderDraft();}};
  $('pause').onclick=()=>command(state.phase==='paused'?'resume':'pause');$('stop').onclick=()=>command('stop');$('dismiss').onclick=()=>command('dismiss');$('approve').onclick=()=>command('play',{id:state.suggestion.id,mode:state.suggestion.mode});
  host.onSinging(paint);host.getSinging().then(paint).catch(e=>$('notice').textContent=e.message);
})();
