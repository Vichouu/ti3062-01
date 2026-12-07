'use strict';
// Inventario observado, separado del JSON académico y de la persistencia local.
let awsObservation=null, awsBusy=false, awsFailure='';
const awsLabels={vpc:'VPC',instances:'Instancias EC2',subnets:'Subredes',groups:'Security Groups',routes:'Tablas de rutas',gateways:'Internet Gateways',addresses:'IP elásticas asociadas',volumes:'Volúmenes EBS asociados',snapshots:'Snapshots propios de los volúmenes',images:'AMI de las instancias'};
const awsErrors={CONFIG_INCOMPLETA:'Faltan variables o secretos de AWS en Cloudflare.',ExpiredToken:'Las credenciales temporales vencieron. Renueva las tres credenciales del laboratorio.',ExpiredTokenException:'Las credenciales temporales vencieron.',RequestExpired:'La solicitud ha expirado.',InvalidClientTokenId:'Credenciales inválidas o vencidas.',AuthFailure:'AWS rechazó la autenticación. Revisa la sesión y región.',UnauthorizedOperation:'El rol AWS no autoriza esta consulta.',AccessDenied:'El rol AWS no autoriza esta consulta.',VPC_NO_ENCONTRADA:'La VPC no existe en la región o cuenta configurada.',ERROR_CONEXION:'No se pudo conectar con AWS.',LIMITE_PAGINACION:'Se alcanzó el límite de paginación; no se muestran resultados incompletos.',RESPUESTA_INVALIDA:'La respuesta de AWS no pudo validarse.',SESSION:'La sesión de CloudSentinel terminó. Inicia sesión nuevamente.'};
const awsMessage=code=>awsErrors[code]||('Consulta no disponible ('+String(code||'error desconocido')+').');
const awsYes=v=>v===true?'Sí':v===false?'No':'—';
const awsJoin=a=>a?.filter(Boolean).join(', ')||'—';
const awsTime=v=>v?dateTimeCL(v):'—';
const awsRule=r=>[r.ipProtocol==='-1'?'Todos':r.ipProtocol||'—',r.fromPort===null?'—':r.fromPort+(r.toPort!==r.fromPort?'–'+r.toPort:''),awsJoin([...r.ipv4,...r.ipv6,...r.groups,...r.prefixes])];
function awsTable(key,rows){
  switch(key){
    case 'vpc':return table(['Nombre','ID','CIDR','Estado'],rows.map(r=>[r.name,r.vpcId,r.cidrBlock,r.state]));
    case 'instances':return table(['Nombre','Estado','ID / tipo','IP privada','IP pública','Zona','Subred'],rows.map(r=>[r.name,r.state,[r.instanceId,r.instanceType].filter(Boolean).join(' / '),r.privateIpAddress,r.ipAddress||'Sin IP pública',r.zone,r.subnetId]));
    case 'subnets':return table(['Nombre','ID','CIDR','Zona','IP pública automática','Estado'],rows.map(r=>[r.name,r.subnetId,r.cidrBlock,r.availabilityZone,awsYes(r.mapPublicIpOnLaunch),r.state]));
    case 'groups':return rows.map(r=>'<div class="aws-group"><h3>'+esc(r.groupName)+' <small>'+esc(r.groupId)+'</small></h3><p>Entrada</p>'+table(['Protocolo','Puertos / tipo','Origen'],r.ingress.map(awsRule))+'<p>Salida</p>'+table(['Protocolo','Puertos / tipo','Destino'],r.egress.map(awsRule))+'</div>').join('')||table(['Grupo'],[]);
    case 'routes':return rows.map(r=>'<div class="aws-group"><h3>'+esc(r.name||r.routeTableId)+' <small>'+esc(r.routeTableId)+'</small></h3><p>Asociaciones: '+esc(awsJoin(r.associations.map(a=>a.main?'Principal':a.subnetId)))+'</p>'+table(['Destino','Objetivo','Estado'],r.routes.map(x=>[x.destinationCidrBlock||x.destinationIpv6CidrBlock||x.destinationPrefixListId,x.gatewayId||x.natGatewayId||x.networkInterfaceId||x.transitGatewayId||x.vpcPeeringConnectionId||x.instanceId||x.egressOnlyInternetGatewayId,x.state]))+'</div>').join('')||table(['Tabla'],[]);
    case 'gateways':return table(['Nombre','ID','VPC / estado'],rows.map(r=>[r.name,r.internetGatewayId,r.attachments.map(a=>a.vpcId+' / '+a.state).join(', ')]));
    case 'addresses':return table(['IP pública','ID de asignación','Instancia','Interfaz','IP privada'],rows.map(r=>[r.publicIp,r.allocationId,r.instanceId,r.networkInterfaceId,r.privateIpAddress]));
    case 'volumes':return table(['Nombre','ID','GiB','Tipo','Cifrado','Estado','Instancia / dispositivo'],rows.map(r=>[r.name,r.volumeId,r.size,r.volumeType,awsYes(r.encrypted),r.state,r.attachments.map(a=>[a.instanceId,a.device].join(' / ')).join(', ')]));
    case 'snapshots':return table(['ID','Volumen','Estado','Cifrado','GiB','Creado (Chile)'],rows.map(r=>[r.snapshotId,r.volumeId,r.status,awsYes(r.encrypted),r.volumeSize,awsTime(r.startTime)]));
    case 'images':return table(['AMI','Nombre','Estado','Creación (Chile)','Snapshots referenciados'],rows.map(r=>[r.imageId,r.name,r.state,awsTime(r.creationDate),awsJoin(r.snapshots)]));
  }
  return '';
}
function awsPage(){
  let out=heading('Inventario AWS en vivo','Consulta bajo demanda de la infraestructura real de Titan Security','<button class="button" id="aws-refresh" '+(awsBusy?'disabled':'')+'>'+(awsBusy?'Consultando AWS…':'Consultar AWS')+'</button>');
  out+='<div class="notice">Solo lectura · AWS EC2 API · VPC del proyecto · No modifica AWS ni sobrescribe registros existentes. Completa campos de infraestructura vacíos usando datos observados.</div>';
  if(awsBusy)return out+'<div class="panel" role="status">Consultando los recursos reales. Puede tardar unos segundos…</div>';
  if(awsFailure)return out+'<div class="panel" role="alert"><h2 class="bad">Consulta no disponible</h2><p>'+esc(awsFailure)+'</p><p class="muted">No se muestran datos simulados ni resultados anteriores como actuales.</p></div>';
  if(!awsObservation)return out+'<div class="panel"><h2>Conexión AWS</h2><p>Presiona Consultar AWS para verificar los recursos de la VPC. No se han consultado datos en esta sesión.</p></div>';
  const a=awsObservation, sections=a.sections;
  const count=key=>sections[key]?.status==='ok'?sections[key].items.length:'—';
  out+='<div class="panel section"><h2>Resultado de conexión <span class="chip">'+(a.status==='ok'?'Consulta completa':'Consulta parcial')+'</span></h2><div class="aws-meta"><span>Fuente: <b>'+esc(a.source)+'</b></span><span>Región: <b>'+esc(a.region)+'</b></span><span>VPC: <b>'+esc(a.vpcId)+'</b></span><span>Consultado (Chile): <b>'+esc(awsTime(a.queriedAt))+'</b></span></div><p class="muted">Lectura puntual, no monitoreo continuo. Una instancia running no garantiza que la aplicación esté disponible.</p><button class="button" id="aws-export">Descargar resultado JSON</button></div>';
  out+='<div class="metrics">'+metric('Instancias EC2',count('instances'),'Instancias en la VPC')+metric('Subredes',count('subnets'),'Red AWS')+metric('Security Groups',count('groups'),'Reglas de red')+metric('Volúmenes EBS',count('volumes'),'Adjuntos a instancias')+metric('Snapshots propios',count('snapshots'),'De volúmenes asociados')+metric('Secciones disponibles',Object.values(sections).filter(s=>s.status==='ok').length+' / '+Object.keys(awsLabels).length,'Inventario por recurso',a.status==='ok'?'green':'')+'</div>';
  out+=Object.entries(awsLabels).map(([key,label])=>{const s=sections[key];return panel(label,s?.status==='ok'?awsTable(key,s.items):'<p class="bad">'+esc(awsMessage(s?.code))+'</p>');}).join('');
  return out+'<p class="muted">Alcance: las IP elásticas y EBS se vinculan a las instancias actuales; snapshots propios de esos volúmenes; AMI de lanzamiento de dichas instancias. No incluye recursos de otras VPC ni AMI de respaldo no asociadas.</p>';
}
// Completa solo campos reales vacíos. Nunca cambia estados académicos o evidencias.
let awsMergeNote='';
function applyAwsObserved(a){
  const infra=d?.infraestructura;
  if(!infra)return '';
  const get=k=>a.sections[k]?.status==='ok'?a.sections[k].items:[];
  let filled=0,conflicts=0;
  function set(o,k,v){
    if(!o||v===null||v===undefined||v==='')return;
    if(o[k]===null||o[k]===undefined||o[k]===''){o[k]=v;filled++;}
    else if(o[k]!==v)conflicts++;
  }
  const vpc=get('vpc').find(x=>x.vpcId===a.vpcId);
  if(!vpc)return 'No se incorporaron datos: la VPC no está verificada.';
  if(infra.vpc?.idAws&&infra.vpc.idAws!==vpc.vpcId)return 'No se incorporaron datos porque el ID VPC registrado difiere del observado.';
  set(infra,'region',a.region);set(infra.vpc,'idAws',vpc.vpcId);
  set(infra.direccionamiento,'cidrVpc',vpc.cidrBlock);
  const gateways=get('gateways');if(gateways.length===1)set(infra.internetGateway,'idAws',gateways[0].internetGatewayId);
  const zones=new Set();
  for(const record of infra.instancias||[]){
    const matches=get('instances').filter(x=>x.name?.toLowerCase()===record.hostname?.toLowerCase());
    if(matches.length!==1)continue;
    const instance=matches[0];if(record.idAws&&record.idAws!==instance.instanceId){conflicts++;continue;}
    set(record,'idAws',instance.instanceId);set(record,'ipPrivada',instance.privateIpAddress);set(record,'ipPublica',instance.ipAddress);
    if(instance.zone)zones.add(instance.zone);
    const subnet=get('subnets').find(x=>x.subnetId===instance.subnetId);
    const target=infra.subredes?.find(x=>x.tipo===record.subred);
    if(subnet&&target){set(target,'idAws',subnet.subnetId);set(infra.direccionamiento,record.subred==='publica'?'cidrPublica':'cidrPrivada',subnet.cidrBlock);}
  }
  if(zones.size===1)set(infra,'zonaDisponibilidad',[...zones][0]);
  if(filled){persist();refreshSource('Infraestructura sincronizada desde AWS');}
  return 'Campos de infraestructura completados: '+filled+'. Diferencias con datos registrados: '+conflicts+'. Se conservan los registros existentes.';
}
function awsSummaryPanel(){
  let html='<div class="actions"><button class="button" id="aws-refresh" '+(awsBusy?'disabled':'')+'>'+(awsBusy?'Sincronizando AWS…':'Sincronizar AWS y actualizar resumen')+'</button><button class="row-edit" data-go="aws">Ver inventario completo</button></div>';
  if(awsBusy)html+='<p role="status">Consultando AWS en tiempo real…</p>';
  else if(awsFailure)html+='<p class="bad" role="alert">'+esc(awsFailure)+'</p>';
  else if(awsObservation){
    const a=awsObservation,s=a.sections.instances,instances=s?.status==='ok'?s.items:[];
    html+='<p class="muted">Fuente: '+esc(a.source)+' · '+esc(a.region)+' · '+esc(awsTime(a.queriedAt))+' · '+(a.status==='ok'?'Consulta completa':'Consulta parcial')+'</p>';
    if(s?.status==='ok')html+=table(['Instancia','Estado EC2','IP privada'],instances.map(x=>[x.name||x.instanceId,x.state,x.privateIpAddress]));
    else html+='<p class="bad">Estado de instancias no disponible.</p>';
    if(awsMergeNote)html+='<p class="muted">'+esc(awsMergeNote)+'</p>';
  }else html+='<p class="muted">Presiona el botón para consultar el estado actual de las instancias.</p>';
  html+='<p class="muted">El avance, pruebas, controles NIST y riesgos se calculan desde los registros del proyecto. AWS no certifica automáticamente su cumplimiento.</p>';
  return panel('Infraestructura AWS · Estado actual',html);
}
document.addEventListener('click',async event=>{
  if(event.target.closest('#aws-refresh')&&!awsBusy){
    const page=active;
    awsBusy=true;awsObservation=null;awsFailure='';awsMergeNote='';if(page==='home'||page==='aws')show(page);
    try{
      const res=await fetch('/api/aws',{headers:{'X-CS-AWS':'inventory'},credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(90000)});
      if(res.status===401||res.redirected)throw Error(awsMessage('SESSION'));
      if(!res.headers.get('Content-Type')?.includes('application/json'))throw Error('La función AWS no está disponible. Comprueba el despliegue de Cloudflare.');
      const data=await res.json();
      if(!res.ok||!['ok','partial'].includes(data.status))throw Error(awsMessage(data.code));
      if(!data.sections||!data.region||!data.vpcId||!data.queriedAt)throw Error('Respuesta incompleta de la función de inventario.');
      awsObservation=data;
      awsMergeNote=applyAwsObserved(data);
    }catch(e){awsFailure=e.message||'Error de conexión.';}finally{awsBusy=false;if(active==='aws'||active==='home')show(active);}
  }
  if(event.target.closest('#aws-export')&&awsObservation){
    const url=URL.createObjectURL(new Blob([JSON.stringify(awsObservation,null,2)],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download='CloudSentinel-AWS-'+awsObservation.queriedAt.slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
});
