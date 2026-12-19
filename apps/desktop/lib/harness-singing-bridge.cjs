'use strict';
const path = require('node:path');

exports.installSinging = function(ctx, host) {
  const { defineTool } = require(path.join(process.env.CUTE_PARTNER_HARNESS_MODULES, '@deepseek-ai/dsh-tools'));
  ctx.tools.register(defineTool({
    name: 'character_singing',
    description: 'catalog 查看曲库和当前音乐渠道。search 按query在当前渠道搜索歌名。download 使用搜索结果url将歌曲入库，优先选downloadable=true，跳过明确不可下载结果；也接受网易云HTTPS单曲链接或公开音频链接。下载是后台操作，稍后catalog确认入库。request 使用曲库id：用户说播放/点歌选mode=original；用户说唱歌选mode=sing，用角色自己的音色；没有自唱版会先练习转换。请求等待用户确认，尚未开始播放。不要将播放原曲称为角色演唱。',
    parameters: { operation: { type: 'string', required: true, enum: ['catalog', 'search', 'request', 'download'] }, id: { type: 'string' }, query:{type:'string'}, url: {type:'string'}, mode:{type:'string',enum:['sing','original']} },
    output: { schema: { type: 'string' }, render: (_args, value) => [{ type: 'text', text: value }] },
    async execute(args, exec) {
      if (!exec.agent) throw Error('需要活动会话');
      const response = await host('singing', { ...args, sessionId: String(exec.agent.session.id) }, exec.signal);
      return JSON.stringify(response);
    }
  }));
};
