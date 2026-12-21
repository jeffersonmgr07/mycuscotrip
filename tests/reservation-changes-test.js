const assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm');
const state={rows:[],notifications:0,paypalCalls:[],paid:false,today:'2026-12-21',expectedAmount:'102.86',uuid:null,token:null,staticFetches:0};
const date='2027-02-10', uuid='12345678-abcd-4123-abcd-123456789abc', token='PAYPALTESTORDER123', capture='CAPTURE_TEST';
const context={
  console,Date,Math,
  normalizeCode_:s=>String(s||'').trim().toUpperCase(),clean_:s=>String(s||'').trim(),
  cleanEmail_:s=>String(s||'').trim().toLowerCase(),surnameMatches_:(a,b)=>a.toLowerCase().includes(b.toLowerCase()),
  normalizeText_:s=>String(s||'').toLowerCase(),normalizeCurrency_:s=>String(s).toUpperCase(),number_:(n,d)=>Number.isFinite(Number(n))?Number(n):d,
  findReservation_:code=>code==='CUZ5469EC'?({row:{CodigoReserva:'CUZ5469EC',TitularApellido:'Prueba',TitularWhatsApp:'+5100001234',Estado:'Confirmada',EstadoPago:'Pagado',Moneda:'USD',MontoPagarAhora:946.90,SaldoPendiente:0}}):null,
  LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},CacheService:{getScriptCache:()=>({get(){return 0},put(){}})},
  Utilities:{getUuid:()=>state.uuid||uuid,formatDate:()=> state.today},
  SpreadsheetApp:{flush(){}},MailApp:{sendEmail(){state.notifications++}},
  getProp_:()=> 'live',getPayPalAccessToken_:()=> 'TEST_ONLY',getPayPalApprovalUrl_:o=>o.links?.[0]?.href,
  getSheet_:(_n,headers)=>({appendRow(v){state.rows.push({row:Object.fromEntries(headers.map((h,i)=>[h,v[i]]))})}}),
  readRows_:()=>state.rows.slice(),updateRowFields_:(item,fields)=>Object.assign(item.row,fields),
  UrlFetchApp:{fetch(url,opts){
    if(url==='https://mycuscotrip.com/data/reservas.json'){
      state.staticFetches++;
      const record={codigo:'CUZDC9949',apellido:'Prueba Dos',telefonoContacto:'+5100004321',fechaViaje:'2026-12-20',cantidadPaxs:3,pagos:{moneda:'USD',estado:'PAGADO',porcentajePagado:100,pagadoAhora:1139.90,saldoPendiente:0}};
      return {getResponseCode:()=>200,getContentText:()=>JSON.stringify([record])};
    }
    state.paypalCalls.push([url,opts.method]);let result;
    const id=state.uuid||uuid, orderToken=state.token||token;
    const unit={custom_id:id,amount:{currency_code:'USD',value:state.expectedAmount}};
    if(opts.method==='post' && url.endsWith('/orders')) {
      const p=JSON.parse(opts.payload);assert.equal(p.purchase_units[0].amount.value,state.expectedAmount);assert.equal(p.purchase_units[0].custom_id,id);
      result={id:orderToken,status:'PAYER_ACTION_REQUIRED',links:[{href:'https://www.paypal.com/checkoutnow?token='+orderToken}]};
    } else if(opts.method==='post' && url.endsWith('/capture')) {state.paid=true;result={status:'COMPLETED'};}
    else {if(state.paid)unit.payments={captures:[{id:capture,status:'COMPLETED',amount:{currency_code:'USD',value:state.expectedAmount}}]};result={id:orderToken,status:state.paid?'COMPLETED':state.approved?'APPROVED':'CREATED',purchase_units:[unit],links:[{href:'https://www.paypal.com/checkoutnow?token='+orderToken}]};}
    return {getResponseCode:()=>200,getContentText:()=>JSON.stringify(result)};
  }}
};
vm.createContext(context);
vm.runInContext(fs.readFileSync('google-apps-script/ReservationChanges.gs','utf8'),context);
const run=(fn,p)=>{context.testInput=p;return vm.runInContext(fn+'(testInput)',context)};
const auth={code:'CUZ5469EC',identifier:'Prueba',phoneLast4:'1234',accepted:true};
assert.equal(run('mctChangeTerms_','CUZ5469EC').refund,60948);
assert.equal(run('mctChangeTerms_','CUZ5469EC').change,10286);
assert.throws(()=>run('mctChangeCreate_',{...auth,code:'OTHER',type:'refund',reason:'test'}));
assert.throws(()=>run('mctChangeCreate_',{...auth,phoneLast4:'9999',type:'refund',reason:'test'}));
assert.throws(()=>run('mctChangeCreate_',{...auth,type:'postpone',arrivalDate:'2027-01-04'}));
const refund=run('mctChangeCreate_',{...auth,type:'refund',reason:'test'});
assert.equal(refund.status,'PENDIENTE_REVISION');assert.equal(refund.amount,609.48);assert.equal(state.rows.length,1);
run('mctChangeCreate_',{...auth,type:'refund',reason:'test'});assert.equal(state.rows.length,1);assert.equal(state.notifications,1);
assert.throws(()=>run('mctChangeCreate_',{...auth,type:'postpone',arrivalDate:date}));assert.equal(state.paypalCalls.length,0);
state.rows.length=0;
const created=run('mctChangeCreate_',{...auth,type:'postpone',arrivalDate:date});assert.equal(created.status,'PENDIENTE_PAGO');assert.equal(state.rows.length,1);
const again=run('mctChangeCreate_',{...auth,type:'postpone',arrivalDate:date});assert.equal(again.status,'PENDIENTE_PAGO');assert.equal(state.paypalCalls.filter(x=>x[1]==='post').length,1);
assert.throws(()=>run('mctChangeCapture_',{requestId:uuid,orderId:'INVALIDORDER1234'}));
state.approved=true;
const result=run('mctChangeCapture_',{requestId:uuid,orderId:token});assert.equal(result.status,'PAGO_CONFIRMADO_PENDIENTE_REVISION');assert.equal(result.amount,102.86);
run('mctChangeCapture_',{requestId:uuid,orderId:token});assert.equal(state.paypalCalls.filter(x=>x[0].endsWith('/capture')).length,1);
assert.equal(state.rows[0].row.PayPalCaptureID,capture);
state.rows.length=0;state.paypalCalls.length=0;state.paid=false;state.approved=false;
assert.throws(()=>run('mctChangeCreate_',{...auth,type:'postpone'}));
assert.throws(()=>run('mctChangeCreate_',{...auth,type:'postpone',arrivalDate:'2028-01-05'}));
assert.throws(()=>run('mctChangeCreate_',{...auth,type:'postpone',arrivalDate:date,openDate:true}));
assert.equal(run('mctChangeDate_','2028-01-04'),true);
assert.equal(run('mctChangeHealth_',{}).standardDeadline,'2026-12-20');
assert.equal(run('mctChangeStandardDeadline_','2027-03-10'),'2027-02-23');
assert.equal(run('mctChangeHealth_',{}).acceptingRequests,true);
const open=run('mctChangeCreate_',{...auth,type:'postpone',arrivalDate:'',openDate:true});
assert.equal(open.status,'PENDIENTE_PAGO');
assert.equal(state.rows[0].row.NuevaFecha,'Fecha abierta hasta 2028-01-04');
assert.throws(()=>run('mctChangeCreate_',{...auth,type:'postpone',arrivalDate:date}));
run('mctChangeCreate_',{...auth,type:'postpone',openDate:true});
assert.equal(state.rows.length,1);
state.today='2027-01-03';
assert.equal(run('mctChangeHealth_',{}).acceptingRequests,true);
state.today='2027-01-04';
assert.equal(run('mctChangeHealth_',{}).acceptingRequests,false);
assert.throws(()=>run('mctChangeCreate_',{...auth,type:'refund',reason:'test'}));
// Elizabeth: reserva estática verificada, cargos diferentes y sin reembolso.
state.today='2026-12-21';state.expectedAmount='132.09';state.paid=false;state.approved=false;
state.uuid='22345678-abcd-4123-abcd-123456789abc';state.token='PAYPALTESTORDER456';
const eli={code:'CUZDC9949',identifier:'Prueba Dos',phoneLast4:'4321',accepted:true};
assert.equal(run('mctChangeTerms_','CUZDC9949').change,13209);
assert.equal(run('mctChangeHealth_',{}).bookings.CUZDC9949.openUntil,'2027-12-20');
assert.equal(run('mctChangeHealth_',{}).bookings.CUZDC9949.standardDeadline,'2026-12-05');
assert.throws(()=>run('mctChangeCreate_',{...eli,type:'refund',reason:'test'}));
assert.throws(()=>run('mctChangeCreate_',{...eli,phoneLast4:'9999',type:'postpone',openDate:true}));
assert.throws(()=>run('mctChangeCreate_',{...eli,type:'postpone',arrivalDate:'2027-12-21'}));
assert.throws(()=>run('mctChangeCreate_',{...eli,type:'postpone',arrivalDate:'2026-12-21'}));
const before=state.rows.length;
const eliCreated=run('mctChangeCreate_',{...eli,type:'postpone',openDate:true});assert.equal(eliCreated.status,'PENDIENTE_PAGO');assert.equal(state.rows.length,before+1);
assert.equal(state.rows.at(-1).row.CodigoReserva,'CUZDC9949');assert.equal(state.rows.at(-1).row.NuevaFecha,'Fecha abierta hasta 2027-12-20');assert.equal(state.rows.at(-1).row.Importe,132.09);
assert.throws(()=>run('mctChangeCapture_',{code:'CUZ5469EC',requestId:state.uuid,orderId:state.token}));
state.approved=true;
const eliPaid=run('mctChangeCapture_',{code:'CUZDC9949',requestId:state.uuid,orderId:state.token});
assert.equal(eliPaid.amount,132.09);
assert.equal(state.rows.find(x=>x.row.CodigoReserva==='CUZ5469EC').row.Importe,102.86);
assert.equal(state.rows.find(x=>x.row.CodigoReserva==='CUZDC9949').row.Estado,'PAGO_CONFIRMADO_PENDIENTE_REVISION');
console.log('OK — Elizabeth: reserva estática autenticada, fecha abierta, USD 132.09, sin anulación; aislamiento y PayPal simulado.');
console.log('OK: importes, autorización, rechazo de fecha, solicitud duplicada, PayPal simulado, captura idempotente');
