// CloudSentinel: inventario EC2 de solo lectura, limitado a la VPC configurada.
// Las credenciales se leen exclusivamente desde secretos de Pages Functions.
const enc = new TextEncoder();
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2,'0')).join('');
const sha = async s => hex(await crypto.subtle.digest('SHA-256',enc.encode(s)));
async function hmac(key,s){
  const k=await crypto.subtle.importKey('raw',typeof key==='string'?enc.encode(key):key,{name:'HMAC',hash:'SHA-256'},false,['sign']);
  return crypto.subtle.sign('HMAC',k,enc.encode(s));
}
const allowed = new Set(['DescribeVpcs','DescribeInstances','DescribeSubnets','DescribeSecurityGroups','DescribeRouteTables','DescribeInternetGateways','DescribeAddresses','DescribeVolumes','DescribeSnapshots','DescribeImages']);
const headers = {'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers});
class ApiError extends Error { constructor(code){super(code);this.code=code;} }
const config = env => {
  const clean = k => typeof env[k] === 'string' ? env[k].trim() : '';
  const region=clean('AWS_REGION'), vpc=clean('AWS_VPC_ID'), key=clean('AWS_ACCESS_KEY_ID'), secret=clean('AWS_SECRET_ACCESS_KEY'), token=clean('AWS_SESSION_TOKEN').replace(/\s/g,'');
  if(key && !/^[A-Z0-9]{16,128}$/.test(key))throw new ApiError('FORMATO_ACCESS_KEY');
  if(secret && !/^[A-Za-z0-9/+=]{40}$/.test(secret))throw new ApiError('FORMATO_SECRET_KEY');
  if(token && !/^[A-Za-z0-9/+=_-]+$/.test(token))throw new ApiError('FORMATO_SESSION_TOKEN');
  if(!/^[a-z]{2}(?:-[a-z]+)+-\d+$/.test(region||'')||!/^vpc-[a-f0-9]{8,17}$/.test(vpc||'')||!key||!secret||(key.startsWith('ASIA')&&!token))throw new ApiError('CONFIG_INCOMPLETA');
  return {region,vpc,key,secret,token};
};
export async function signedRequest(c,action,params={},now=new Date()){
  if(!allowed.has(action))throw new ApiError('OPERACION_NO_PERMITIDA');
  const host='ec2.'+c.region+'.amazonaws.com';
  const body=new URLSearchParams({Action:action,Version:'2016-11-15',...params}).toString();
  const date=now.toISOString().replace(/[:-]|\.\d{3}/g,''), day=date.slice(0,8);
  const reqHeaders={'content-type':'application/x-www-form-urlencoded; charset=utf-8',host,'x-amz-date':date,...(c.token?{'x-amz-security-token':c.token}:{})};
  const names=Object.keys(reqHeaders).sort(), signed=names.join(';');
  const canonical=['POST','/','',names.map(n=>n+':'+reqHeaders[n].trim()+'\n').join(''),signed,await sha(body)].join('\n');
  const scope=day+'/'+c.region+'/ec2/aws4_request';
  const stringToSign=['AWS4-HMAC-SHA256',date,scope,await sha(canonical)].join('\n');
  let k=await hmac('AWS4'+c.secret,day);
  for(const part of [c.region,'ec2','aws4_request'])k=await hmac(k,part);
  const signature=hex(await hmac(k,stringToSign));
  // fetch generates Host for the fixed HTTPS URL.
  delete reqHeaders.host;
  reqHeaders.authorization='AWS4-HMAC-SHA256 Credential='+c.key+'/'+scope+', SignedHeaders='+signed+', Signature='+signature;
  return {url:'https://'+host+'/',init:{method:'POST',headers:reqHeaders,body,redirect:'manual'}};
}
// Parser for EC2 Query XML: no DTD, external entities, or arbitrary object keys.
const decode=s=>s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi,(_,v)=>{
  const known={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"};
  if(v[0]!=='#')return known[v]??'';
  const n=v[1].toLowerCase()==='x'?parseInt(v.slice(2),16):Number(v.slice(1));
  return n>=0&&n<=0x10ffff?String.fromCodePoint(n):'';
});
export function parseXml(xml){
  if(xml.length>8_000_000||/<!DOCTYPE|<!ENTITY/i.test(xml))throw new ApiError('RESPUESTA_INVALIDA');
  const root={name:'',children:[],text:''}, stack=[root];
  const tokens=xml.match(/<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[[\s\S]*?\]\]>|<[^>]+>|[^<]+/g)||[];
  for(const token of tokens){
    const current=stack.at(-1);
    if(token.startsWith('<?')||token.startsWith('<!--'))continue;
    if(token.startsWith('<![CDATA[')){current.text+=token.slice(9,-3);continue;}
    if(token.startsWith('</')){
      if(stack.length===1||current.name!==token.slice(2,-1).trim().split(':').at(-1))throw new ApiError('RESPUESTA_INVALIDA');
      stack.pop();
    }else if(token.startsWith('<')){
      const match=token.match(/^<([\w:.-]+)(?:\s[^>]*)?\/?\s*>$/);
      if(!match||stack.length>64)throw new ApiError('RESPUESTA_INVALIDA');
      const node={name:match[1].split(':').at(-1),children:[],text:''};current.children.push(node);
      if(!/\/\s*>$/.test(token))stack.push(node);
    }else current.text+=decode(token);
  }
  if(stack.length!==1||root.children.length!==1)throw new ApiError('RESPUESTA_INVALIDA');
  return root.children[0];
}
const child=(n,k)=>n?.children.find(c=>c.name===k);
const val=(n,k)=>child(n,k)?.text.trim()||null;
const list=(n,k)=>child(n,k)?.children.filter(c=>c.name==='item')||[];
const name=n=>list(n,'tagSet').find(t=>val(t,'key')==='Name')?.children.find(c=>c.name==='value')?.text||null;
const bool=(n,k)=>val(n,k)===null?null:val(n,k)==='true';
const filter=(k,values)=>Object.fromEntries([['Filter.1.Name',k],...values.map((v,i)=>['Filter.1.Value.'+(i+1),v])]);
const distinct=a=>[...new Set(a.filter(Boolean))];
const errCode=e=>e instanceof ApiError?e.code:'ERROR_CONEXION';
async function query(c,action,params,fetcher){
  let signed;
  try { signed=await signedRequest(c,action,params); }
  catch(e){if(e instanceof ApiError)throw e;throw new ApiError('FIRMA_'+(e?.name==='TypeError'?'TYPE_ERROR':'CRYPTO_ERROR'));}
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),12000);
  let response,body;
  try {
    // Keep fetch bound to the runtime and pass only well-formed header values.
    response=await fetcher(signed.url,{...signed.init,signal:controller.signal});
    body=await response.text();
  }catch(e){
    // Do not reveal exception messages, headers or credential material.
    throw new ApiError(controller.signal.aborted?'AWS_TIMEOUT':e?.name==='TypeError'?'AWS_FETCH_TYPE_ERROR':'AWS_FETCH_ERROR');
  }finally{clearTimeout(timer);}
  // Never follow redirects with signed AWS credentials. Compatible with all Pages runtime dates.
  if([301,302,303,307,308].includes(response.status))throw new ApiError('AWS_REDIRECT_BLOQUEADO');
  let root;
  try{root=parseXml(body);}catch(e){throw new ApiError('AWS_HTTP_'+response.status+'_XML_INVALIDO');}
  if(!response.ok){
    const code=val(child(child(root,'Errors'),'Error'),'Code');
    throw new ApiError(/^[A-Za-z0-9.]{1,80}$/.test(code||'')?code:'AWS_HTTP_'+response.status);
  }
  if(root.name!==action+'Response')throw new ApiError('RESPUESTA_INVALIDA');
  return root;
}
async function pages(c,action,params,fetcher,extract){
  const rows=[];let next=null;
  for(let i=0;i<3;i++){
    const root=await query(c,action,{...params,...(next?{NextToken:next}:{})},fetcher);
    rows.push(...extract(root));next=val(root,'nextToken');
    if(!next)return rows;
  }
  throw new ApiError('LIMITE_PAGINACION');
}
const pick=(n,keys)=>Object.fromEntries(keys.map(k=>[k,val(n,k)]));
const groupRule=n=>({...pick(n,['ipProtocol','fromPort','toPort']),ipv4:list(n,'ipRanges').map(x=>val(x,'cidrIp')),ipv6:list(n,'ipv6Ranges').map(x=>val(x,'cidrIpv6')),groups:list(n,'groups').map(x=>val(x,'groupId')),prefixes:list(n,'prefixListIds').map(x=>val(x,'prefixListId'))});
export async function inventory(c,fetcher=(url,init)=>globalThis.fetch(url,init)){
  const sections={};
  const section=async (key,fn)=>{try{const items=await fn();sections[key]={status:'ok',items};return items;}catch(e){sections[key]={status:'error',code:errCode(e)};return null;}};
  const get=(action,params,set,map)=>pages(c,action,params,fetcher,r=>list(r,set).map(map));
  const vf=filter('vpc-id',[c.vpc]);
  const vpcs=await section('vpc',()=>get('DescribeVpcs',vf,'vpcSet',n=>({...pick(n,['vpcId','cidrBlock','state']),name:name(n)})));
  if(!vpcs?.some(v=>v.vpcId===c.vpc))return {status:'error',code:vpcs?'VPC_NO_ENCONTRADA':sections.vpc.code,sections};
  const [instances]=await Promise.all([
    section('instances',()=>pages(c,'DescribeInstances',vf,fetcher,r=>list(r,'reservationSet').flatMap(res=>list(res,'instancesSet').map(n=>({...pick(n,['instanceId','instanceType','privateIpAddress','ipAddress','vpcId','subnetId','imageId','launchTime']),name:name(n),state:val(child(n,'instanceState'),'name'),zone:val(child(n,'placement'),'availabilityZone'),groups:list(n,'groupSet').map(g=>val(g,'groupId')),volumes:list(n,'blockDeviceMapping').map(b=>val(child(b,'ebs'),'volumeId')),interfaces:list(n,'networkInterfaceSet').map(b=>val(b,'networkInterfaceId'))}))))),
    section('subnets',()=>get('DescribeSubnets',vf,'subnetSet',n=>({...pick(n,['subnetId','cidrBlock','availabilityZone','state']),name:name(n),mapPublicIpOnLaunch:bool(n,'mapPublicIpOnLaunch')}))),
    section('groups',()=>get('DescribeSecurityGroups',vf,'securityGroupInfo',n=>({...pick(n,['groupId','groupName']),ingress:list(n,'ipPermissions').map(groupRule),egress:list(n,'ipPermissionsEgress').map(groupRule)}))),
    section('routes',()=>get('DescribeRouteTables',vf,'routeTableSet',n=>({...pick(n,['routeTableId']),name:name(n),associations:list(n,'associationSet').map(a=>({...pick(a,['subnetId']),main:bool(a,'main')})),routes:list(n,'routeSet').map(r=>pick(r,['destinationCidrBlock','destinationIpv6CidrBlock','destinationPrefixListId','gatewayId','natGatewayId','networkInterfaceId','transitGatewayId','vpcPeeringConnectionId','instanceId','egressOnlyInternetGatewayId','state']))}))),
    section('gateways',()=>get('DescribeInternetGateways',filter('attachment.vpc-id',[c.vpc]),'internetGatewaySet',n=>({...pick(n,['internetGatewayId']),name:name(n),attachments:list(n,'attachmentSet').map(a=>pick(a,['vpcId','state']))})))
  ]);
  const dependent=['addresses','volumes','snapshots','images'];
  if(!instances){for(const key of dependent)sections[key]={status:'skipped',code:'INSTANCIAS_NO_DISPONIBLES'};}
  else{
    const ids=distinct(instances.map(i=>i.instanceId)), enis=distinct(instances.flatMap(i=>i.interfaces)), volumeIds=distinct(instances.flatMap(i=>i.volumes)), imageIds=distinct(instances.map(i=>i.imageId));
    const idParams=(prefix,ids)=>Object.fromEntries(ids.map((id,i)=>[prefix+'.'+(i+1),id]));
    const [,volumes,images]=await Promise.all([
      section('addresses',()=>enis.length?get('DescribeAddresses',filter('network-interface-id',enis),'addressesSet',n=>pick(n,['publicIp','allocationId','associationId','instanceId','networkInterfaceId','privateIpAddress'])):[]),
      section('volumes',()=>volumeIds.length?get('DescribeVolumes',idParams('VolumeId',volumeIds),'volumeSet',n=>({...pick(n,['volumeId','size','volumeType','state','availabilityZone']),name:name(n),encrypted:bool(n,'encrypted'),attachments:list(n,'attachmentSet').map(a=>pick(a,['instanceId','device','status']))})):[]),
      section('images',()=>imageIds.length?get('DescribeImages',idParams('ImageId',imageIds),'imagesSet',n=>({...pick(n,['imageId','name','state','creationDate']),snapshots:list(n,'blockDeviceMapping').map(b=>val(child(b,'ebs'),'snapshotId'))})):[])
    ]);
    await section('snapshots',async()=>{
      // Own snapshots linked to project volumes; AMI snapshots may belong to third parties and are not enumerated here.
      if(!volumeIds.length)return [];
      return get('DescribeSnapshots',{'Owner.1':'self',...filter('volume-id',volumeIds)},'snapshotSet',n=>({...pick(n,['snapshotId','volumeId','status','startTime','volumeSize']),encrypted:bool(n,'encrypted')}));
    });
  }
  return {status:Object.values(sections).every(s=>s.status==='ok')?'ok':'partial',sections};
}
export async function onRequest({request,env}){
  if(request.method!=='GET')return json({status:'error',code:'METODO_NO_PERMITIDO'},405);
  if(request.headers.get('X-CS-AWS')!=='inventory'||new URL(request.url).search)return json({status:'error',code:'SOLICITUD_NO_PERMITIDA'},403);
  try{
    const c=config(env),result=await inventory(c);
    return json({...result,region:c.region,vpcId:c.vpc,queriedAt:new Date().toISOString(),source:'AWS EC2 Query API (SigV4)'},result.status==='error'?502:200);
  }catch(e){return json({status:'error',code:errCode(e)},503);}
}
