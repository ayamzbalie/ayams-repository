// Cloudflare Pages Functions helpers: Web Crypto, D1, Google OAuth/Gmail.
const enc=new TextEncoder(), dec=new TextDecoder();
export function json(obj,status=200,headers={}){return new Response(JSON.stringify(obj),{status,headers:{'Content-Type':'application/json; charset=utf-8',...headers}})}
export function redirect(loc,headers={}){return new Response(null,{status:302,headers:{Location:loc,...headers}})}
function env(envObj,name){const v=envObj[name];if(!v)throw new Error(`Env ${name} belum diisi`);return v}
export function appUrl(envObj){return env(envObj,'APP_URL').replace(/\/$/,'')}
export function redirectUri(envObj){return `${appUrl(envObj)}/api/callback`}
function b64url(bytes){let s='';bytes.forEach(b=>s+=String.fromCharCode(b));return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
function unb64url(str){str=str.replace(/-/g,'+').replace(/_/g,'/');while(str.length%4)str+='=';const bin=atob(str);const out=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)out[i]=bin.charCodeAt(i);return out}
async function keyBytes(envObj){const raw=env(envObj,'ENCRYPTION_KEY');
 if(/^[0-9a-fA-F]{64}$/.test(raw)){const o=new Uint8Array(32);for(let i=0;i<32;i++)o[i]=parseInt(raw.substr(i*2,2),16);return o}
 try{const b=unb64url(raw);if(b.length===32)return b}catch{}
 return new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(raw)))}
async function aesKey(envObj,usage){return crypto.subtle.importKey('raw',await keyBytes(envObj),{name:'AES-GCM'},false,[usage])}
export async function encryptText(envObj,plain){const iv=crypto.getRandomValues(new Uint8Array(12));
 const ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},await aesKey(envObj,'encrypt'),enc.encode(plain)));
 const out=new Uint8Array(12+ct.length);out.set(iv);out.set(ct,12);return b64url(out)}
export async function decryptText(envObj,str){try{const buf=unb64url(str);
 const pt=await crypto.subtle.decrypt({name:'AES-GCM',iv:buf.slice(0,12)},await aesKey(envObj,'decrypt'),buf.slice(12));
 return dec.decode(pt)}catch{return null}}
async function hmac(envObj,msg){const k=await crypto.subtle.importKey('raw',await keyBytes(envObj),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 return b64url(new Uint8Array(await crypto.subtle.sign('HMAC',k,enc.encode(msg))))}
function timingSafe(a,b){if(a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0}
export function parseCookies(request){const out={};for(const part of (request.headers.get('Cookie')||'').split(';')){const i=part.indexOf('=');if(i>0)out[part.slice(0,i).trim()]=decodeURIComponent(part.slice(i+1).trim())}return out}
const SESSION='ayam_mail_session', STATE='ayam_mail_state';
export async function sessionCookie(envObj){const exp=Date.now()+1000*60*60*24*30;const payload=`owner.${exp}`;const sig=await hmac(envObj,payload);
 return `${SESSION}=${encodeURIComponent(payload+'.'+sig)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${60*60*24*30}`}
export function clearSessionCookie(){return `${SESSION}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`}
export async function isLoggedIn(request,envObj){const v=parseCookies(request)[SESSION];if(!v)return false;
 const parts=v.split('.');if(parts.length!==3)return false;const [user,exp,sig]=parts;
 if(user!=='owner'||Number(exp)<Date.now())return false;
 return timingSafe(sig,await hmac(envObj,`${user}.${exp}`))}
export async function requireLogin(request,envObj){return (await isLoggedIn(request,envObj))?null:json({error:'Belum login'},401)}
export async function checkPassword(envObj,input){const expected=env(envObj,'DASHBOARD_PASSWORD');
 const [a,b]=await Promise.all([crypto.subtle.digest('SHA-256',enc.encode(String(input||''))),crypto.subtle.digest('SHA-256',enc.encode(expected))]);
 return timingSafe(b64url(new Uint8Array(a)),b64url(new Uint8Array(b)))}
export function stateCookie(state){return `${STATE}=${state}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600`}
export function clearStateCookie(){return `${STATE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`}
export function readState(request){return parseCookies(request)[STATE]||''}
export function randomState(){return b64url(crypto.getRandomValues(new Uint8Array(24)))}
async function tokenRequest(envObj,params){const res=await fetch('https://oauth2.googleapis.com/token',{method:'POST',
 headers:{'Content-Type':'application/x-www-form-urlencoded'},
 body:new URLSearchParams({client_id:env(envObj,'GOOGLE_CLIENT_ID'),client_secret:env(envObj,'GOOGLE_CLIENT_SECRET'),...params})});
 const data=await res.json().catch(()=>({}));
 if(!res.ok)throw new Error(data.error_description||data.error||`Token gagal (${res.status})`);return data}
export function exchangeCode(envObj,code){return tokenRequest(envObj,{code,grant_type:'authorization_code',redirect_uri:redirectUri(envObj)})}
export async function accessTokenFor(envObj,account){const refresh=await decryptText(envObj,account.refresh_token_enc);
 if(!refresh)throw new Error('Token tersimpan tidak bisa dibaca, hubungkan ulang akun');
 const data=await tokenRequest(envObj,{grant_type:'refresh_token',refresh_token:refresh});return data.access_token}
export async function googleGet(url,token){const res=await fetch(url,{headers:{Authorization:`Bearer ${token}`}});
 const data=await res.json().catch(()=>({}));
 if(!res.ok)throw new Error((data.error&&data.error.message)||`Google API ${res.status}`);return data}
export async function listAccounts(envObj){const {results}=await envObj.DB.prepare(
 'SELECT email,name,picture,refresh_token_enc,created_at FROM accounts WHERE user_id=? ORDER BY created_at').bind('owner').all();
 return results||[]}
export function header(headers,name){const h=(headers||[]).find(x=>x.name.toLowerCase()===name.toLowerCase());return h?h.value:''}
export function decodeB64UrlText(data){if(!data)return '';return dec.decode(unb64url(data))}
