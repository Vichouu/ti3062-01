// La autenticación y la sesión están verificadas por functions/_middleware.js.
// R2 privado; no entregar URLs públicas ni credenciales al navegador.
const KEY='cloudsentinel/proyecto-01.json';
const MAX=24*1024*1024;
const headers={'Cache-Control':'private, no-store','Content-Type':'application/json; charset=utf-8','X-Content-Type-Options':'nosniff'};
const json=(value,status=200,extra={})=>new Response(JSON.stringify(value),{status,headers:{...headers,...extra}});
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const rows=x=>Array.isArray(x)&&x.every(r=>obj(r)&&typeof r.id==='string')&&new Set(x.map(r=>r.id)).size===x.length;
function valid(x){
 return obj(x)&&x.versionEsquema===1&&x.proyecto?.numeroLista==='01'&&obj(x.proyecto.empresa)&&obj(x.planificacion)&&rows(x.planificacion.tareas)&&rows(x.planificacion.hitos)&&obj(x.problematica)&&obj(x.infraestructura)&&obj(x.cloud)&&obj(x.cia)&&obj(x.gobiernoTI)&&['requerimientos','pruebas','rubrica','controlesNist','evidencias','riesgosResiduales','hallazgos','mejoras','bitacora'].every(k=>rows(x[k]))&&x.evidencias.every(e=>!Object.hasOwn(e,'imagen')||typeof e.imagen==='string'&&/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(e.imagen));
}
async function readBody(req){
 const reader=req.body?.getReader();if(!reader)return null;
 const decoder=new TextDecoder();let n=0,parts=[];
 while(true){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>MAX){await reader.cancel();return null;}parts.push(decoder.decode(value,{stream:true}));}
 parts.push(decoder.decode());return parts.join('');
}
export async function onRequest({request,env}){
 const bucket=env.CS_PROJECT_STORAGE;
 if(!bucket)return json({error:'Almacenamiento compartido no configurado (CS_PROJECT_STORAGE).'},503);
 if(request.method==='GET'){
  const entry=await bucket.get(KEY);
  if(!entry)return json({error:'Sin versión compartida todavía.'},404);
  return new Response(entry.body,{headers:{...headers,ETag:entry.httpEtag}});
 }
 if(request.method!=='PUT')return json({error:'Método no permitido.'},405,{Allow:'GET, PUT'});
 if(request.headers.get('Origin')!==new URL(request.url).origin)return json({error:'Origen no autorizado.'},403);
 if(!request.headers.get('Content-Type')?.startsWith('application/json'))return json({error:'Formato no permitido.'},415);
 const prior=request.headers.get('If-Match'),create=request.headers.get('If-None-Match');
 if((!prior&&create!=='*')||(prior&&create)||prior&& !/^"[a-f0-9]{32}(?:-\d+)?"$/i.test(prior))return json({error:'Se requiere versión de origen válida.'},428);
 if(Number(request.headers.get('Content-Length'))>MAX)return json({error:'Proyecto supera 24 MiB. Exporta un respaldo.'},413);
 const body=await readBody(request);if(body===null)return json({error:'Proyecto supera 24 MiB. Exporta un respaldo.'},413);
 let parsed;try{parsed=JSON.parse(body);}catch{return json({error:'JSON inválido.'},400);}
 if(!valid(parsed))return json({error:'Estructura del proyecto inválida.'},422);
 const cond=new Headers(prior?{'If-Match':prior}:{'If-None-Match':'*'});
 const saved=await bucket.put(KEY,body,{onlyIf:cond,httpMetadata:{contentType:'application/json'}});
 if(!saved)return json({error:'Otro navegador guardó una versión más nueva. Conserva tu respaldo y carga la versión compartida.'},412);
 return json({ok:true},200,{ETag:saved.httpEtag});
}
