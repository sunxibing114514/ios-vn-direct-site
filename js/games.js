/* 游戏库：加载、搜索、卡片渲染、下载与复制提取码 */

(function () {
  const App = window.App;

  const listEl = App.$('#gameList');
  const searchEl = App.$('#gameSearch');
  const emptyEl = App.$('#gameEmpty');
  const errorEl = App.$('#gameError');
  const retryBtn = App.$('#gameRetry');

  let games = [];
  let loading = false;

  function renderSkeleton() {
    listEl.innerHTML = '';
    const grid = document.createElement('div');
    grid.className = 'skeleton-grid';
    for (let i = 0; i < 8; i++) {
      const card = document.createElement('div');
      card.className = 'skeleton-card';
      card.innerHTML =
        '<div class="skeleton-cover"></div><div class="skeleton-lines">' +
        '<div class="skeleton-line w60"></div><div class="skeleton-line w40"></div>' +
        '<div class="skeleton-line w40"></div></div>';
      grid.appendChild(card);
    }
    listEl.appendChild(grid);
  }

  function coverHtml(game) {
    const fallback = App.escapeHtml((game.name || '?').slice(0, 1));
    const onErr =
      "this.style.display='none';var f=this.parentNode.querySelector('.cover-fallback');if(f)f.style.display='flex'";
    return (
      '<div class="game-cover">' +
      '<div class="cover-fallback" style="display:none">' + fallback + '</div>' +
      (game.image
        ? `<img src="${App.escapeHtml(game.image)}" alt="${App.escapeHtml(game.name)}" loading="lazy" referrerpolicy="no-referrer" onerror="${onErr}">`
        : '') +
      '</div>'
    );
  }

  function renderList() {
    const q = (searchEl.value || '').trim().toLowerCase();
    const filtered = q
      ? games.filter((g) => {
          const hay = [g.name, g.producer, g.author, g.zzauthor, g.description]
            .join(' ')
            .toLowerCase();
          return hay.includes(q);
        })
      : games;

    emptyEl.hidden = filtered.length > 0;
    errorEl.hidden = true;

    listEl.innerHTML = '';
    if (!filtered.length) return;

    const frag = document.createDocumentFragment();
    filtered.forEach((g) => {
      const card = document.createElement('article');
      card.className = 'game-card';
      card.setAttribute('aria-label', `游戏：${g.name}`);

      const meta = [];
      if (g.producer) meta.push(`<span class="tag">厂商 <b>${App.escapeHtml(g.producer)}</b></span>`);
      if (g.author) meta.push(`<span class="tag">移植 <b>${App.escapeHtml(g.author)}</b></span>`);
      if (g.zzauthor) meta.push(`<span class="tag">直装 <b>${App.escapeHtml(g.zzauthor)}</b></span>`);

      let actions = `<a class="btn btn-accent btn-sm" href="${App.escapeHtml(g.download)}" target="_blank" rel="noopener noreferrer nofollow" data-download="${g.id}">下载</a>`;
      if (g.password) {
        actions += `<button type="button" class="btn btn-ghost btn-sm" data-copy="${g.id}" aria-label="复制提取码">提取码</button>`;
      }

      card.innerHTML =
        coverHtml(g) +
        `<div class="game-body">
          <h3 class="game-name">${App.escapeHtml(g.name)}</h3>
          <div class="game-meta">${meta.join('')}</div>
          <p class="game-desc">${App.escapeHtml(g.description)}</p>
          <div class="game-actions">${actions}</div>
        </div>`;
      frag.appendChild(card);
    });
    listEl.appendChild(frag);
  }

  function handleCopy(e) {
    const btn = e.target.closest('[data-copy]');
    if (!btn) return;
    const game = games.find((g) => g.id === btn.getAttribute('data-copy'));
    if (!game || !game.password) return;
    App.copyText(game.password).then((ok) => {
      App.showToast(ok ? `提取码已复制：${game.password}` : '复制失败，请手动复制', ok ? 'success' : 'error');
    });
  }

  function handleDownload(e) {
    const link = e.target.closest('[data-download]');
    if (!link) return;
    const game = games.find((g) => g.id === link.getAttribute('data-download'));
    App.track('download', 'home', game ? game.id : '');
  }

  async function loadGames() {
    loading = true;
    errorEl.hidden = true;
    emptyEl.hidden = true;
    renderSkeleton();
    try {
      const data = await App.api('/api/games');
      games = (data && data.games) || [];
      loading = false;
      renderList();
    } catch (err) {
      loading = false;
      listEl.innerHTML = '';
      errorEl.hidden = false;
      emptyEl.hidden = true;
    }
  }

  function init() {
    loadGames();
    searchEl.addEventListener('input', () => {
      renderList();
    });
    retryBtn.addEventListener('click', loadGames);
    listEl.addEventListener('click', (e) => {
      handleCopy(e);
      handleDownload(e);
    });
  }

  document.addEventListener('DOMContentLoaded', init);

  window.App.Games = { loadGames, renderList };
})();