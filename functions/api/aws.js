// Proxy autenticado de inventario; los secretos nunca llegan al navegador.
const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers});
export async function onRequest({request,env}){
 if(request.method!=='GET')return json({status:'error',code:'METODO_NO_PERMITIDO'},405);
 if(request.headers.get('X-CS-AWS')!=='inventory'||new URL(request.url).search)return json({status:'error',code:'SOLICITUD_NO_PERMITIDA'},403);
 try{
 const url=new URL(env.AWS_LAMBDA_URL),token=env.INVENTORY_TOKEN;
 if(url.protocol!=='https:'||!/^([a-z0-9]+)\.lambda-url\.[a-z0-9-]+\.on\.aws$/.test(url.hostname)||url.username||url.password||url.search||url.hash||url.pathname!=='/'||!token)return json({status:'error',code:'CONFIG_INCOMPLETA'},503);
 const r=await fetch(url,{headers:{Authorization:'Bearer '+token,'X-Inventory-Token':token},redirect:'manual',signal:AbortSignal.timeout(55000)});
 if(!r.ok)return json({status:'error',code:'LAMBDA_HTTP_'+r.status},502);
 const a=await r.json();
 if(a.vpcId!==env.AWS_VPC_ID||a.region!==env.AWS_REGION||!a.sections||!['ok','partial','error'].includes(a.status))return json({status:'error',code:'RESPUESTA_INVALIDA'},502);
 return json(a,a.status==='error'?502:200);
 }catch{return json({status:'error',code:'ERROR_CONEXION'},503);}
}
