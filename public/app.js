const state = {
  user: null,
  games: [],
  links: [],
  admin: null
};

const app = document.querySelector("#app");
const toast = document.querySelector("#toast");
const modal = document.querySelector("#modal");

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
}
function showToast(message, type = "") {
  toast.textContent = message;
  toast.className = `toast show ${type}`;
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.className = "toast", 2800);
}
async function api(path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (options.body && !headers.has("content-type")) headers.set("content-type", "application/json");
  const res = await fetch(path, { ...options, headers, credentials: "same-origin" });
  let data = {};
  try { data = await res.json(); } catch {}
  if (!res.ok) throw new Error(data.error || "请求失败");
  return data;
}
function track(name, data = {}) {
  try {
    if (window.umami && typeof window.umami.track === "function") window.umami.track(name, data);
  } catch {}
}
function setActiveNav(path) {
  document.querySelectorAll("[data-nav]").forEach(a => a.classList.toggle("active",
    (path === "/" && a.dataset.nav === "home") || (path.startsWith("/games") && a.dataset.nav === "games") ||
    (path.startsWith("/submit") && a.dataset.nav === "submit") || (path.startsWith("/links") && a.dataset.nav === "links")
  ));
}
function route() {
  const path = location.pathname.replace(/\/+$/, "") || "/";
  setActiveNav(path);
  if (path === "/") return renderHome();
  if (path === "/games") return renderGames();
  if (path === "/submit") return renderSubmit();
  if (path === "/links") return renderLinks();
  if (path === "/login") return renderAuth("login");
  if (path === "/register") return renderAuth("register");
  if (path === "/account") return renderAccount();
  if (path === "/hjymanage") return renderAdmin();
  if (path === "/game") return renderGameDetail(new URLSearchParams(location.search).get("id"));
  return renderNotFound();
}
function navigate(path) {
  history.pushState({}, "", path);
  route();
  window.scrollTo({ top: 0, behavior: "smooth" });
}
document.addEventListener("click", e => {
  const link = e.target.closest("[data-link]");
  if (link && link.origin === location.origin) {
    e.preventDefault();
    navigate(new URL(link.href).pathname + new URL(link.href).search);
  }
});
window.addEventListener("popstate", route);

