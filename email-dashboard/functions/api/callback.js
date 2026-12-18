import {redirect,readState,clearStateCookie,exchangeCode,googleGet,encryptText,isLoggedIn} from './_lib.js';
export async function onRequestGet({request,env}){
 const back=(hash)=>redirect(`/${hash}`,{'Set-Cookie':clearStateCookie()});
 if(!(await isLoggedIn(request,env)))return back('#error=Login%20dulu');
 const url=new URL(request.url);const code=url.searchParams.get('code');
 const state=url.searchParams.get('state');const error=url.searchParams.get('error');
 if(error)return back(`#error=${encodeURIComponent(error)}`);
 if(!code)return back('#error=Kode%20OAuth%20tidak%20ada');
 if(!state||state!==readState(request))return back('#error=State%20tidak%20valid%2C%20coba%20lagi');
 try{const tokens=await exchangeCode(env,code);
  if(!tokens.refresh_token)return back('#error=Google%20tidak%20memberi%20refresh%20token%2C%20cabut%20akses%20lalu%20coba%20lagi');
  const p=await googleGet('https://www.googleapis.com/oauth2/v3/userinfo',tokens.access_token);
  const encToken=await encryptText(env,tokens.refresh_token);
  await env.DB.prepare(`INSERT INTO accounts(user_id,email,name,picture,refresh_token_enc,created_at)
   VALUES('owner',?,?,?,?,?) ON CONFLICT(user_id,email) DO UPDATE SET name=excluded.name,
   picture=excluded.picture,refresh_token_enc=excluded.refresh_token_enc`)
   .bind(p.email,p.name||p.email,p.picture||'',encToken,new Date().toISOString()).run();
  return back(`#connected=${encodeURIComponent(p.email)}`);
 }catch(e){return back(`#error=${encodeURIComponent(e.message)}`)}}
