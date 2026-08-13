/* 管理后台脚本：登录、投稿审核、游戏管理、用户管理、统计 */

(function () {
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  let adminToken = localStorage.getItem('vn_admin_token') || '';
  let currentEditGameId = null;

  const toastWrap = $('#adminToastWrap');

  function showToast(message, type = 'info', duration = 2600) {
    const icons = {
      success: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>',
      error: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>',
      info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>'
    };
    const el = document.createElement('div');
    el.className = `toast toast-${type}`;
    el.innerHTML = icons[type] || icons.info;
    const text = document.createElement('span');
    text.textContent = message;
    el.appendChild(text);
    toastWrap.appendChild(el);
    setTimeout(() => {
      el.classList.add('out');
      setTimeout(() => el.remove(), 260);
    }, duration);
  }

  function esc(str) {
    return String(str == null ? '' : str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '\u0026quot;').replace(/'/g, '&#39;');
  }

  async function api(path, options = {}) {
    const opts = { ...options };
    opts.headers = { ...(opts.headers || {}) };
    if (opts.body && typeof opts.body !== 'string') {
      opts.headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(opts.body);
    }
    if (adminToken) opts.headers.Authorization = `Bearer ${adminToken}`;
    let res;
    try {
      res = await fetch(path, opts);
    } catch (e) {
      throw new Error('网络请求失败');
    }
    let data = null;
    try {
      data = await res.json();
    } catch (e) {
      data = null;
    }
    if (!res.ok) {
      const err = new Error((data && data.message) || `请求失败（${res.status}）`);
      err.status = res.status;
      err.code = data && data.code;
      throw err;
    }
    return data && data.data !== undefined ? data.data : data;
  }

  function fmtTime(ts) {
    if (!ts) return '—';
    const d = new Date(ts);
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  }

  const statusMap = {
    pending: { text: '待审核', cls: 'status-pending' },
    approved: { text: '已通过', cls: 'status-approved' },
    rejected: { text: '已拒绝', cls: 'status-rejected' }
  };

  /* ---------- 登录 / 会话 ---------- */
  function showLogin() {
    $('#adminLogin').classList.remove('hidden');
    $('#adminApp').classList.add('hidden');
  }

  function showApp() {
    $('#adminLogin').classList.add('hidden');
    $('#adminApp').classList.remove('hidden');
    loadSubmissions();
    loadGames();
    loadUsers();
    loadStats();
  }

  async function checkSession() {
    if (!adminToken) return showLogin();
    try {
      const data = await api('/api/admin/session');
      if (data && data.authenticated) {
        showApp();
      } else {
        adminToken = '';
        localStorage.removeItem('vn_admin_token');
        showLogin();
      }
    } catch (e) {
      adminToken = '';
      localStorage.removeItem('vn_admin_token');
      showLogin();
    }
  }

  $('#adminLoginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = $('#adminUsername').value.trim();
    const password = $('#adminPassword').value;
    const errEl = $('#adminLoginError');
    errEl.hidden = true;
    if (!username || !password) {
      errEl.textContent = '请输入账号和密码';
      errEl.hidden = false;
      return;
    }
    const btn = $('#adminLoginBtn');
    btn.disabled = true;
    btn.textContent = '登录中…';
    try {
      const data = await api('/api/admin/auth', {
        method: 'POST',
        body: { username, password }
      });
      adminToken = data.token;
      localStorage.setItem('vn_admin_token', data.token);
      showToast('登录成功', 'success');
      showApp();
    } catch (err) {
      errEl.textContent = err.message;
      errEl.hidden = false;
    } finally {
      btn.disabled = false;
      btn.textContent = '登录';
    }
  });

  $('#adminLogoutBtn').addEventListener('click', async () => {
    adminToken = '';
    localStorage.removeItem('vn_admin_token');
    showToast('已退出登录', 'info');
    showLogin();
  });

  /* ---------- Tab 切换 ---------- */
  $$('.admin-nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tab = btn.getAttribute('data-tab');
      $$('.admin-nav-btn').forEach((b) => b.classList.toggle('active', b === btn));
      $$('.admin-panel').forEach((p) => p.classList.toggle('hidden', p.getAttribute('data-panel') !== tab));
    });
  });

  /* ---------- 投稿审核 ---------- */
  async function loadSubmissions() {
    const list = $('#submissionList');
    list.innerHTML = '<p class="empty-state">加载中…</p>';
    try {
      const data = await api('/api/admin/submissions');
      const subs = (data && data.submissions) || [];
      renderSubmissions(subs);
      const pending = subs.filter((s) => s.status === 'pending').length;
      const badge = $('#pendingBadge');
      badge.hidden = pending === 0;
      badge.textContent = pending;
    } catch (err) {
      if (err.status === 401) return handleAuthFail();
      list.innerHTML = `<div class="empty-state"><p>加载失败：${esc(err.message)}</p></div>`;
    }
  }

  function renderSubmissions(subs) {
    const list = $('#submissionList');
    list.innerHTML = '';
    if (!subs.length) {
      list.innerHTML = '<div class="empty-state"><p>暂无投稿</p></div>';
      return;
    }
    subs.forEach((s) => {
      const st = statusMap[s.status] || statusMap.pending;
      const card = document.createElement('div');
      card.className = 'submission-card';
      const actions = [];
      if (s.status === 'pending') {
        actions.push(`<button type="button" class="btn btn-success btn-sm" data-act="approve" data-id="${esc(s.id)}">通过</button>`);
        actions.push(`<button type="button" class="btn btn-danger btn-sm" data-act="reject" data-id="${esc(s.id)}">拒绝</button>`);
      }
      actions.push(`<button type="button" class="btn btn-ghost btn-sm" data-act="edit" data-id="${esc(s.id)}">编辑</button>`);
      if (s.status !== 'approved') {
        actions.push(`<button type="button" class="btn btn-ghost btn-sm" data-act="delete" data-id="${esc(s.id)}">删除</button>`);
      }

      card.innerHTML =
        `<div class="submission-top">
          <div>
            <div class="submission-name">${esc(s.name)}</div>
            <div class="submission-meta" style="margin-top:6px">
              <span class="status-tag ${st.cls}">${st.text}</span>
              <span class="tag">厂商 <b>${esc(s.producer)}</b></span>
              <span class="tag">移植 <b>${esc(s.author)}</b></span>
              ${s.zzauthor ? `<span class="tag">直装 <b>${esc(s.zzauthor)}</b></span>` : ''}
            </div>
          </div>
          <div class="submission-info" style="text-align:right">
            <div>提交：<b>${esc(s.submitterName)}</b>（${esc(s.submitterEmail)}）</div>
            <div>时间：${fmtTime(s.submittedAt)}</div>
          </div>
        </div>
        <div class="submission-info">
          ${s.download ? `下载：<a href="${esc(s.download)}" target="_blank" rel="noopener noreferrer nofollow">${esc(s.download)}</a>` : '下载：—'}
          ${s.password ? ` ｜ 提取码：<b>${esc(s.password)}</b>` : ''}
        </div>
        <div class="submission-desc">${esc(s.description)}</div>
        <div class="submission-actions">${actions.join('')}</div>`;
      list.appendChild(card);
    });
  }

  $('#submissionList').addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const id = btn.getAttribute('data-id');
    const act = btn.getAttribute('data-act');
    try {
      if (act === 'approve') {
        await api(`/api/admin/submissions/${id}?action=approve`, { method: 'PATCH' });
        showToast('已通过，已加入游戏库', 'success');
      } else if (act === 'reject') {
        await api(`/api/admin/submissions/${id}?action=reject`, { method: 'PATCH' });
        showToast('已拒绝该投稿', 'info');
      } else if (act === 'edit') {
        openGameModal(null, id);
        return;
      } else if (act === 'delete') {
        if (!confirm('确定删除这条投稿吗？')) return;
        await api(`/api/admin/submissions/${id}`, { method: 'DELETE' });
        showToast('已删除', 'info');
      }
      loadSubmissions();
    } catch (err) {
      if (err.status === 401 || err.status === 403) return handleAuthFail();
      showToast(err.message, 'error');
    }
  });

  $('#refreshSubmissions').addEventListener('click', loadSubmissions);

  /* ---------- 游戏管理 ---------- */
  async function loadGames() {
    const list = $('#gameAdminList');
    list.innerHTML = '<p class="empty-state">加载中…</p>';
    try {
      const data = await api('/api/admin/games');
      const games = (data && data.games) || [];
      renderGameList(games);
    } catch (err) {
      if (err.status === 401 || err.status === 403) return handleAuthFail();
      list.innerHTML = `<div class="empty-state"><p>加载失败：${esc(err.message)}</p></div>`;
    }
  }

  function renderGameList(games) {
    const list = $('#gameAdminList');
    list.innerHTML = '';
    if (!games.length) {
      list.innerHTML = '<div class="empty-state"><p>暂无游戏数据</p></div>';
      return;
    }
    games.forEach((g) => {
      const card = document.createElement('div');
      card.className = 'admin-game-card';
      card.innerHTML =
        `${g.image ? `<img class="admin-game-cover" src="${esc(g.image)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display='none'">` : '<div class="admin-game-cover"></div>'}` +
        `<div class="admin-game-body">
          <div class="admin-game-name">${esc(g.name)}</div>
          <div class="admin-game-meta">厂商 ${esc(g.producer)} ｜ 移植 ${esc(g.author)}</div>
          <div class="admin-game-meta">${g.zzauthor ? `直装 ${esc(g.zzauthor)}` : '无直装作者'} ｜ ${fmtTime(g.createdAt)}</div>
          <div class="admin-game-actions">
            <button type="button" class="btn btn-ghost btn-sm" data-gact="edit" data-id="${esc(g.id)}">编辑</button>
            <button type="button" class="btn btn-danger btn-sm" data-gact="delete" data-id="${esc(g.id)}">删除</button>
          </div>
        </div>`;
      list.appendChild(card);
    });
  }

  $('#gameAdminList').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-gact]');
    if (!btn) return;
    const id = btn.getAttribute('data-id');
    if (btn.getAttribute('data-gact') === 'edit') openGameModal(id);
    else deleteGame(id);
  });

  async function deleteGame(id) {
    if (!confirm('确定删除该游戏吗？删除后前台将不再展示。')) return;
    try {
      await api(`/api/admin/games/${id}`, { method: 'DELETE' });
      showToast('游戏已删除', 'info');
      loadGames();
    } catch (err) {
      if (err.status === 401 || err.status === 403) return handleAuthFail();
      showToast(err.message, 'error');
    }
  }

  $('#addGameBtn').addEventListener('click', () => openGameModal(null));

  function openGameModal(gameId, submissionId) {
    currentEditGameId = gameId;
    $('#gameModalTitle').textContent = gameId ? '编辑游戏' : '新增游戏';
    const form = $('#gameForm');
    form.reset();
    $('#gameFormError').hidden = true;

    const fill = (data) => {
      $('#gName').value = data.name || '';
      $('#gImage').value = data.image || '';
      $('#gProducer').value = data.producer || '';
      $('#gAuthor').value = data.author || '';
      $('#gZzAuthor').value = data.zzauthor || '';
      $('#gDownload').value = data.download || '';
      $('#gPassword').value = data.password || '';
      $('#gDesc').value = data.description || '';
    };

    if (gameId) {
      api(`/api/admin/games`).then((data) => {
        const g = (data.games || []).find((x) => x.id === gameId);
        if (g) fill(g);
      }).catch(() => {});
    } else if (submissionId) {
      api('/api/admin/submissions').then((data) => {
        const s = (data.submissions || []).find((x) => x.id === submissionId);
        if (s) {
          fill({
            name: s.name, image: s.image, producer: s.producer, author: s.author,
            zzauthor: s.zzauthor, download: s.download, password: s.password, description: s.description
          });
          $('#gameModalTitle').textContent = '编辑投稿内容';
          currentEditGameId = null;
          $('#gameForm').dataset.submissionId = submissionId;
        }
      }).catch(() => {});
    } else {
      $('#gameForm').dataset.submissionId = '';
    }

    $('#gameModal').hidden = false;
    document.body.style.overflow = 'hidden';
    setTimeout(() => $('#gName').focus(), 60);
  }

  $('#gameModalClose').addEventListener('click', closeGameModal);
  $('#gameModal').addEventListener('click', (e) => {
    if (e.target === $('#gameModal')) closeGameModal();
  });

  function closeGameModal() {
    $('#gameModal').hidden = true;
    document.body.style.overflow = '';
    $('#gameForm').dataset.submissionId = '';
    currentEditGameId = null;
  }

  $('#gameForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = $('#gameFormError');
    errEl.hidden = true;

    const body = {
      name: $('#gName').value.trim(),
      image: $('#gImage').value.trim(),
      producer: $('#gProducer').value.trim(),
      author: $('#gAuthor').value.trim(),
      zzauthor: $('#gZzAuthor').value.trim(),
      download: $('#gDownload').value.trim(),
      password: $('#gPassword').value.trim(),
      description: $('#gDesc').value.trim()
    };
    if (!body.name || !body.producer || !body.author || !body.download || !body.image || !body.description) {
      errEl.textContent = '请填写所有必填项';
      errEl.hidden = false;
      return;
    }

    const btn = $('#gameSaveBtn');
    btn.disabled = true;
    btn.textContent = '保存中…';
    try {
      const subId = $('#gameForm').dataset.submissionId;
      if (subId) {
        await api(`/api/admin/submissions/${subId}`, { method: 'PUT', body });
        showToast('投稿内容已更新', 'success');
      } else if (currentEditGameId) {
        await api(`/api/admin/games/${currentEditGameId}`, { method: 'PUT', body });
        showToast('游戏已更新', 'success');
      } else {
        await api('/api/admin/games', { method: 'POST', body });
        showToast('游戏已新增', 'success');
      }
      closeGameModal();
      loadGames();
      loadSubmissions();
    } catch (err) {
      if (err.status === 401 || err.status === 403) return handleAuthFail();
      errEl.textContent = err.message;
      errEl.hidden = false;
    } finally {
      btn.disabled = false;
      btn.textContent = '保存';
    }
  });

  /* ---------- 用户管理 ---------- */
  async function loadUsers() {
    const tbody = $('#userTableBody');
    tbody.innerHTML = '<tr><td colspan="5" class="empty-state">加载中…</td></tr>';
    try {
      const data = await api('/api/admin/users');
      const users = (data && data.users) || [];
      renderUsers(users);
    } catch (err) {
      if (err.status === 401 || err.status === 403) return handleAuthFail();
      tbody.innerHTML = `<tr><td colspan="5" class="empty-state">加载失败：${esc(err.message)}</td></tr>`;
    }
  }

  function renderUsers(users) {
    const tbody = $('#userTableBody');
    tbody.innerHTML = '';
    if (!users.length) {
      tbody.innerHTML = '<tr><td colspan="5" class="empty-state">暂无用户</td></tr>';
      return;
    }
    users.forEach((u) => {
      const tr = document.createElement('tr');
      const statusCls = u.status === 'active' ? 'active' : 'disabled';
      const statusText = u.status === 'active' ? '正常' : '已禁用';
      const actBtn = u.status === 'active'
        ? `<button type="button" class="btn btn-danger btn-sm" data-uact="disable" data-id="${esc(u.id)}">禁用</button>`
        : `<button type="button" class="btn btn-success btn-sm" data-uact="enable" data-id="${esc(u.id)}">启用</button>`;
      tr.innerHTML =
        `<td><b>${esc(u.username)}</b>${u.role === 'admin' ? ' <span class="tag">管理员</span>' : ''}</td>
         <td>${esc(u.email)}</td>
         <td><span class="user-status ${statusCls}">${statusText}</span></td>
         <td>${fmtTime(u.createdAt)}</td>
         <td>${actBtn}</td>`;
      tbody.appendChild(tr);
    });
  }

  $('#userTableBody').addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-uact]');
    if (!btn) return;
    const id = btn.getAttribute('data-id');
    const act = btn.getAttribute('data-uact');
    const status = act === 'disable' ? 'disabled' : 'active';
    try {
      await api(`/api/admin/users/${id}`, { method: 'PATCH', body: { status } });
      showToast(status === 'disabled' ? '用户已禁用' : '用户已启用', 'success');
      loadUsers();
    } catch (err) {
      if (err.status === 401 || err.status === 403) return handleAuthFail();
      showToast(err.message, 'error');
    }
  });

  $('#refreshUsers').addEventListener('click', loadUsers);

  /* ---------- 统计 ---------- */
  async function loadStats() {
    try {
      const data = await api('/api/admin/stats');
      $('#statPageView').textContent = (data.pageView || 0).toLocaleString();
      $('#statDownload').textContent = (data.download || 0).toLocaleString();
      $('#statTodayPage').textContent = (data.todayPage || 0).toLocaleString();
      $('#statTodayDownload').textContent = (data.todayDownload || 0).toLocaleString();
    } catch (err) {
      if (err.status === 401 || err.status === 403) return handleAuthFail();
    }
  }

  $('#refreshStats').addEventListener('click', loadStats);

  /* ---------- 鉴权失败 ---------- */
  function handleAuthFail() {
    adminToken = '';
    localStorage.removeItem('vn_admin_token');
    showToast('登录已失效，请重新登录', 'error');
    setTimeout(showLogin, 500);
  }

  /* 初始化 */
  document.addEventListener('DOMContentLoaded', checkSession);
})();