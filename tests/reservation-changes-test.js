const assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm');
const state={rows:[],notifications:0,paypalCalls:[],paid:false,today:'2026-12-21'};
const date='2027-02-10', uuid='12345678-abcd-4123-abcd-123456789abc', token='PAYPALTESTORDER123', capture='CAPTURE_TEST';
const context={
  console,Date,Math,
  normalizeCode_:s=>String(s||'').trim().toUpperCase(),clean_:s=>String(s||'').trim(),
  cleanEmail_:s=>String(s||'').trim().toLowerCase(),surnameMatches_:(a,b)=>a.toLowerCase().includes(b.toLowerCase()),
  normalizeText_:s=>String(s||'').toLowerCase(),normalizeCurrency_:s=>String(s).toUpperCase(),number_:(n,d)=>Number.isFinite(Number(n))?Number(n):d,
  findReservation_:()=>({row:{CodigoReserva:'CUZ5469EC',TitularApellido:'Prueba',TitularWhatsApp:'+5100001234',Estado:'Confirmada',EstadoPago:'Pagado',Moneda:'USD',MontoPagarAhora:946.90,SaldoPendiente:0}}),
  LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},CacheService:{getScriptCache:()=>({get(){return 0},put(){}})},
  Utilities:{getUuid:()=>uuid,formatDate:()=> state.today},
  SpreadsheetApp:{flush(){}},MailApp:{sendEmail(){state.notifications++}},
  getProp_:()=> 'live',getPayPalAccessToken_:()=> 'TEST_ONLY',getPayPalApprovalUrl_:o=>o.links?.[0]?.href,
  getSheet_:(_n,headers)=>({appendRow(v){state.rows.push({row:Object.fromEntries(headers.map((h,i)=>[h,v[i]]))})}}),
  readRows_:()=>state.rows.slice(),updateRowFields_:(item,fields)=>Object.assign(item.row,fields),
  UrlFetchApp:{fetch(url,opts){state.paypalCalls.push([url,opts.method]);let result;
    const unit={custom_id:uuid,amount:{currency_code:'USD',value:'102.86'}};
    if(opts.method==='post' && url.endsWith('/orders')) {
      const p=JSON.parse(opts.payload);assert.equal(p.purchase_units[0].amount.value,'102.86');assert.equal(p.purchase_units[0].custom_id,uuid);
      result={id:token,status:'PAYER_ACTION_REQUIRED',links:[{href:'https://www.paypal.com/checkoutnow?token='+token}]};
    } else if(opts.method==='post' && url.endsWith('/capture')) {state.paid=true;result={status:'COMPLETED'};}
    else {if(state.paid)unit.payments={captures:[{id:capture,status:'COMPLETED',amount:{currency_code:'USD',value:'102.86'}}]};result={id:token,status:state.paid?'COMPLETED':state.approved?'APPROVED':'CREATED',purchase_units:[unit],links:[{href:'https://www.paypal.com/checkoutnow?token='+token}]};}
    return {getResponseCode:()=>200,getContentText:()=>JSON.stringify(result)};
  }}
};
vm.createContext(context);
vm.runInContext(fs.readFileSync('google-apps-script/ReservationChanges.gs','utf8'),context);
const run=(fn,p)=>{context.testInput=p;return vm.runInContext(fn+'(testInput)',context)};
const auth={code:'CUZ5469EC',identifier:'Prueba',phoneLast4:'1234',accepted:true};
assert.equal(run('mctChangeTerms_',{}).refund,60948);
assert.equal(run('mctChangeTerms_',{}).change,10286);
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
console.log('OK: importes, autorización, rechazo de fecha, solicitud duplicada, PayPal simulado, captura idempotente');
