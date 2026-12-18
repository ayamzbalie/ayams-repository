import {json,requireLogin,listAccounts} from './_lib.js';
export async function onRequestGet({request,env}){const denied=await requireLogin(request,env);if(denied)return denied;
 const rows=await listAccounts(env);
 return json({accounts:rows.map(a=>({email:a.email,name:a.name,picture:a.picture,created_at:a.created_at}))})}
export async function onRequestDelete({request,env}){const denied=await requireLogin(request,env);if(denied)return denied;
 const email=new URL(request.url).searchParams.get('email')||'';
 await env.DB.prepare('DELETE FROM accounts WHERE user_id=? AND email=?').bind('owner',email).run();
 return json({ok:true})}
