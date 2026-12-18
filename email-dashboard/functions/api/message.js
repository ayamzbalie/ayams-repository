import {json,requireLogin,listAccounts,accessTokenFor,googleGet,header,decodeB64UrlText} from './_lib.js';
function collect(payload,out){if(!payload)return;
 if(payload.body&&payload.body.data){
  if(payload.mimeType==='text/plain')out.text+=decodeB64UrlText(payload.body.data);
  else if(payload.mimeType==='text/html')out.html+=decodeB64UrlText(payload.body.data)}
 for(const part of payload.parts||[])collect(part,out);
 if(payload.filename)out.attachments.push({filename:payload.filename,mimeType:payload.mimeType})}
export async function onRequestGet({request,env}){const denied=await requireLogin(request,env);if(denied)return denied;
 const url=new URL(request.url);const email=url.searchParams.get('account')||'';const id=url.searchParams.get('id')||'';
 const account=(await listAccounts(env)).find(a=>a.email===email);
 if(!account||!id)return json({error:'Akun atau pesan tidak ditemukan'},404);
 try{const token=await accessTokenFor(env,account);
  const msg=await googleGet(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(id)}?format=full`,token);
  const h=msg.payload?msg.payload.headers:[];const out={text:'',html:'',attachments:[]};collect(msg.payload,out);
  return json({id:msg.id,account:account.email,from:header(h,'From'),to:header(h,'To'),
   subject:header(h,'Subject')||'(tanpa subjek)',date:header(h,'Date'),...out});
 }catch(e){return json({error:e.message},502)}}
