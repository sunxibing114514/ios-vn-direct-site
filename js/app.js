/* 全局工具：导航、Toast、统计、通用函数 */

const App = (() => {
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  const state = {
    currentPage: 'home',
    user: null,
    token: localStorage.getItem('vn_token') || ''
  };

  const toastWrap = $('#toastWrap');

  function showToast(message, type = 'info', duration = 2600) {
    const icons = {
      success: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>',
      error: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>',
      info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>'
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

  function navigate(page) {
    if (!page) return;
    state.currentPage = page;
    $$('.page').forEach((p) => { p.hidden = p.dataset.page !== page; });
    $$('[data-nav]').forEach((btn) => {
      const target = btn.getAttribute('data-nav');
      btn.classList.toggle('active', target === page || (page === 'login' && target === 'login'));
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function bindNav() {
    document.addEventListener('click', (e) => {
      const navBtn = e.target.closest('[data-nav]');
      if (!navBtn) return;
      const target = navBtn.getAttribute('data-nav');
      if (target === 'login') {
        e.preventDefault();
        if (state.user) {
          navigate('home');
        } else {
          App.Auth.openModal('login');
        }
        return;
      }
      e.preventDefault();
      navigate(target);
    });
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(() => true).catch(() => fallbackCopy(text));
    }
    return Promise.resolve(fallbackCopy(text));
  }

  function fallbackCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (e) {
      ok = false;
    }
    ta.remove();
    return ok;
  }

  async function api(path, options = {}) {
    const opts = { ...options };
    opts.headers = { ...(opts.headers || {}) };
    if (opts.body && typeof opts.body !== 'string') {
      opts.headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(opts.body);
    }
    if (state.token && !opts.headers.Authorization) {
      opts.headers.Authorization = `Bearer ${state.token}`;
    }
    let res;
    try {
      res = await fetch(path, opts);
    } catch (err) {
      throw new Error('网络请求失败，请检查网络后重试');
    }
    let data = null;
    try {
      data = await res.json();
    } catch (e) {
      data = null;
    }
    if (!res.ok) {
      const msg = (data && data.message) || `请求失败（${res.status}）`;
      const err = new Error(msg);
      err.status = res.status;
      err.code = data && data.code;
      throw err;
    }
    return data && data.data !== undefined ? data.data : data;
  }

  /* 访问统计 */
  function track(type, page, gameId) {
    try {
      fetch('/api/stats', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type, page, gameId })
      }).catch(() => {});
    } catch (e) {
      /* ignore */
    }
  }

  async function loadStats() {
    try {
      const data = await api('/api/admin/stats');
      const visits = data && data.pageView;
      const downloads = data && data.download;
      if (typeof visits === 'number') $('#statVisits').textContent = visits.toLocaleString();
      if (typeof downloads === 'number') $('#statDownloads').textContent = downloads.toLocaleString();
    } catch (e) {
      /* 非管理员或未部署时不显示 */
    }
  }

  /* umami */
  function initUmami() {
    if (!window.__UMAMI__) return;
    const { websiteId, host } = window.__UMAMI__;
    if (websiteId && websiteId.startsWith('{')) return;
    try {
      const s = document.createElement('script');
      s.async = true;
      s.src = `${host || 'https://analytics.example.com'}/script.js`;
      s.setAttribute('data-website-id', websiteId);
      document.head.appendChild(s);
    } catch (e) {
      /* ignore */
    }
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '\u0026quot;').replace(/'/g, '&#39;');
  }

  function init() {
    bindNav();
    initUmami();
    track('page', 'home');
    loadStats();
    const hash = window.location.hash.replace('#', '');
    if (hash && ['home', 'games', 'submit', 'friends'].includes(hash)) {
      navigate(hash);
    } else {
      navigate('home');
    }
  }

  document.addEventListener('DOMContentLoaded', init);

  return {
    $, $$, state, navigate, showToast, copyText, api, track, escapeHtml, init
  };
})();

window.App = App;