async function loadUser() {
  try {
    const data = await api("/api/auth/me");
    state.user = data.user || null;
  } catch { state.user = null; }
  updateUserNav();
}
function updateUserNav() {
  const btn = document.querySelector("#userNav");
  if (!btn) return;
  btn.innerHTML = state.user
    ? `<span class="icon">◎</span><span>${escapeHtml(state.user.username)}</span>`
    : `<span class="icon">◎</span><span>登录/注册</span>`;
  btn.onclick = () => navigate(state.user ? "/account" : "/login");
}
async function loadPublicData() {
  const [games, links] = await Promise.all([
    api("/api/games"),
    api("/api/links").catch(() => ({ links: [] }))
  ]);
  state.games = games.games || [];
  state.links = links.links || [];
}
function homeHtml() {
  return `
    <section class="hero">
      <div class="eyebrow">iOS Visual Novel Direct</div>
      <h1>把故事装进你的 iPhone。</h1>
      <p>一个简洁、克制的 iOS 视觉小说直装资源站。浏览游戏、搜索作品、获取下载信息，也欢迎注册后提交新的资源。</p>
      <div class="actions">
        <a class="btn primary" href="/games" data-link>进入游戏库</a>
        <a class="btn" href="/submit" data-link>提交投稿</a>
      </div>
    </section>
    <section class="glass-card info-card">
      <h2>网站说明</h2>
      <p>本站以公开网络资源整理与索引为主，不托管或保证第三方下载内容的完整性、可用性及安全性。游戏条目中的下载地址、封面及相关信息可能来自互联网。</p>
      <p>资源仅供学习、研究与交流，请自行判断下载内容的合法性和安全性，并遵守所在地法律法规以及相关版权规则。</p>
      <p>如你是资源权利人，发现本站收录内容存在权利问题，请通过站点提供的联系方式联系管理者处理。下载后请在 24 小时内删除。</p>
    </section>
    <section class="glass-card info-card">
      <h2>访问统计</h2>
      <p>本站使用 Umami 统计匿名访问人数与访问次数；资源下载按钮会记录对应资源的跳转事件，用于了解资源热度。统计配置未启用时不会加载第三方统计脚本。</p>
      <div class="notice disclaimer">提示：Umami 的统计配置属于公开站点配置，不应放置任何私密 API Key、数据库密码或管理 Token。</div>
    </section>
    <section class="glass-card info-card">
      <h2>免责声明</h2>
      <p class="disclaimer">本站不对第三方资源的版权归属、内容质量、下载速度、持续可用性或由第三方资源造成的损失承担保证责任。用户应对自己的访问、下载和使用行为负责。</p>
    </section>`;
}
async function renderHome() {
  app.innerHTML = homeHtml();
  loadUmami();
}
async function renderGames() {
  app.innerHTML = `
    <section>
      <div class="section-head"><div><div class="eyebrow">Library</div><h1 class="section-title">游戏库</h1></div></div>
      <div class="search-box"><span class="search-icon">⌕</span><input id="gameSearch" aria-label="搜索游戏" placeholder="搜索游戏名称、厂商、作者"></div>
      <div id="gamesArea"><div class="skeleton-grid">${Array.from({length:4},()=>"<div class='skeleton'></div>").join("")}</div></div>
    </section>`;
  try {
    await loadPublicData();
    const render = () => {
      const q = document.querySelector("#gameSearch").value.trim().toLowerCase();
      const items = state.games.filter(g => [g.name,g.producer,g.author,g.zzauthor].join(" ").toLowerCase().includes(q));
      const area = document.querySelector("#gamesArea");
      if (!items.length) { area.innerHTML = `<div class="glass-card empty">没有找到匹配的游戏。</div>`; return; }
      area.innerHTML = `<div class="games-grid">${items.map(gameCard).join("")}</div>`;
    };
    document.querySelector("#gameSearch").addEventListener("input", render);
    render();
  } catch (e) {
    document.querySelector("#gamesArea").innerHTML = `<div class="glass-card empty">游戏数据加载失败。<br><br><button class="btn primary" id="retryGames">重试</button></div>`;
    document.querySelector("#retryGames").onclick = renderGames;
  }
}
function gameCard(g) {
  return `<article class="game-card glass-card">
    <a class="cover-wrap" href="/game?id=${encodeURIComponent(g.id)}" data-link aria-label="查看 ${escapeHtml(g.name)}"><img loading="lazy" src="${escapeHtml(g.image)}" alt="${escapeHtml(g.name)} 封面" onerror="this.src='https://placehold.co/600x800/202020/ffffff?text=No+Cover'"></a>
    <div class="card-body">
      <div class="game-title">${escapeHtml(g.name)}</div>
      <div class="meta">
        <span class="tag">${escapeHtml(g.producer)}</span><span class="tag">${escapeHtml(g.author)}</span>${g.zzauthor ? `<span class="tag">${escapeHtml(g.zzauthor)}</span>` : ""}
      </div>
      <div class="desc">${escapeHtml(g.description)}</div>
      <div class="card-actions">
        <button class="btn primary small" data-download="${escapeHtml(g.id)}">下载</button>
        ${g.password ? `<button class="btn small" data-copy="${escapeHtml(g.id)}">复制提取码</button>` : ""}
      </div>
    </div>
  </article>`;
}
document.addEventListener("click", async e => {
  const download = e.target.closest("[data-download]");
  if (download) {
    const g = state.games.find(x => x.id === download.dataset.download);
    if (!g) return;
    track("download_click", { gameId:g.id, gameName:g.name });
    window.open(g.download, "_blank", "noopener,noreferrer");
  }
  const copy = e.target.closest("[data-copy]");
  if (copy) {
    const g = state.games.find(x => x.id === copy.dataset.copy);
    if (!g?.password) return;
    try { await navigator.clipboard.writeText(g.password); showToast("提取码已复制", "success"); track("copy_password", { gameId:g.id }); }
    catch { showToast("复制失败，请手动复制", "error"); }
  }
});
async function renderGameDetail(id) {
  if (!state.games.length) { try { await loadPublicData(); } catch {} }
  const g = state.games.find(x => x.id === id);
  if (!g) return renderNotFound();
  app.innerHTML = `<section class="glass-card info-card">
    <a class="btn small" href="/games" data-link>← 返回游戏库</a>
    <div style="display:grid;grid-template-columns:minmax(220px,320px) 1fr;gap:28px;margin-top:20px">
      <img src="${escapeHtml(g.image)}" alt="${escapeHtml(g.name)} 封面" style="width:100%;border-radius:16px;aspect-ratio:3/4;object-fit:cover">
      <div>
        <div class="eyebrow">Visual Novel</div><h1>${escapeHtml(g.name)}</h1>
        <div class="meta"><span class="tag">${escapeHtml(g.producer)}</span><span class="tag">${escapeHtml(g.author)}</span>${g.zzauthor?`<span class="tag">${escapeHtml(g.zzauthor)}</span>`:""}</div>
        <p style="color:var(--muted);line-height:1.8">${escapeHtml(g.description)}</p>
        <div class="actions" style="justify-content:flex-start">
          <button class="btn primary" data-download="${escapeHtml(g.id)}">打开下载</button>
          ${g.password?`<button class="btn" data-copy="${escapeHtml(g.id)}">复制提取码</button>`:""}
        </div>
      </div>
    </div>
  </section>`;
}
async function renderSubmit() {
  if (!state.user) {
    app.innerHTML = `<section class="glass-card user-card"><div class="user-avatar">＋</div><h1>登录后投稿</h1><p style="color:var(--muted);line-height:1.7">投稿功能只对注册并登录的普通用户开放。游客仍可浏览游戏库、搜索、下载和复制提取码。</p><div class="actions"><a class="btn primary" href="/login" data-link>登录</a><a class="btn" href="/register" data-link>注册</a></div></section>`;
    return;
  }
  app.innerHTML = submitFormHtml();
  bindSubmitForm();
}
function submitFormHtml() {
  return `<section class="glass-card form-card">
    <div class="eyebrow">Submission</div><h1>提交投稿</h1><p>提交后会进入待审核状态，管理员审核通过后才会公开到游戏库。</p>
    <div class="notice"><strong>B站：</strong>花间逢月 1592153837</div>
    <form id="submitForm" class="form-grid">
      ${field("name","游戏名称",true)}${field("image","封面图链接",true,"url")}${field("producer","游戏生产商",true)}${field("author","移植作者",true)}${field("zzauthor","直装作者",false)}${field("download","下载链接",true,"url")}${field("password","提取码",false)}${field("description","简介",true,"textarea")}
      <button class="btn primary" id="submitBtn" type="submit">提交投稿</button>
    </form>
  </section>`;
}
function field(name,label,required=false,type="text") {
  const input = type === "textarea" ? `<textarea name="${name}" ${required?"required":""}></textarea>` : `<input name="${name}" type="${type}" ${required?"required":""} autocomplete="off">`;
  return `<div class="field"><label>${escapeHtml(label)} ${required?'<span class="required">*</span>':""}</label>${input}</div>`;
}
function bindSubmitForm() {
  document.querySelector("#submitForm").addEventListener("submit", async e => {
    e.preventDefault();
    const btn = document.querySelector("#submitBtn"); btn.disabled = true; btn.textContent = "提交中…";
    const payload = Object.fromEntries(new FormData(e.currentTarget).entries());
    try {
      await api("/api/submissions", { method:"POST", body:JSON.stringify(payload) });
      showToast("投稿已提交，等待审核", "success"); track("submission_created");
      e.currentTarget.reset();
    } catch (err) { showToast(err.message, "error"); }
    finally { btn.disabled = false; btn.textContent = "提交投稿"; }
  });
}
function renderAuth(mode) {
  const login = mode === "login";
  app.innerHTML = `<section class="glass-card form-card" style="max-width:520px">
    <div class="eyebrow">Account</div><h1>${login?"登录":"注册"}</h1><p>${login?"使用用户名或邮箱登录。":"注册后即可提交投稿。邮箱与用户名需全局唯一。"}</p>
    <div class="tabbar"><button class="${login?"active":""}" id="loginTab">登录</button><button class="${!login?"active":""}" id="registerTab">注册</button></div>
    <form id="authForm" class="form-grid">
      ${login ? field("identifier","用户名或邮箱",true) : `${field("username","用户名",true)}${field("email","邮箱",true,"email")}`}
      ${field("password","密码",true,"password")}
      ${!login ? field("confirmPassword","确认密码",true,"password") : ""}
      <button class="btn primary" id="authBtn" type="submit">${login?"登录":"注册"}</button>
    </form>
  </section>`;
  document.querySelector("#loginTab").onclick=()=>navigate("/login");
  document.querySelector("#registerTab").onclick=()=>navigate("/register");
  document.querySelector("#authForm").onsubmit=async e=>{
    e.preventDefault(); const btn=document.querySelector("#authBtn"); btn.disabled=true; btn.textContent=login?"登录中…":"注册中…";
    const payload=Object.fromEntries(new FormData(e.currentTarget).entries());
    try {
      const data=await api(login?"/api/auth/login":"/api/auth/register",{method:"POST",body:JSON.stringify(payload)});
      state.user=data.user; updateUserNav(); showToast(login?"登录成功":"注册成功","success"); track(login?"login":"register"); navigate(login?"/submit":"/");
    } catch(err) { showToast(err.message,"error"); }
    finally { btn.disabled=false; btn.textContent=login?"登录":"注册"; }
  };
}
function renderAccount() {
  if (!state.user) return navigate("/login");
  app.innerHTML = `<section class="glass-card user-card"><div class="user-avatar">◎</div><h1>${escapeHtml(state.user.username)}</h1><p style="color:var(--muted)">${escapeHtml(state.user.email)}</p><div class="actions"><a class="btn primary" href="/submit" data-link>去投稿</a><button class="btn danger" id="logout">退出登录</button></div></section>`;
  document.querySelector("#logout").onclick=async()=>{
    try { await api("/api/auth/logout",{method:"POST"}); } catch {}
    state.user=null; updateUserNav(); showToast("已退出登录","success"); navigate("/");
  };
}
async function renderLinks() {
  app.innerHTML=`<section><div class="eyebrow">Links</div><h1 class="section-title">友链</h1><div id="linksArea" class="links-grid"></div></section>`;
  try {
    await loadPublicData();
    document.querySelector("#linksArea").innerHTML=state.links.map(x=>`<a class="link-card glass-card" href="${escapeHtml(x.link)}" target="_blank" rel="noopener noreferrer"><img src="${escapeHtml(x.image)}" alt="${escapeHtml(x.name)}"><div>${escapeHtml(x.name)}</div></a>`).join("") || `<div class="glass-card empty" style="grid-column:1/-1">暂无友链。</div>`;
  } catch { document.querySelector("#linksArea").innerHTML=`<div class="glass-card empty" style="grid-column:1/-1">友链加载失败。</div>`; }
}
async function renderAdmin() {
  if (!state.admin) {
    app.innerHTML = adminLoginHtml();
    document.querySelector("#adminLogin").onsubmit = async e => {
      e.preventDefault(); const btn=e.currentTarget.querySelector("button"); btn.disabled=true; btn.textContent="登录中…";
      const p=Object.fromEntries(new FormData(e.currentTarget).entries());
      try { const d=await api("/api/admin/login",{method:"POST",body:JSON.stringify(p)}); state.admin=d.admin; showToast("管理员登录成功","success"); renderAdmin(); }
      catch(err){showToast(err.message,"error");}
      finally{btn.disabled=false;btn.textContent="管理员登录";}
    };
    return;
  }
  await renderAdminDashboard();
}
function adminLoginHtml(){return `<section class="glass-card form-card" style="max-width:500px"><div class="eyebrow">Private Area</div><h1>管理后台</h1><p>管理员会话与普通用户会话完全隔离。</p><form id="adminLogin" class="form-grid">${field("username","管理员账号",true)}${field("password","管理员密码",true,"password")}<button class="btn primary">管理员登录</button></form></section>`}
async function renderAdminDashboard() {
  app.innerHTML=`<div class="admin-layout"><aside class="glass-card admin-side"><button class="btn" id="tabSub">投稿审核</button><button class="btn" id="tabGames">游戏管理</button><button class="btn" id="tabUsers">用户管理</button><button class="btn danger" id="adminLogout">退出</button></aside><section class="admin-content" id="adminContent"><div class="loading">加载中…</div></section></div>`;
  document.querySelector("#adminLogout").onclick=async()=>{try{await api("/api/admin/logout",{method:"POST"});}catch{} state.admin=null;renderAdmin();};
  document.querySelector("#tabSub").onclick=adminSubmissions;
  document.querySelector("#tabGames").onclick=adminGames;
  document.querySelector("#tabUsers").onclick=adminUsers;
  await adminSubmissions();
}
async function adminSubmissions() {
  const c=document.querySelector("#adminContent"); c.innerHTML=`<div class="glass-card info-card"><h2>待审核投稿</h2><div class="loading">加载中…</div></div>`;
  try {
    const d=await api("/api/admin/submissions");
    c.innerHTML=`<div class="glass-card info-card"><h2>投稿审核</h2><div class="table-scroll"><table class="data-table"><thead><tr><th>游戏</th><th>提交者</th><th>状态</th><th>时间</th><th>操作</th></tr></thead><tbody>${(d.items||[]).map(x=>`<tr><td><strong>${escapeHtml(x.name)}</strong><br><span class="disclaimer">${escapeHtml(x.producer)} / ${escapeHtml(x.author)}</span></td><td>${escapeHtml(x.username||"")}</td><td><span class="status ${x.status}">${escapeHtml(x.status)}</span></td><td>${escapeHtml(x.createdAt||"")}</td><td><button class="btn small success" data-review="${escapeHtml(x.id)}" data-status="approved">通过</button> <button class="btn small danger" data-review="${escapeHtml(x.id)}" data-status="rejected">拒绝</button></td></tr>`).join("")}</tbody></table></div></div>`;
  } catch(e){ c.innerHTML=`<div class="glass-card empty">${escapeHtml(e.message)}</div>`; }
}
document.addEventListener("click",async e=>{
  const r=e.target.closest("[data-review]"); if(!r)return;
  try{await api(`/api/admin/submissions/${encodeURIComponent(r.dataset.review)}`,{method:"PATCH",body:JSON.stringify({status:r.dataset.status})});showToast("审核状态已更新","success");adminSubmissions();}catch(err){showToast(err.message,"error");}
});
async function adminGames() {
  const c=document.querySelector("#adminContent"); c.innerHTML=`<div class="glass-card info-card"><h2>游戏管理</h2><div class="actions" style="justify-content:flex-start"><button class="btn primary" id="newGame">新增游戏</button></div><div class="table-scroll"><table class="data-table"><thead><tr><th>名称</th><th>厂商</th><th>作者</th><th>操作</th></tr></thead><tbody>${state.games.map(g=>`<tr><td>${escapeHtml(g.name)}</td><td>${escapeHtml(g.producer)}</td><td>${escapeHtml(g.author)}</td><td><button class="btn small" data-editgame="${escapeHtml(g.id)}">编辑</button> <button class="btn small danger" data-deletegame="${escapeHtml(g.id)}">删除</button></td></tr>`).join("")}</tbody></table></div></div>`;
  document.querySelector("#newGame").onclick=()=>openGameEditor();
}
document.addEventListener("click",async e=>{
  const edit=e.target.closest("[data-editgame]"); if(edit){const g=state.games.find(x=>x.id===edit.dataset.editgame);openGameEditor(g);}
  const del=e.target.closest("[data-deletegame]"); if(del){if(!confirm("确定删除这个游戏吗？"))return;try{await api(`/api/admin/games/${encodeURIComponent(del.dataset.deletegame)}`,{method:"DELETE"});await loadPublicData();showToast("已删除","success");adminGames();}catch(err){showToast(err.message,"error");}}
});
function openGameEditor(g={}) {
  modal.hidden=false;
  modal.innerHTML=`<div class="modal-card glass-card"><div class="section-head"><h2>${g.id?"编辑游戏":"新增游戏"}</h2><button class="btn small" id="closeModal">关闭</button></div><form id="gameEditor" class="form-grid">
    ${field("name","游戏名称",true)}${field("image","封面图链接",true,"url")}${field("producer","游戏生产商",true)}${field("author","移植作者",true)}${field("zzauthor","直装作者")} ${field("download","下载链接",true,"url")}${field("password","提取码")}${field("description","简介",true,"textarea")}
    <button class="btn primary">保存</button></form></div>`;
  document.querySelector("#closeModal").onclick=()=>modal.hidden=true;
  Object.entries(g).forEach(([k,v])=>{const el=document.querySelector(`[name="${k}"]`);if(el)el.value=v||"";});
  document.querySelector("#gameEditor").onsubmit=async e=>{e.preventDefault();const payload=Object.fromEntries(new FormData(e.currentTarget).entries());try{if(g.id)payload.id=g.id;await api("/api/admin/games",{method:"POST",body:JSON.stringify(payload)});await loadPublicData();modal.hidden=true;showToast("游戏数据已保存","success");adminGames();}catch(err){showToast(err.message,"error");}};
}
async function adminUsers() {
  const c=document.querySelector("#adminContent"); c.innerHTML=`<div class="glass-card info-card"><h2>用户管理</h2><div class="loading">加载中…</div></div>`;
  try{const d=await api("/api/admin/users");c.innerHTML=`<div class="glass-card info-card"><h2>用户管理</h2><div class="table-scroll"><table class="data-table"><thead><tr><th>用户名</th><th>邮箱</th><th>状态</th><th>注册时间</th><th>操作</th></tr></thead><tbody>${(d.users||[]).map(u=>`<tr><td>${escapeHtml(u.username)}</td><td>${escapeHtml(u.email)}</td><td>${u.disabled?'<span class="status rejected">禁用</span>':'<span class="status approved">正常</span>'}</td><td>${escapeHtml(u.createdAt||"")}</td><td><button class="btn small" data-toggle-user="${escapeHtml(u.id)}" data-disabled="${u.disabled}">${u.disabled?"启用":"禁用"}</button></td></tr>`).join("")}</tbody></table></div></div>`;}catch(e){c.innerHTML=`<div class="glass-card empty">${escapeHtml(e.message)}</div>`;}
}
document.addEventListener("click",async e=>{const b=e.target.closest("[data-toggle-user]");if(!b)return;try{await api(`/api/admin/users/${encodeURIComponent(b.dataset.toggleUser)}`,{method:"PATCH",body:JSON.stringify({disabled:b.dataset.disabled!=="true"})});showToast("账号状态已更新","success");adminUsers();}catch(err){showToast(err.message,"error");}});
function renderNotFound(){app.innerHTML=`<section class="glass-card empty"><h1>页面不存在</h1><p>你访问的页面不存在。</p><a class="btn primary" href="/" data-link>返回首页</a></section>`;}
function loadUmami() {
  const cfg=window.SITE_CONFIG?.umami||{};
  if(!cfg.scriptUrl||!cfg.websiteId||document.querySelector("script[data-umami]"))return;
  const s=document.createElement("script");s.defer=true;s.src=cfg.scriptUrl;s.dataset.websiteId=cfg.websiteId;s.dataset.umami="1";document.head.appendChild(s);
}
(async function init(){await loadUser();route();loadUmami();})();