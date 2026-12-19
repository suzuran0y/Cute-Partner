(() => {
  'use strict';
  const host=window.desktop;
  const section=document.createElement('section');
  section.className='settings-panel reaction-panel';
  section.innerHTML=`
    <div class="food-heading"><h2>角色反应预览</h2><span id="reaction-rig" class="note"></span></div>
    <div id="reaction-scenes" class="reaction-scenes" aria-label="内置反应"></div>
    <div class="buttons reaction-toolbar">
      <label class="status-option"><input id="reaction-reduced" type="checkbox">减少动态</label>
      <button id="reaction-stop" type="button">停止</button><button id="reaction-refresh" type="button">刷新</button>
    </div>
    <div class="reaction-candidate">
      <div class="food-heading"><h3>候选配方</h3><button id="reaction-help-open" class="icon-button info-button" type="button" aria-label="候选配方说明">i</button></div>
      <div class="reaction-picker"><label>配方<select id="reaction-candidates"></select></label>
        <label>名称<input id="reaction-name" maxlength="60"></label></div>
      <p id="reaction-summary" class="note"></p>
      <div id="reaction-steps"></div>
      <div class="buttons reaction-toolbar">
        <button id="reaction-add" type="button">添加动作</button><button id="reaction-preview" type="button">预览</button>
        <button id="reaction-save" type="button">保存</button><button id="reaction-toggle" type="button">启用</button>
      </div>
      <details><summary>历史版本</summary><div class="buttons reaction-toolbar">
        <select id="reaction-history" aria-label="历史版本"></select><button id="reaction-rollback" type="button">回退</button>
      </div></details>
      <details><summary>JSON 与诊断</summary>
        <textarea id="reaction-json" rows="7" aria-label="配方 JSON"></textarea>
        <button id="reaction-apply-json" type="button">应用 JSON</button><pre id="reaction-diagnostic"></pre>
      </details>
    </div>
    <p id="reaction-notice" role="status"></p>
    <dialog id="reaction-help" class="notebook-info-dialog" aria-labelledby="reaction-help-title">
      <div class="food-heading"><h3 id="reaction-help-title">候选配方</h3><button id="reaction-help-close" class="icon-button" type="button" aria-label="关闭说明">×</button></div>
      <p>一份配方最多安排 6 项动作，持续时间合计以 10 秒的时间轴为限。同类动作要错开，例如两个表情不能同时生效。</p>
      <p>可先调整动作、起点、时长和强度，再点「预览」。保存后会创建候选或新版本，点「启用」才允许模型在对话中选用。</p>
      <p>可以从历史版本回退。回退后会生成一个可重新预览和启用的版本。</p>
    </dialog>`;
  document.getElementById('action-reactions').append(section);
  const $=id=>document.getElementById('reaction-'+id);
  const labels={called:'唤起',listening:'倾听',curious:'好奇',understood:'听懂了',waiting:'等待',relax:'放松'};
  const faces={neutral:'中立',friendly:'亲切',focused:'专注',curious:'好奇',concerned:'担心',happy:'开心'};
  let state,selected,recipe;
  const note=message=>$('notice').textContent=message;
  const act=fn=>()=>Promise.resolve().then(fn).catch(error=>note(error.message));
  async function command(input){
    note('');
    const result=await host.reactionCommand(input);
    if(!result.ok)throw Error(result.error);
    return result.value;
  }
  const blankStep=()=>({unit:'face.friendly',at:0,duration:1,strength:.6});
  const blankRecipe=()=>({version:state.version,binding:state.binding,steps:[blankStep()]});
  function syncRecipe(){
    $('json').value=JSON.stringify(recipe,null,2);
    $('add').disabled=recipe.steps.length>=6;
    $('preview').disabled=recipe.steps.length===0;
    $('save').disabled=recipe.steps.length===0;
  }
  function labeled(label,input){
    const node=document.createElement('label');node.append(label,input);return node;
  }
  function renderSteps(){
    $('steps').replaceChildren(...recipe.steps.map((step,index)=>{
      const row=document.createElement('div');row.className='reaction-step';
      const unit=document.createElement('select');
      for(const option of state.units)unit.add(new Option(faces[option.label]||option.label,option.id));
      if(!state.units.some(option=>option.id===step.unit))unit.add(new Option(step.unit+'（停用）',step.unit));
      unit.value=step.unit;unit.onchange=()=>{step.unit=unit.value;syncRecipe();};
      row.append(labeled('动作 '+(index+1),unit));
      for(const [key,label,min,max] of [['at','起点（秒）',0,9.7],['duration','时长（秒）',.3,10],['strength','强度',.2,.8]]){
        const input=document.createElement('input');input.type='number';input.min=min;input.max=max;input.step=.1;
        input.value=step[key];input.oninput=()=>{step[key]=input.valueAsNumber;syncRecipe();};
        row.append(labeled(label,input));
      }
      const remove=document.createElement('button');remove.type='button';remove.textContent='移除';
      remove.setAttribute('aria-label','移除动作 '+(index+1));
      remove.onclick=()=>{recipe.steps.splice(index,1);renderSteps();};row.append(remove);
      return row;
    }));
    syncRecipe();
  }
  function select(){
    selected=state.rows.find(row=>row.id===$('candidates').value);
    recipe=selected?structuredClone(selected.recipe):blankRecipe();
    $('name').value=selected?.name??'';
    $('summary').textContent=selected?
      ['v'+selected.revision,selected.retiredGesture?'含停用动作':!selected.compatible?'需适配当前姿态':selected.enabled?'已启用':'待启用',selected.source?.actor==='user-preview'?'手动编辑':'模型提交'].join(' · '):
      '填写名称并添加动作即可保存。';
    $('toggle').disabled=!selected?.compatible;
    $('toggle').textContent=selected?.enabled?'停用':'启用';
    $('history').replaceChildren(...(selected?.history||[]).toReversed().map(row=>new Option('v'+row.revision,row.revision)));
    $('history').disabled=!selected?.history.length;$('rollback').disabled=$('history').disabled;
    $('diagnostic').textContent=JSON.stringify({feedback:state.feedback,revision:selected?.revision},null,2);
    renderSteps();
  }
  async function refresh(preferred=$('candidates').value){
    state=await host.getReactions();
    $('rig').textContent='B-r01';
    $('reduced').checked=!!state.reducedMotion;
    $('scenes').replaceChildren(...state.recipes.map(id=>{
      const button=document.createElement('button');
      button.type='button';button.textContent=labels[id]??id;
      button.onclick=act(()=>command({action:'preview-builtin',id}));return button;
    }));
    $('candidates').replaceChildren(new Option('新建配方',''),...state.rows.map(row=>new Option(row.name,row.id)));
    $('candidates').value=state.rows.some(row=>row.id===preferred)?preferred:'';
    select();
    if(state.error)throw Error(state.error);
  }
  function current(action,values={}){
    return command({action,id:selected?.id,expectedRevision:selected?.revision,...values});
  }
  $('help-open').onclick=()=>$('help').showModal();
  $('help-close').onclick=()=>$('help').close();
  $('candidates').onchange=select;
  $('add').onclick=()=>{recipe.steps.push(blankStep());renderSteps();};
  $('preview').onclick=act(()=>current('preview-edit',{recipe}));
  $('save').onclick=act(async()=>{
    const result=await current(selected?'revise':'create',{name:$('name').value,recipe:JSON.stringify(recipe)});
    await refresh(result.id);note('已保存。');
  });
  $('toggle').onclick=act(async()=>{await current(selected.enabled?'disable':'enable');await refresh();});
  $('rollback').onclick=act(async()=>{await current('rollback',{targetRevision:Number($('history').value)});await refresh();});
  $('apply-json').onclick=act(()=>{
    const value=JSON.parse($('json').value);
    if(!Array.isArray(value?.steps)||!value.steps.length||value.steps.length>6||
       value.steps.some(step=>typeof step?.unit!=='string'||![step.at,step.duration,step.strength].every(Number.isFinite)))
      throw Error('JSON 需包含 1–6 项完整动作。');
    recipe=value;renderSteps();note('已载入 JSON。');
  });
  $('reduced').onchange=act(async()=>{
    try{await command({action:'reduced',value:$('reduced').checked});}
    catch(error){$('reduced').checked=!$('reduced').checked;throw error;}
  });
  $('stop').onclick=act(()=>command({action:'stop'}));
  $('refresh').onclick=act(()=>refresh());
  void refresh().catch(error=>note(error.message));
})();
