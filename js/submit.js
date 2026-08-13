/* 投稿：登录引导与表单提交 */

(function () {
  const App = window.App;

  const promptEl = App.$('#submitLoginPrompt');
  const form = App.$('#submitForm');
  const submitBtn = App.$('#submitBtn');

  function refresh() {
    const logged = !!App.state.user;
    promptEl.hidden = logged;
    form.hidden = !logged;
  }

  function readForm() {
    return {
      name: App.$('#subName').value.trim(),
      image: App.$('#subImage').value.trim(),
      producer: App.$('#subProducer').value.trim(),
      author: App.$('#subAuthor').value.trim(),
      zzauthor: App.$('#subZzAuthor').value.trim(),
      download: App.$('#subDownload').value.trim(),
      password: App.$('#subPassword').value.trim(),
      description: App.$('#subDesc').value.trim()
    };
  }

  function validate(data) {
    const errors = [];
    if (!data.name) errors.push('游戏名称不能为空');
    if (!data.image || !/^https?:\/\//.test(data.image)) errors.push('封面图链接需为 http(s) 直链');
    if (!data.producer) errors.push('游戏生产商不能为空');
    if (!data.author) errors.push('移植作者不能为空');
    if (!data.download || !/^https?:\/\//.test(data.download)) errors.push('下载链接需为 http(s) 链接');
    if (!data.description) errors.push('简介不能为空');
    return errors;
  }

  function setBusy(busy) {
    if (busy) {
      submitBtn.dataset.original = submitBtn.textContent;
      submitBtn.textContent = '提交中…';
      submitBtn.disabled = true;
    } else {
      submitBtn.textContent = submitBtn.dataset.original || '提交投稿';
      submitBtn.disabled = false;
    }
  }

  function resetForm() {
    ['subName', 'subImage', 'subProducer', 'subAuthor', 'subZzAuthor', 'subDownload', 'subPassword', 'subDesc']
      .forEach((id) => { App.$('#' + id).value = ''; });
  }

  async function submit(data) {
    return App.api('/api/submissions', {
      method: 'POST',
      body: data
    });
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!App.state.user) {
      App.showToast('请先登录后再投稿', 'error');
      App.Auth.openModal('login');
      return;
    }
    const data = readForm();
    const errors = validate(data);
    if (errors.length) {
      App.showToast(errors[0], 'error');
      return;
    }
    setBusy(true);
    try {
      await submit(data);
      App.showToast('投稿成功，已进入待审核队列', 'success');
      resetForm();
    } catch (err) {
      App.showToast(err.message || '提交失败，请稍后重试', 'error', 3400);
    } finally {
      setBusy(false);
    }
  });

  document.addEventListener('DOMContentLoaded', refresh);

  window.App.Submit = { refresh };
})();