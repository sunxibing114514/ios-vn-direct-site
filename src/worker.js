const COOKIE_USER = "vn_user_session";
const COOKIE_ADMIN = "vn_admin_session";
const SESSION_TTL = 60 * 60 * 24 * 7;
const RATE_WINDOW = 60;
const RATE_LIMITS = { register: 5, login: 10, adminLogin: 10, submission: 10 };

function json(data, status=200, extra={}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type":"application/json; charset=utf-8", "cache-control":"no-store", ...extra }
  });
}
function cookie(name, value, maxAge, httpOnly=true) {
  const parts = [`${name}=${encodeURIComponent(value)}`, "Path=/", `Max-Age=${maxAge}`, "SameSite=Lax"];
  if (httpOnly) parts.push("HttpOnly");
  return parts.join("; ");
}
function clearCookie(name) { return cookie(name, "", 0); }
function now() { return new Date().toISOString(); }
function id(prefix="id") { return `${prefix}_${crypto.randomUUID()}`; }
function text(v, max=10000) { return String(v ?? "").trim().slice(0,max); }
function validEmail(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v); }
function validUsername(v) { return /^[A-Za-z0-9_\\-\u4e00-\u9fff]{3,24}$/.test(v); }
function validPassword(v) { return typeof v === "string" && v.length >= 8 && v.length <= 128 && /[A-Za-z]/.test(v) && /\d/.test(v); }
function getCookie(request, name) {
  const raw=request.headers.get("Cookie")||"";
  const item=raw.split(";").map(x=>x.trim()).find(x=>x.startsWith(`${name}=`));
  return item ? decodeURIComponent(item.slice(name.length+1)) : "";
}
async function hashPassword(password, saltB64) {
  const salt = saltB64 ? b64ToBytes(saltB64) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({name:"PBKDF2", salt, iterations:150000, hash:"SHA-256"}, key, 256);
  return { hash: bytesToB64(new Uint8Array(bits)), salt: bytesToB64(salt) };
}
async function verifyPassword(password, storedHash, salt) {
  const result=await hashPassword(password,salt);
  return timingSafeEqual(result.hash, storedHash);
}
function bytesToB64(bytes) { let s=""; bytes.forEach(b=>s+=String.fromCharCode(b)); return btoa(s); }
function b64ToBytes(s) { const bin=atob(s); return Uint8Array.from(bin,c=>c.charCodeAt(0)); }
function timingSafeEqual(a,b) {
  if(typeof a!=="string"||typeof b!=="string"||a.length!==b.length)return false;
  let diff=0; for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i); return diff===0;
}
async function rateLimit(env, request, action) {
  const ip=request.headers.get("CF-Connecting-IP")||request.headers.get("X-Forwarded-For")||"unknown";
  const key=`rl:${action}:${ip}`;
  const current=Number(await env.RATE_LIMIT.get(key))||0;
  if(current>=RATE_LIMITS[action]) return false;
  await env.RATE_LIMIT.put(key,String(current+1),{expirationTtl:RATE_WINDOW});
  return true;
}
async function createSession(env, type, subjectId) {
  const token=crypto.randomUUID()+"."+crypto.randomUUID();
  const record={subjectId,createdAt:now(),expiresAt:Date.now()+SESSION_TTL*1000};
  await (type==="admin"?env.SESSIONS:env.SESSIONS).put(`${type}:session:${token}`,JSON.stringify(record),{expirationTtl:SESSION_TTL});
  return token;
}
async function getSession(env, request, type) {
  const name=type==="admin"?COOKIE_ADMIN:COOKIE_USER;
  const token=getCookie(request,name);
  if(!token)return null;
  const raw=await env.SESSIONS.get(`${type}:session:${token}`);
  if(!raw)return null;
  const session=JSON.parse(raw);
  if(session.expiresAt<Date.now()){await env.SESSIONS.delete(`${type}:session:${token}`);return null;}
  return { ...session, token };
}
async function destroySession(env, request, type) {
  const token=getCookie(request,type==="admin"?COOKIE_ADMIN:COOKIE_USER);
  if(token) await env.SESSIONS.delete(`${type}:session:${token}`);
}
async function getUser(env,idv) { return idv ? env.USERS.get(`user:${idv}`,{type:"json"}) : null; }
async function getUserIndex(env,key) { return env.USERS.get(key); }
async function requireUser(env,request) {
  const s=await getSession(env,request,"user"); if(!s)return null;
  const u=await getUser(env,s.subjectId); if(!u||u.disabled)return null;
  return u;
}
async function requireAdmin(env,request) {
  const s=await getSession(env,request,"admin"); if(!s)return null;
  return env.USERS.get(`admin:${s.subjectId}`,{type:"json"});
}
function sanitizeGame(body) {
  const g={
    id:text(body.id,80)||id("game"), name:text(body.name,160), image:text(body.image,2000),
    producer:text(body.producer,160), author:text(body.author,160), zzauthor:text(body.zzauthor,160),
    download:text(body.download,3000), password:text(body.password,200), description:text(body.description,5000)
  };
  if(!g.name||!g.producer||!g.author||!g.download||!g.description)throw new Error("请填写全部必填字段");
  try{new URL(g.download)}catch{throw new Error("下载链接格式不正确")}
  if(g.image){try{new URL(g.image)}catch{throw new Error("封面图链接格式不正确")}}
  return g;
}
async function getGames(env) {
  const raw=await env.GAMES.get("games:index",{type:"json"});
  return Array.isArray(raw)?raw:[];
}
async function saveGames(env,games) { await env.GAMES.put("games:index",JSON.stringify(games)); }
async function getSubmissions(env) { return (await env.SUBMISSIONS.get("submissions:index",{type:"json"}))||[]; }
async function saveSubmissions(env,items) { await env.SUBMISSIONS.put("submissions:index",JSON.stringify(items)); }
async function publicLinks(env, assets) {
  try {
    const r=await assets.fetch(new Request("https://assets/data/friend-links.json"));
    if(r.ok)return await r.json();
  } catch {}
  return [];
}
async function bootstrapAdmin(env) {
  if(!env.ADMIN_BOOTSTRAP_TOKEN) return json({error:"未配置 ADMIN_BOOTSTRAP_TOKEN"},400);
  const supplied=env._requestBootstrapToken;
  if(!supplied||!timingSafeEqual(supplied,env.ADMIN_BOOTSTRAP_TOKEN))return json({error:"初始化令牌错误"},403);
  const exists=await env.USERS.get("admin:index");
  if(exists)return json({error:"管理员已初始化"},409);
  const body=env._bootstrapBody;
  if(!validUsername(body.username)||!validPassword(body.password))return json({error:"管理员账号或密码不符合要求"},400);
  const hp=await hashPassword(body.password);
  const admin={id:id("admin"),username:text(body.username,40),salt:hp.salt,hash:hp.hash,createdAt:now()};
  await env.USERS.put(`admin:${admin.id}`,JSON.stringify(admin));
  await env.USERS.put("admin:index",admin.id);
  return json({ok:true,message:"管理员初始化完成，请删除或轮换 ADMIN_BOOTSTRAP_TOKEN"});
}
async function handleApi(request, env, assets) {
  const url=new URL(request.url), path=url.pathname;
  if(request.method==="GET"&&path==="/api/games"){
    let games=await getGames(env);
    if(!games.length){ try{const r=await assets.fetch(new Request("https://assets/data/games.json"));if(r.ok)games=await r.json();}catch{} }
    return json({games});
  }
  if(request.method==="GET"&&path==="/api/links") return json(await publicLinks(env,assets));
  if(request.method==="GET"&&path==="/api/auth/me"){
    const u=await requireUser(env,request); return json({user:u?{id:u.id,username:u.username,email:u.email}:null});
  }
  if(path==="/api/auth/register"&&request.method==="POST"){
    if(!await rateLimit(env,request,"register"))return json({error:"请求过于频繁，请稍后再试"},429);
    const b=await request.json().catch(()=>({}));
    const username=text(b.username,40),email=text(b.email,160).toLowerCase(),password=b.password,confirm=b.confirmPassword;
    if(!validUsername(username))return json({error:"用户名需为 3-24 位字母、数字、下划线、连字符或中文"},400);
    if(!validEmail(email))return json({error:"邮箱格式不正确"},400);
    if(!validPassword(password))return json({error:"密码至少 8 位，并同时包含字母和数字"},400);
    if(password!==confirm)return json({error:"两次密码不一致"},400);
    if(await getUserIndex(env,`user:username:${username.toLowerCase()}`))return json({error:"用户名已存在"},409);
    if(await getUserIndex(env,`user:email:${email}`))return json({error:"邮箱已注册"},409);
    const hp=await hashPassword(password), u={id:id("user"),username,email,salt:hp.salt,hash:hp.hash,disabled:false,createdAt:now(),lastLoginAt:null};
    await env.USERS.put(`user:${u.id}`,JSON.stringify(u)); await env.USERS.put(`user:username:${username.toLowerCase()}`,u.id); await env.USERS.put(`user:email:${email}`,u.id);
    const token=await createSession(env,"user",u.id);
    u.hash=undefined;u.salt=undefined;
    return json({user:{id:u.id,username:u.username,email:u.email}},200,{"set-cookie":cookie(COOKIE_USER,token,SESSION_TTL)});
  }
  if(path==="/api/auth/login"&&request.method==="POST"){
    if(!await rateLimit(env,request,"login"))return json({error:"请求过于频繁，请稍后再试"},429);
    const b=await request.json().catch(()=>({})), identifier=text(b.identifier,160).toLowerCase(), password=b.password;
    const uid=identifier.includes("@")?await getUserIndex(env,`user:email:${identifier}`):await getUserIndex(env,`user:username:${identifier}`);
    const u=await getUser(env,uid);
    if(!u||u.disabled||!(await verifyPassword(password,u.hash,u.salt)))return json({error:"账号不存在、密码错误或账号已禁用"},401);
    u.lastLoginAt=now();await env.USERS.put(`user:${u.id}`,JSON.stringify(u));
    const token=await createSession(env,"user",u.id);
    return json({user:{id:u.id,username:u.username,email:u.email}},200,{"set-cookie":cookie(COOKIE_USER,token,SESSION_TTL)});
  }
  if(path==="/api/auth/logout"&&request.method==="POST"){await destroySession(env,request,"user");return json({ok:true},200,{"set-cookie":clearCookie(COOKIE_USER)});}
  if(path==="/api/submissions"&&request.method==="POST"){
    if(!await rateLimit(env,request,"submission"))return json({error:"提交过于频繁，请稍后再试"},429);
    const u=await requireUser(env,request);if(!u)return json({error:"请先登录后投稿"},401);
    const b=await request.json().catch(()=>({}));
    try{const g=sanitizeGame(b);const item={...g,id:id("submission"),status:"pending",submittedBy:u.id,username:u.username,email:u.email,createdAt:now()};const items=await getSubmissions(env);items.unshift(item);await saveSubmissions(env,items);return json({ok:true,id:item.id});}catch(e){return json({error:e.message||"提交失败"},400);}
  }
  if(path==="/api/admin/bootstrap"&&request.method==="POST"){
    const token=request.headers.get("x-bootstrap-token")||"";const b=await request.json().catch(()=>({}));env._requestBootstrapToken=token;env._bootstrapBody=b;return bootstrapAdmin(env);
  }
  if(path==="/api/admin/login"&&request.method==="POST"){
    if(!await rateLimit(env,request,"adminLogin"))return json({error:"请求过于频繁，请稍后再试"},429);
    const b=await request.json().catch(()=>({}));const aid=await getUserIndex(env,`admin:username:${text(b.username,80).toLowerCase()}`);let admin=await getUser(env,aid);
    if(!admin){const idx=await getUserIndex(env,"admin:index");admin=await getUser(env,idx);}
    if(!admin||admin.username.toLowerCase()!==text(b.username,80).toLowerCase()||!(await verifyPassword(b.password,admin.hash,admin.salt)))return json({error:"管理员账号或密码错误"},401);
    await env.USERS.put(`admin:username:${admin.username.toLowerCase()}`,admin.id);
    const token=await createSession(env,"admin",admin.id);return json({admin:{id:admin.id,username:admin.username}},200,{"set-cookie":cookie(COOKIE_ADMIN,token,SESSION_TTL)});
  }
  if(path==="/api/admin/logout"&&request.method==="POST"){await destroySession(env,request,"admin");return json({ok:true},200,{"set-cookie":clearCookie(COOKIE_ADMIN)});}
  if(path==="/api/admin/submissions"&&request.method==="GET"){
    if(!await requireAdmin(env,request))return json({error:"无权限"},403);return json({items:await getSubmissions(env)});
  }
  const reviewMatch=path.match(/^\/api\/admin\/submissions\/([^/]+)$/);
  if(reviewMatch&&request.method==="PATCH"){
    if(!await requireAdmin(env,request))return json({error:"无权限"},403);const b=await request.json().catch(()=>({}));if(!["approved","rejected","pending"].includes(b.status))return json({error:"状态错误"},400);
    const items=await getSubmissions(env), item=items.find(x=>x.id===reviewMatch[1]);if(!item)return json({error:"投稿不存在"},404);item.status=b.status;item.reviewedAt=now();
    if(b.status==="approved"){const games=await getGames(env);const g={...item};delete g.status;delete g.submittedBy;delete g.username;delete g.email;delete g.createdAt;delete g.reviewedAt;g.id=item.id;games.unshift(g);await saveGames(env,games);}
    await saveSubmissions(env,items);return json({ok:true});
  }
  if(path==="/api/admin/games"&&request.method==="POST"){
    if(!await requireAdmin(env,request))return json({error:"无权限"},403);try{const g=sanitizeGame(await request.json());const games=await getGames(env),idx=games.findIndex(x=>x.id===g.id);if(idx>=0)games[idx]=g;else games.unshift(g);await saveGames(env,games);return json({ok:true,game:g});}catch(e){return json({error:e.message},400);}
  }
  const gameMatch=path.match(/^\/api\/admin\/games\/([^/]+)$/);
  if(gameMatch&&request.method==="DELETE"){
    if(!await requireAdmin(env,request))return json({error:"无权限"},403);const games=await getGames(env);const next=games.filter(g=>g.id!==gameMatch[1]);if(next.length===games.length)return json({error:"游戏不存在"},404);await saveGames(env,next);return json({ok:true});
  }
  if(path==="/api/admin/users"&&request.method==="GET"){
    if(!await requireAdmin(env,request))return json({error:"无权限"},403);const users=[];const list=await env.USERS.list({prefix:"user:"});for(const k of list.keys){const u=await env.USERS.get(k.name,{type:"json"});if(u)users.push({id:u.id,username:u.username,email:u.email,disabled:u.disabled,createdAt:u.createdAt,lastLoginAt:u.lastLoginAt});}return json({users});
  }
  const userMatch=path.match(/^\/api\/admin\/users\/([^/]+)$/);
  if(userMatch&&request.method==="PATCH"){
    if(!await requireAdmin(env,request))return json({error:"无权限"},403);const u=await getUser(env,userMatch[1]);if(!u)return json({error:"用户不存在"},404);const b=await request.json().catch(()=>({}));u.disabled=!!b.disabled;await env.USERS.put(`user:${u.id}`,JSON.stringify(u));return json({ok:true});
  }
  return json({error:"Not Found"},404);
}
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname.startsWith("/api/")) {
      return handleApi(request, env, env.ASSETS);
    }

    // Static assets are served by the Cloudflare Workers Assets binding.
    // Keep a clear response if the binding is missing instead of throwing
    // "Cannot read properties of undefined (reading 'fetch')".
    if (!env.ASSETS || typeof env.ASSETS.fetch !== "function") {
      return new Response(
        "ASSETS binding is missing. Redeploy this Worker from the repository so wrangler.jsonc can create the Assets binding.",
        {
          status: 500,
          headers: { "content-type": "text/plain; charset=UTF-8" }
        }
      );
    }

    return env.ASSETS.fetch(request);
  }
};