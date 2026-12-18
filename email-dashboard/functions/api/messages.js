import {json,requireLogin,listAccounts,accessTokenFor,googleGet,header} from './_lib.js';
async function listFor(env,account,q){const token=await accessTokenFor(env,account);
 const params=new URLSearchParams({maxResults:'25',q:q||'in:inbox'});
 const list=await googleGet(`https://gmail.googleapis.com/gmail/v1/users/me/messages?${params}`,token);
 return Promise.all((list.messages||[]).map(async m=>{
  const msg=await googleGet(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${m.id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date`,token);
  const h=msg.payload?msg.payload.headers:[];
  return {id:msg.id,account:account.email,from:header(h,'From'),subject:header(h,'Subject')||'(tanpa subjek)',
   date:header(h,'Date'),internalDate:Number(msg.internalDate||0),snippet:msg.snippet||'',
   unread:(msg.labelIds||[]).includes('UNREAD')}}))}
export async function onRequestGet({request,env}){const denied=await requireLogin(request,env);if(denied)return denied;
 const url=new URL(request.url);const q=url.searchParams.get('q')||'';const only=url.searchParams.get('account')||'all';
 let accounts=await listAccounts(env);if(only!=='all')accounts=accounts.filter(a=>a.email===only);
 const results=await Promise.allSettled(accounts.map(a=>listFor(env,a,q)));
 const messages=[],errors=[];
 results.forEach((r,i)=>{if(r.status==='fulfilled')messages.push(...r.value);
  else errors.push({account:accounts[i].email,message:r.reason.message})});
 messages.sort((a,b)=>b.internalDate-a.internalDate);return json({messages,errors})}
