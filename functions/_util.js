export function json(data,status=200){return new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}})}
export function normalize(s){return String(s||"").trim().toLowerCase()}
export function randomId(){return crypto.randomUUID().replaceAll("-","")}
function b64(buf){return btoa(String.fromCharCode(...new Uint8Array(buf))).replaceAll("+","-").replaceAll("/","_").replaceAll("=","")}
function unb64(s){s=s.replaceAll("-","+").replaceAll("_","/");while(s.length%4)s+="=";return Uint8Array.from(atob(s),c=>c.charCodeAt(0))}
export async function hashPassword(password,salt=b64(crypto.getRandomValues(new Uint8Array(16)))){let key=await crypto.subtle.importKey("raw",new TextEncoder().encode(password),"PBKDF2",false,["deriveBits"]);let bits=await crypto.subtle.deriveBits({name:"PBKDF2",salt:unb64(salt),iterations:210000,hash:"SHA-256"},key,256);return {salt,hash:b64(bits)}}
export async function verifyPassword(p,h,s){return (await hashPassword(p,s)).hash===h}
export async function rateLimit(env,ip,action,max,ttl){let k="rl:"+action+":"+ip,c=Number(await env.RATE_LIMIT.get(k)||0);if(c>=max)return false;await env.RATE_LIMIT.put(k,String(c+1),{expirationTtl:ttl});return true}
function cookieValue(request,name){let c=request.headers.get("Cookie")||"";let m=c.match(new RegExp("(?:^|; )"+name+"=([^;]+)"));return m?m[1]:null}
export async function createSession(env,id,role){let token=randomId()+randomId(),exp=Date.now()+604800000,u=JSON.parse(await env.USERS.get("user:"+id));await env.SESSIONS.put("session:"+token,JSON.stringify({id,role,username:u.username,email:u.email,expireAt:exp}),{expirationTtl:604800});return `sid=${token}; Max-Age=604800; Path=/; HttpOnly; Secure; SameSite=Lax`}
export async function getSession(env,request){let t=cookieValue(request,"sid");if(!t)return null;let x=await env.SESSIONS.get("session:"+t);if(!x)return null;let s=JSON.parse(x);if(s.expireAt<Date.now())return null;return s}
export async function clearSession(env,request){let t=cookieValue(request,"sid");if(t)await env.SESSIONS.delete("session:"+t);return "sid=; Max-Age=0; Path=/; HttpOnly; Secure; SameSite=Lax"}
export async function createAdminSession(env){let token=randomId()+randomId();await env.SESSIONS.put("admin:"+token,JSON.stringify({expireAt:Date.now()+86400000}),{expirationTtl:86400});return `admin_sid=${token}; Max-Age=86400; Path=/; HttpOnly; Secure; SameSite=Strict`}
export async function getAdminSession(env,request){let t=cookieValue(request,"admin_sid");if(!t)return null;let x=await env.SESSIONS.get("admin:"+t);if(!x)return null;let s=JSON.parse(x);return s.expireAt>Date.now()?s:null}
export async function clearAdminSession(env,request){let t=cookieValue(request,"admin_sid");if(t)await env.SESSIONS.delete("admin:"+t);return "admin_sid=; Max-Age=0; Path=/; HttpOnly; Secure; SameSite=Strict"}
