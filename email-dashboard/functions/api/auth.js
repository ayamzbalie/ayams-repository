import {redirect,redirectUri,randomState,stateCookie,isLoggedIn} from './_lib.js';
export async function onRequestGet({request,env}){
 if(!(await isLoggedIn(request,env)))return redirect('/#error=Login%20dulu');
 const state=randomState();
 const params=new URLSearchParams({client_id:env.GOOGLE_CLIENT_ID,redirect_uri:redirectUri(env),response_type:'code',
  scope:'openid email profile https://www.googleapis.com/auth/gmail.readonly',
  access_type:'offline',prompt:'consent select_account',state});
 return redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params}`,{'Set-Cookie':stateCookie(state)})}
