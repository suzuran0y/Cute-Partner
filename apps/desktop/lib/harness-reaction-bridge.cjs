'use strict';
exports.installReactions=function(ctx,host){
  const path=require('node:path'),{defineTool}=require(path.join(process.env.CUTE_PARTNER_HARNESS_MODULES,'@deepseek-ai/dsh-tools'));
  ctx.tools.register(defineTool({name:'character_reaction',description:'按需catalog查可用单元和配方。play选择recipeId或recipe JSON字符串；save保存候选(name必填)。JSON用catalog的version/binding和steps[{unit,at,duration,strength}]，最多6步10秒3通道，强度0.2至0.8，不接受脚本、参数路径或循环。表达不代表任务成功，不改变权限，失败继续正常文字答复。候选需用户预览启用；按需使用，勿每句话重复表演。',parameters:{operation:{type:'string',required:true,enum:['catalog','play','save']},recipeId:{type:'string'},recipe:{type:'string'},name:{type:'string'}},output:{schema:{type:'string'},render:(_a,v)=>[{type:'text',text:v}]},async execute(args,exec){if(!exec.agent)throw Error('需要活动会话');return JSON.stringify(await host('reaction',{...args,sessionId:String(exec.agent.session.id)},exec.signal));}}));
};
