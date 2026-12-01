
const B2B_AUDIT_SHEET='AdminB2B_Auditoria';
function b2bAdminRequire_(){
 const allowed=String(PropertiesService.getScriptProperties().getProperty('B2B_ADMIN_EMAIL')||'').trim().toLowerCase();
 const active=String(Session.getActiveUser().getEmail()||'').trim().toLowerCase();
 const effective=String(Session.getEffectiveUser().getEmail()||'').trim().toLowerCase();
 if(!allowed||active!==allowed||effective!==allowed)throw Error('Acceso administrativo no autorizado.');
 return active;
}
function b2bRows_(name,headers){
 const sh=getSheet_(name,headers),v=sh.getDataRange().getValues(),h=v.shift()||[];
 return v.map(row=>Object.fromEntries(h.map((k,i)=>[String(k),row[i]])));
}
function b2bDate_(v){if(!v)return '';if(typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v))return v;const d=new Date(v);return isNaN(d.getTime())?'':Utilities.formatDate(d,'America/Lima','yyyy-MM-dd');}
function b2bStatus_(v){return String(v||'').trim().toLowerCase();}
function b2bName_(a){return String(a.nombreComercial||a.tradeName||a.razonSocial||a.legalName||'Agencia sin nombre');}
function b2bNum_(v){return Number.isFinite(Number(v))?Number(v):0;}
function b2bRange_(period,from,to,today){
 if(period==='custom'){if(!/^\d{4}-\d{2}-\d{2}$/.test(from)||!/^\d{4}-\d{2}-\d{2}$/.test(to)||from>to)throw Error('Rango inválido');return [from,to];}
 if(period==='day')return [today,today];
 if(period==='month'){const d=new Date(today+'T12:00:00Z');d.setUTCMonth(d.getUTCMonth()+1,0);return [today.slice(0,7)+'-01',d.toISOString().slice(0,10)];}
 const d=new Date(today+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-((d.getUTCDay()+6)%7));const start=d.toISOString().slice(0,10);d.setUTCDate(d.getUTCDate()+6);return [start,d.toISOString().slice(0,10)];
}
function b2bCompute_(agencies,orders,period,from,to,today){
 const range=b2bRange_(period,from,to,today),within=d=>!!d&&d>=range[0]&&d<=range[1],paid=o=>o.status==='pagado';
 const created=orders.filter(o=>within(o.created)),collected=orders.filter(o=>paid(o)&&within(o.paidDate));
 const money=()=>({PEN:0,USD:0}),gross=money(),net=money(),fees=money(),pending=money();
 const add=(m,c,v)=>{if(c==='PEN'||c==='USD')m[c]+=b2bNum_(v);};
 collected.forEach(o=>{add(gross,o.currency,o.total);add(net,o.currency,o.net);add(fees,o.currency,o.fee);});
 created.filter(o=>o.status==='pendiente').forEach(o=>add(pending,o.currency,o.total));
 const reservations=orders.flatMap(o=>o.items.map(i=>({...i,code:o.code,agency:o.agency,agencyId:o.agencyId,created:o.created,paidDate:o.paidDate,payment:o.status})));
 const scheduled=reservations.filter(i=>within(i.date)),confirmed=scheduled.filter(i=>i.payment==='pagado'&&i.status==='Confirmada');
 const ranks=new Map(),get=o=>{const key=o.agencyId||o.agency;if(!ranks.has(key))ranks.set(key,{name:o.agency,orders:0,paid:0,expired:0,pending:0,gross:money(),reservations:0});return ranks.get(key);};
 created.forEach(o=>{const a=get(o);a.orders++;if(paid(o))a.paid++;else if(o.status==='vencido')a.expired++;else if(o.status==='pendiente')a.pending++;});
 collected.forEach(o=>add(get(o).gross,o.currency,o.total));scheduled.forEach(i=>get(i).reservations++);
 const daily={};collected.forEach(o=>add(daily[o.paidDate]||(daily[o.paidDate]=money()),o.currency,o.total));const methods={};collected.forEach(o=>{const k=o.method||'Anterior';if(!methods[k])methods[k]={count:0,gross:money()};methods[k].count++;add(methods[k].gross,o.currency,o.total)});const tours={};confirmed.forEach(i=>{const k=i.name||'Servicio';tours[k]=(tours[k]||0)+i.pax;});
 return {range,methods:Object.entries(methods).map(([name,v])=>({name,...v})),tours:Object.entries(tours).sort((a,b)=>b[1]-a[1]).slice(0,10).map(([name,pax])=>({name,pax})),metrics:{gross,net,fees,pending,orders:created.length,paid:created.filter(paid).length,expired:created.filter(o=>o.status==='vencido').length,registrations:agencies.filter(a=>within(a.created)).length,reservations:scheduled.length,confirmed:confirmed.length,passengers:confirmed.reduce((a,i)=>a+i.pax,0),undated:orders.filter(o=>paid(o)&&!o.paidDate).length},rank:Array.from(ranks.values()).map(a=>({...a,conversion:a.orders?Math.round(a.paid/a.orders*1000)/10:null})),daily:Object.entries(daily).sort((a,b)=>a[0].localeCompare(b[0])).map(([date,amount])=>({date,...amount})),reservations};
}
function b2bAdminLoad(query){
 b2bAdminRequire_();query=query||{};const today=b2bDate_(new Date()),now=Date.now();
 const agencies=b2bRows_(SHEET_AGENCIES,AGENCY_HEADERS).filter(a=>a.id).map(a=>({id:String(a.id),name:b2bName_(a),email:String(a.correo||a.accessEmail||''),country:String(a.country||a.pais||''),created:b2bDate_(a.fechaRegistro),status:String(a.estado||''),verified:['si','sí','yes'].includes(b2bStatus_(a.emailVerificado))}));
 const orders=b2bRows_(SHEET_ORDERS,ORDER_HEADERS).filter(o=>o.codigoOrden).map(o=>{
 const raw=b2bStatus_(o.estadoPago),due=new Date(o.fechaVencimientoPago||'').getTime(),status=raw==='pendiente'&&due<now?'vencido':raw,items=parseJsonSafe_(o.serviciosJson,[]);
 return {code:String(o.codigoOrden),agency:String(o.agenciaNombre||''),agencyId:String(o.agenciaId||''),created:b2bDate_(o.fechaOrden),paidDate:b2bDate_(o.fechaPagoManual||o.fechaPagoMercadoPago||o.fechaPagoPaypal),status,method:String(o.metodoPago||''),currency:String(o.moneda||''),total:b2bNum_(o.montoComisionado),net:b2bNum_(o.subtotalNeto),fee:b2bNum_(o.comisionPaypalBanco),confirmedMail:!!o.correoConfirmacionEnviado,items:(Array.isArray(items)?items:[]).map(i=>({id:String(i.id||''),name:String(i.serviceName||''),date:String(i.travelDate||'').slice(0,10),time:String(i.serviceTime||''),pax:b2bNum_(i.pax),lead:[i.lead?.firstName,i.lead?.lastName].filter(Boolean).join(' '),passengerNames:(i.passengers||[]).map(p=>[p.firstName,p.lastName].filter(Boolean).join(' ')).join(' '),pickup:String(i.pickupPoint||''),window:String(i.pickupWindow||''),status:String(i.reservationStatus||'')}))};
 });
 const result=b2bCompute_(agencies,orders,query.period||'week',query.from||'',query.to||'',today);
 const filter=String(query.search||'').toLowerCase().slice(0,150),section=String(query.section||''),status=String(query.status||''),match=(...v)=>!filter||v.join(' ').toLowerCase().includes(filter),desc=(a,b)=>String(b.created).localeCompare(String(a.created)),inRange=d=>d>=result.range[0]&&d<=result.range[1];
 const ar=agencies.filter(a=>match(a.name,a.email,a.country)&&(!status||section!=='agencies'||b2bStatus_(a.status)===status)).sort(desc);
 const or=orders.filter(o=>match(o.code,o.agency)&&(!status||section!=='orders'||o.status===status)&&inRange(query.dateBasis==='payment'?o.paidDate:o.created)).sort(desc);
 const pendingOrders=orders.filter(o=>o.status==='pendiente'&&match(o.code,o.agency)).sort((a,b)=>a.created.localeCompare(b.created));
 const basis=query.dateBasis==='payment'?'paidDate':query.dateBasis==='created'?'created':'date';const sortKey=query.sort==='passenger'?'lead':query.sort==='agency'?'agency':query.sort==='payment'?'paidDate':'date';const rr=result.reservations.filter(i=>match(i.name,i.lead,i.passengerNames,i.agency,i.code)&&(!status||section!=='reservations'||i.payment===status)&&inRange(i[basis])).sort((a,b)=>String(a[sortKey]||'').localeCompare(String(b[sortKey]||''),'es')||a.date.localeCompare(b.date)||a.time.localeCompare(b.time));
 const pr=orders.filter(o=>o.status==='pagado'&&inRange(o.paidDate)&&match(o.code,o.agency)).sort((a,b)=>b.paidDate.localeCompare(a.paidDate));
 const latestReservations=result.reservations.slice().sort(desc).slice(0,8);
 delete result.reservations;
 return {...result,today,agencies:ar.slice(0,300),orders:or.slice(0,300),pendingOrders:pendingOrders.slice(0,300),reservations:rr.slice(0,300),payments:pr.slice(0,300),totals:{agencies:ar.length,orders:or.length,pendingOrders:pendingOrders.length,reservations:rr.length,payments:pr.length},latest:{reservations:latestReservations,agencies:agencies.slice().sort(desc).slice(0,8),orders:orders.slice().sort(desc).slice(0,8),payments:orders.filter(o=>o.status==='pagado').sort((a,b)=>b.paidDate.localeCompare(a.paidDate)).slice(0,8)}};
}
function b2bAudit_(actor,action,code,detail){
 const sh=getSheet_(B2B_AUDIT_SHEET,['fecha','usuario','accion','referencia','detalle']);appendObjectRow_(sh,{fecha:new Date(),usuario:actor,accion:action,referencia:code,detalle:detail});
}
function b2bAdminMutate(p){
 const actor=b2bAdminRequire_();p=p||{};const action=String(p.action||''),code=String(p.code||'').trim();if(!code||code.length>100)throw Error('Referencia inválida');
 const lock=LockService.getScriptLock();lock.waitLock(20000);
 try{
 if(action==='approve'||action==='suspend'){
  const sh=getSheet_(SHEET_AGENCIES,AGENCY_HEADERS),v=sh.getDataRange().getValues(),h=v[0].map(String),idx=h.indexOf('id'),row=v.findIndex((a,i)=>i>0&&String(a[idx])===code);
  if(row<1)throw Error('Agencia no encontrada');const d=Object.fromEntries(h.map((k,i)=>[k,v[row][i]]));
  if(action==='approve'&&!['sí','si','yes'].includes(b2bStatus_(d.emailVerificado)))throw Error('Primero debe verificar el correo.');
  const next=action==='approve'?'Aprobado':'Suspendido';if(d.estado===next)return {ok:true,message:'Sin cambios'};
  setCellByHeader_(sh,row+1,h,'estado',next);b2bAudit_(actor,action,code,next);
  if(action==='approve'){try{agencyMail_({to:d.correo||d.accessEmail,subject:'Acceso aprobado | My Cusco Trip',htmlBody:agencyNoticeHTML_('Tu acceso está habilitado','<p>Estimada agencia '+escapeHtml_(b2bName_(d))+', tu cuenta ha sido aprobada.</p><p><a href="'+PORTAL_BASE_URL+'/login.html">Ingresar al portal</a></p>')});}catch(e){return {ok:true,message:'Agencia aprobada; no se pudo enviar el correo.'};}}
  return {ok:true,message:'Estado actualizado'};
 }
 const t=findOrderByCode_(code);if(!t)throw Error('Orden no encontrada');const d=t.data,st=b2bStatus_(d.estadoPago),items=parseJsonSafe_(d.serviciosJson,[]);
 if(!Array.isArray(items)||!items.length)throw Error('Orden sin reservas válidas');
 if(action==='pickup'){
  const item=items.find(i=>String(i.id)===String(p.itemId));if(!item)throw Error('Reserva no encontrada');
  const w=String(p.window||'').trim();if(!/^([01]\d|2[0-3]):[0-5]\d - ([01]\d|2[0-3]):[0-5]\d$/.test(w)||w.slice(0,5)>=w.slice(8))throw Error('Usa un rango válido HH:mm - HH:mm');
  item.pickupWindow=w;setCellByHeader_(t.sheet,t.row,t.headers,'serviciosJson',JSON.stringify(items));b2bAudit_(actor,action,code,String(item.id)+' '+w);return {ok:true,message:'Recojo actualizado'};
 }
 if(!['confirmTransfer','confirmOperation','retryConfirmation'].includes(action)||p.verified!==true)throw Error('Acción no autorizada o sin verificación.');
 if(action==='confirmTransfer'){
  if(d.metodoPago!=='transfer'||!['pendiente','vencido'].includes(st))throw Error('Solo transferencias pendientes o vencidas.');
  setCellByHeader_(t.sheet,t.row,t.headers,'fechaPagoManual',new Date());setCellByHeader_(t.sheet,t.row,t.headers,'estadoPago','Pagado');d.estadoPago='Pagado';
 }else if(st!=='pagado')throw Error('Primero verifica el pago.');
 if(action==='retryConfirmation'&&!items.every(i=>i.reservationStatus==='Confirmada'))throw Error('Confirma la operación primero.');
 const wasConfirmed=items.every(i=>i.reservationStatus==='Confirmada');items.forEach(i=>i.reservationStatus='Confirmada');d.serviciosJson=JSON.stringify(items);setCellByHeader_(t.sheet,t.row,t.headers,'serviciosJson',d.serviciosJson);
 b2bAudit_(actor,action,code,'Pago y disponibilidad verificados');
 if(!d.correoConfirmacionEnviado||!wasConfirmed){try{agencySendPaid_(d);setCellByHeader_(t.sheet,t.row,t.headers,'correoConfirmacionEnviado',new Date());}catch(e){return {ok:true,message:'Confirmado. Falló el correo; usa Reintentar correo.'};}}
 return {ok:true,message:'Reservas confirmadas'};
 }finally{lock.releaseLock();}
}
