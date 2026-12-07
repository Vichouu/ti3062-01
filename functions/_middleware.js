// CloudSentinel: autenticación en el servidor (Cloudflare Pages Functions).
const encoder = new TextEncoder();
const cookieName = '__Host-cs_session';
const ttl = 3600;
const hex = bytes => Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('');
const unhex = s => Uint8Array.from(s.match(/../g) || [], b => parseInt(b, 16));
const secureHeaders = {'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin','X-Frame-Options':'DENY'};
function equal(a,b){if(a.length!==b.length)return false;let n=0;for(let i=0;i<a.length;i++)n|=a.charCodeAt(i)^b.charCodeAt(i);return n===0;}
async function sign(secret,payload){const key=await crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);return hex(await crypto.subtle.sign('HMAC',key,encoder.encode(payload)));}
async function passwordHash(password,salt){const key=await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveBits']);return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:unhex(salt),iterations:100000},key,256));}
function redirect(location,cookie){return new Response(null,{status:303,headers:{...secureHeaders,Location:location,...(cookie?{'Set-Cookie':cookie}:{})}});}
function cookie(value,maxAge){return `${cookieName}=${value}; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=${maxAge}`;}
function response(text,status){return new Response(text,{status,headers:{...secureHeaders,'Content-Type':'text/plain; charset=utf-8'}});}
async function authenticated(request,env){const val=(request.headers.get('Cookie')||'').split(/;\s*/).find(x=>x.startsWith(cookieName+'='))?.slice(cookieName.length+1)||'';const parts=val.split('.');if(parts.length!==3||!/^\d+$/.test(parts[0])||!/^[a-f0-9]{32}$/.test(parts[1])||!/^[a-f0-9]{64}$/.test(parts[2]))return false;const expiry=Number(parts[0]);if(expiry<=Math.floor(Date.now()/1000)||expiry>Math.floor(Date.now()/1000)+ttl)return false;return equal(parts[2],await sign(env.CS_SESSION_SECRET,parts[0]+'.'+parts[1]));}

async function readLimited(request,max){
  const reader=request.body?.getReader();if(!reader)return '';
  let total=0;const decoder=new TextDecoder();let result='';
  while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>max){await reader.cancel();return null;}result+=decoder.decode(value,{stream:true});}
  return result+decoder.decode();
}
async function verifyChallenge(token,hostname,env){
  if(!token||token.length>2048){console.warn('CloudSentinel Turnstile: token ausente o inválido');return false;}
  const body=new URLSearchParams({secret:env.CS_TURNSTILE_SECRET,response:token});
  const result=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',body});
  if(!result.ok){console.warn('CloudSentinel Turnstile: HTTP',result.status);return false;}
  const v=await result.json();const ok=v.success===true&&v.hostname===hostname&&v.action==='login';if(!ok)console.warn('CloudSentinel Turnstile: validación rechazada',JSON.stringify({codes:v['error-codes'],hostnameMatch:v.hostname===hostname,actionMatch:v.action==='login'}));return ok;
}
export async function onRequest(context){const {request,env}=context;const url=new URL(request.url);const p=url.pathname;
  // Diagnóstico temporal: solo nombres de variables y estado, nunca sus valores.
  const invalid = [];
  const check = (name, valid) => {
    const value = env[name];
    if (typeof value !== 'string' || !value) invalid.push(name + ': no disponible');
    else if (!valid(value)) invalid.push(name + ': formato incorrecto');
  };
  check('CS_USERNAME', v => v.trim() === v && v.length > 0);
  check('CS_PASSWORD_HASH', v => /^[a-f0-9]{32}:[a-f0-9]{64}$/.test(v));
  check('CS_SESSION_SECRET', v => v.length >= 32 && v.trim() === v);
  check('CS_TURNSTILE_SITE_KEY', v => /^[A-Za-z0-9_-]{5,120}$/.test(v));
  check('CS_TURNSTILE_SECRET', v => v.trim() === v && v.length > 0);
  if (invalid.length) {
    console.warn('CloudSentinel configuración incompleta:', invalid.join('; '));
    return response('CloudSentinel: diagnóstico de configuración (V3).\n' + invalid.join('\n'), 503);
  }
  try{
    if(p==='/auth/login'||p==='/auth/logout'){
      if(request.method!=='POST')return response('Método no permitido',405);
      if(request.headers.get('Origin')!==url.origin)return response('Origen no autorizado',403);
      if(p==='/auth/logout')return redirect('/login',cookie('',0));
      if(!request.headers.get('Content-Type')?.startsWith('application/x-www-form-urlencoded'))return response('Formato no permitido',415);
      const body=await readLimited(request,8192);if(body===null)return response('Solicitud inválida',400);
      const form=new URLSearchParams(body),user=form.get('username')||'',pass=form.get('password')||'';
      if(user.length>100||pass.length>256)return redirect('/login?error=credentials');
      if(!await verifyChallenge(form.get('cf-turnstile-response'),url.hostname,env))return redirect('/login?error=turnstile');
      const [salt,expected]=env.CS_PASSWORD_HASH.split(':');const actual=await passwordHash(pass,salt);
      if(!equal(user,env.CS_USERNAME)||!equal(actual,expected)){console.warn('CloudSentinel: credenciales rechazadas');return redirect('/login?error=credentials');}
      const payload=String(Math.floor(Date.now()/1000)+ttl)+'.'+hex(crypto.getRandomValues(new Uint8Array(16)));
      return redirect('/',cookie(payload+'.'+await sign(env.CS_SESSION_SECRET,payload),ttl));
    }
    if(p==='/login.html')return redirect('/login'+url.search);
    if(p==='/login'){
      if(await authenticated(request,env))return redirect('/');
      if(request.method!=='GET'&&request.method!=='HEAD')return response('Método no permitido',405);
      const res=await context.next();if(!res.ok)return res;
      const html=await res.text();return new Response(request.method==='HEAD'?null:html.replace('CS_TURNSTILE_SITE_KEY_PLACEHOLDER',env.CS_TURNSTILE_SITE_KEY),{headers:{...secureHeaders,'Content-Type':'text/html; charset=utf-8'}});
    }
    if(['/css/login.css','/js/login.js','/assets/logo-titan-security.png'].includes(p))return await context.next();
    if(!await authenticated(request,env))return p.startsWith('/api/')?response('Sesión requerida',401):request.method==='GET'||request.method==='HEAD'?redirect('/login'):response('Sesión requerida',401);
    const res=await context.next();const headers=new Headers(res.headers);for(const [k,v] of Object.entries(secureHeaders))headers.set(k,v);return new Response(res.body,{status:res.status,statusText:res.statusText,headers});
  }catch(e){console.error('CloudSentinel: error interno de autenticación',e?.name||'Error');return response('CloudSentinel: error interno de autenticación. Revisar registros de Functions.',503);}
}
