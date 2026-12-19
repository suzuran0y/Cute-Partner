(() => {
  'use strict';
  const host = window.desktop;
  const byId = id => document.getElementById(id);
  const model = byId('conversation-model'), applyModel = byId('conversation-model-apply');
  const modelNotice = byId('conversation-model-notice');
  let conversation, pendingModel = false;

  function updateModel() {
    model.disabled = !model.options.length || pendingModel || !!conversation?.busy;
    applyModel.disabled = model.disabled || model.value === conversation?.model;
  }
  function showConversation(next) {
    if (next.models) {
      const selected = model.value || conversation?.model || next.model;
      model.replaceChildren(...next.models.map(value => new Option(value.name, value.id)));
      model.value = selected;
      updateModel();
    }
    if (conversation && next.revision < conversation.revision) return;
    if (next.model !== conversation?.model) model.value = next.model;
    conversation = next;
    updateModel();
  }
  applyModel.onclick = async () => {
    pendingModel = true;
    updateModel();
    modelNotice.textContent = '';
    try {
      const result = await host.setConversationModel(model.value);
      if (!result.ok) throw Error(result.error);
      modelNotice.textContent = '已切换，新对话使用这个模型。';
    } catch (error) { modelNotice.textContent = error.message; }
    finally { pendingModel = false; updateModel(); }
  };
  model.onchange = updateModel;
  host.onChat(showConversation);
  host.getConversationModels().then(showConversation).catch(error => { modelNotice.textContent = error.message; });
})();
