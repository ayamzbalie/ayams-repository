import {json,checkPassword,sessionCookie,isLoggedIn,clearSessionCookie} from './_lib.js';
export async function onRequestGet({request,env}){return json({loggedIn:await isLoggedIn(request,env)})}
export async function onRequestPost({request,env}){let body={};try{body=await request.json()}catch{}
 if(!(await checkPassword(env,body.password)))return json({error:'Password salah'},401);
 return json({ok:true},200,{'Set-Cookie':await sessionCookie(env)})}
export async function onRequestDelete(){return json({ok:true},200,{'Set-Cookie':clearSessionCookie()})}
