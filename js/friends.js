/* 友链：从内嵌 JSON 读取并渲染 */

(function () {
  const App = window.App;

  const grid = App.$('#friendGrid');

  window.__FRIENDS__ = window.__FRIENDS__ || [
    { name: 'CG 资源网', image: 'https://placehold.co/200x200/3a3f47/ffffff?text=CG', link: 'https://example.com/cg' },
    { name: '网盘搜索引擎', image: 'https://placehold.co/200x200/3a3f47/ffffff?text=V2', link: 'https://example.com/v2' },
    { name: '汉化组主页', image: 'https://placehold.co/200x200/3a3f47/ffffff?text=Han', link: 'https://example.com/hanhua' },
    { name: '开发者文档', image: 'https://placehold.co/200x200/3a3f47/ffffff?text=Dev', link: 'https://example.com/dev' },
    { name: '社区论坛', image: 'https://placehold.co/200x200/3a3f47/ffffff?text=BBS', link: 'https://example.com/bbs' }
  ];

  function render() {
    const links = (window.__FRIENDS__ || []).filter((f) => f && f.link && f.name);
    grid.innerHTML = '';
    const frag = document.createDocumentFragment();
    links.forEach((f) => {
      const a = document.createElement('a');
      a.className = 'friend-card';
      a.href = f.link;
      a.target = '_blank';
      a.rel = 'noopener noreferrer nofollow';
      a.setAttribute('aria-label', `访问友链：${f.name}`);
      const img = document.createElement('img');
      img.className = 'friend-logo';
      img.src = f.image || '';
      img.alt = f.name;
      img.loading = 'lazy';
      img.referrerPolicy = 'no-referrer';
      img.onerror = () => { img.outerHTML = `<span class="friend-logo" style="display:flex;align-items:center;justify-content:center;font-weight:700">${App.escapeHtml((f.name || '?').slice(0, 1))}</span>`; };
      const name = document.createElement('span');
      name.className = 'friend-name';
      name.textContent = f.name;
      a.appendChild(img);
      a.appendChild(name);
      frag.appendChild(a);
    });
    grid.appendChild(frag);
  }

  async function loadFromApi() {
    try {
      const res = await fetch('/data/friends.json', { headers: { Accept: 'application/json' } });
      if (res.ok) {
        const data = await res.json();
        if (data && Array.isArray(data.links) && data.links.length) {
          window.__FRIENDS__ = data.links;
          render();
        }
      }
    } catch (e) {
      /* 使用内嵌数据 */
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    render();
    loadFromApi();
  });
})();