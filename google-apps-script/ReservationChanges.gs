/* Gestión excepcional de reservas autorizadas. No modifica el itinerario original ni ejecuta devoluciones.
 * Importes en céntimos USD fijados por administración para cada reserva.
 */
const MCT_CHANGE_SHEET = 'Solicitudes_Reserva';
const MCT_CHANGE_NOTICE_DAYS = 15;
const MCT_CHANGE_DEFAULT_CODE = 'CUZ5469EC';
const MCT_CHANGE_BOOKINGS = Object.freeze({
  CUZ5469EC: {start:'2027-01-04',requestUntil:'2027-01-03',openUntil:'2028-01-04',pax:2,refund:true,staticVoucher:false},
  CUZDC9949: {start:'2026-12-20',requestUntil:'2027-12-20',openUntil:'2027-12-20',pax:3,refund:false,staticVoucher:true}
});
const MCT_CHANGE_HEADERS = ['SolicitudID','FechaRegistro','CodigoReserva','Tipo','NuevaFecha','Estado','Moneda','Importe','Motivo','PayPalOrderID','PayPalCaptureID','FechaActualizacion','NotificacionEnviada'];

function mctChangeBooking_(code) {
  code=normalizeCode_(code);
  return Object.prototype.hasOwnProperty.call(MCT_CHANGE_BOOKINGS,code) ? MCT_CHANGE_BOOKINGS[code] : null;
}

function mctChangeTerms_(code) {
  if (code==='CUZDC9949') {
    // Entradas originales: S/294.33 al tipo de cambio acordado S/3.50 por USD.
    const entry=Math.round(294.33/3.50*100), busChange=3*400, trainChange=3*2*600;
    return {paid:113990,entry:entry,busChange:busChange,trainChange:trainChange,hotelChange:0,change:entry+busChange+trainChange};
  }
  if (code!==MCT_CHANGE_DEFAULT_CODE) throw new Error('Solicitud no disponible para esta reserva.');

  const paid = 94690, train = 28000, bus = 4800;
  const entry = Math.round(150 / 3.50 * 100);
  const tour = Math.round((paid - train - bus - entry) * .20);
  const fee = Math.round(paid * .05);
  const refund = paid - Math.round(train * .30) - bus - entry - tour - fee;
  return {paid:paid, entry:entry, bus:bus, trainPenalty:Math.round(train*.30), tour:tour, fee:fee, refund:refund, change:entry+1200+4800};
}

function mctChangeStandardDeadline_(start) {
  const d=new Date(start+'T12:00:00Z');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(start)||isNaN(d.getTime())||d.toISOString().slice(0,10)!==start)return '';
  d.setUTCDate(d.getUTCDate()-MCT_CHANGE_NOTICE_DAYS);
  return d.toISOString().slice(0,10);
}

function mctChangeToday_() {
  return Utilities.formatDate(new Date(), 'America/Lima', 'yyyy-MM-dd');
}

/* Este voucher fue confirmado y publicado por administración antes de utilizar la tabla Reservas.
 * Consultar solo el registro autorizado y validar datos, moneda, saldo y total desde el servidor.
 */
function mctChangeStaticReservation_(code, cfg) {
  if (!cfg.staticVoucher) return null;
  const response=UrlFetchApp.fetch('https://mycuscotrip.com/data/reservas.json',{method:'get',muteHttpExceptions:true});
  if (response.getResponseCode()!==200) throw new Error('No se pudo verificar la reserva. Inténtalo de nuevo.');
  const records=JSON.parse(response.getContentText());
  const v=Array.isArray(records) && records.find(x => normalizeCode_(x.codigo)===code);
  if (!v || v.fechaViaje!==cfg.start || Number(v.cantidadPaxs)!==cfg.pax || Number(v.pagos && v.pagos.porcentajePagado)!==100) return null;
  const pay=v.pagos||{};
  return {row:{CodigoReserva:code,TitularApellido:v.apellido,ApellidoClave:v.apellido,TitularWhatsApp:v.telefonoContacto,Estado:'Confirmada',EstadoPago:pay.estado,Moneda:pay.moneda,MontoPagarAhora:pay.pagadoAhora,SaldoPendiente:pay.saldoPendiente}};
}

function mctChangeAuth_(p) {
  const code=normalizeCode_(p.code), cfg=mctChangeBooking_(code);
  if (!cfg) throw new Error('Solicitud no disponible para esta reserva.');
  if (mctChangeToday_()>cfg.requestUntil) throw new Error('El plazo de gestión en línea ha finalizado. Comunícate con tu agente.');
  const cache=CacheService.getScriptCache(), key='MCT_CHANGE_FAIL_'+code;
  if (Number(cache.get(key)||0)>=8) throw new Error('Demasiados intentos. Inténtalo en unos minutos o comunícate con tu agente.');
  const row = findReservation_(code) || mctChangeStaticReservation_(code,cfg);
  const supplied = clean_(p.identifier), phone = String(p.phoneLast4 || '').trim();
  const stored = row && String(row.row.TitularWhatsApp || '').replace(/\D/g,'');
  const matches = row && supplied && (supplied.indexOf('@') >= 0
    ? cleanEmail_(row.row.TitularEmail) === cleanEmail_(supplied)
    : surnameMatches_(row.row.ApellidoClave || row.row.TitularApellido, supplied));
  if (!matches || !/^\d{4}$/.test(phone) || !stored || stored.slice(-4) !== phone) {
    const tries = Number(cache.get(key) || 0);
    cache.put(key, String(tries+1), 600);
    throw new Error('Verifica el apellido de la reserva y los últimos cuatro dígitos del WhatsApp registrado.');
  }
  if (normalizeText_(row.row.EstadoPago) !== 'pagado' ||
      normalizeText_(row.row.Estado) !== 'confirmada' ||
      normalizeCurrency_(row.row.Moneda) !== 'USD' ||
      Math.round(number_(row.row.MontoPagarAhora,0)*100) !== mctChangeTerms_(code).paid ||
      Math.round(number_(row.row.SaldoPendiente,0)*100) !== 0)
    throw new Error('La reserva requiere revisión de administración.');
  return row;
}

function mctChangeDateText_(v) { return v instanceof Date ? Utilities.formatDate(v,'America/Lima','yyyy-MM-dd') : String(v||''); }

function mctChangeDate_(s, cfg) {
  cfg=cfg||MCT_CHANGE_BOOKINGS[MCT_CHANGE_DEFAULT_CODE];
  s = String(s || '').trim();
  const d = new Date(s+'T12:00:00Z');
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(d.getTime()) &&
    d.toISOString().slice(0,10) === s && s > cfg.start && s > mctChangeToday_() && s <= cfg.openUntil;
}

function mctChangeRows_() { return readRows_(MCT_CHANGE_SHEET, MCT_CHANGE_HEADERS); }
function mctChangeFind_(id) { return mctChangeRows_().find(x => x.row.SolicitudID === id && !!mctChangeBooking_(x.row.CodigoReserva)); }
function mctChangeActive_(code) {
  return mctChangeRows_().reverse().find(x => x.row.CodigoReserva === code &&
    ['PENDIENTE_REVISION','PENDIENTE_PAGO','PAGO_CONFIRMADO_PENDIENTE_REVISION','EN_REVISION_PAGO'].indexOf(x.row.Estado)>=0);
}

function mctChangeSafeNote_(v) {
  const s = String(v || '').trim().slice(0,500);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function mctChangeNotify_(item) {
  if (item.row.NotificacionEnviada) return;
  try {
    const r = item.row;
    MailApp.sendEmail('reservas@mycuscotrip.com', 'Solicitud ' + r.Tipo + ' · ' + r.CodigoReserva,
      'Código: '+r.CodigoReserva+'\nSolicitud: '+r.SolicitudID+'\nEstado: '+r.Estado+
      '\nNueva fecha: '+(mctChangeDateText_(r.NuevaFecha) || 'No aplica')+'\nImporte: USD '+Number(r.Importe).toFixed(2)+
      '\nMotivo: '+(r.Motivo || 'No indicado')+'\n\nRevisar en Solicitudes_Reserva. No se ha cambiado el voucher ni ejecutado una devolución.');
    updateRowFields_(item,{NotificacionEnviada:new Date()});
  } catch (_) { /* La hoja es el registro principal; una falla de correo no duplica la solicitud. */ }
}

function mctChangePaypal_(method,path,body,key) {
  if (getProp_('PAYPAL_MODE','sandbox') !== 'live') throw new Error('El pago en línea no está habilitado. Comunícate con tu agente.');
  const base = 'https://api-m.paypal.com';
  const options = {method:method,muteHttpExceptions:true,headers:{
    Authorization:'Bearer '+getPayPalAccessToken_(base),'Content-Type':'application/json'
  }};
  if (key) options.headers['PayPal-Request-Id']=key;
  if (body !== null) options.payload=JSON.stringify(body);
  const response=UrlFetchApp.fetch(base+path,options);
  if (response.getResponseCode()<200 || response.getResponseCode()>=300)
    throw new Error('No se pudo verificar la operación con PayPal. Reintenta o comunícate con tu agente; no realices otro pago.');
  return JSON.parse(response.getContentText());
}

function mctChangeOrderMatches_(o,row) {
  const u = o && o.purchase_units;
  return o && Array.isArray(u) && u.length === 1 && u[0].custom_id === row.SolicitudID &&
    u[0].amount && u[0].amount.currency_code === 'USD' &&
    Math.round(Number(u[0].amount.value)*100) === Math.round(Number(row.Importe)*100);
}

function mctChangeCreate_(p) {
  const lock=LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const code=normalizeCode_(p.code), cfg=mctChangeBooking_(code), type=String(p.type || '');
    if (!cfg || (type!=='postpone' && !(type==='refund' && cfg.refund))) throw new Error('Solicitud no disponible para esta reserva.');
    if (p.accepted!==true) throw new Error('Acepta las condiciones del resumen.');
    mctChangeAuth_(p);
    const terms=mctChangeTerms_(code), amount=type==='refund'?terms.refund:terms.change;
    const arrival=String(p.arrivalDate||'').trim(), open=p.openDate===true;
    if (type==='postpone' && ((open && arrival) || (!open && !mctChangeDate_(arrival,cfg))))
      throw new Error('Elige una nueva fecha válida hasta '+cfg.openUntil+', o deja la fecha abierta.');
    const date=type==='postpone'?(open?'Fecha abierta hasta '+cfg.openUntil:arrival):'';
    if (type==='refund' && !String(p.reason||'').trim()) throw new Error('Indica el motivo de anulación.');
    if (type==='postpone' && getProp_('PAYPAL_MODE','sandbox') !== 'live') throw new Error('El pago en línea no está habilitado. Comunícate con tu agente.');
    let item=mctChangeActive_(code);
    if (item) {
      if (Math.round(Number(item.row.Importe)*100)!==amount || normalizeCurrency_(item.row.Moneda)!=='USD') throw new Error('La solicitud requiere revisión administrativa.');
      if (item.row.Tipo!==type || (type==='postpone' && mctChangeDateText_(item.row.NuevaFecha)!==date))
        throw new Error('Ya existe una solicitud activa. Comunícate con tu agente para modificarla.');
      if (item.row.Estado==='PENDIENTE_REVISION' || item.row.Estado==='PAGO_CONFIRMADO_PENDIENTE_REVISION' || item.row.Estado==='EN_REVISION_PAGO') {
        mctChangeNotify_(item);
        return {ok:true,requestId:item.row.SolicitudID,status:item.row.Estado,amount:Number(item.row.Importe)};
      }
    } else {
      const id=Utilities.getUuid();
      getSheet_(MCT_CHANGE_SHEET,MCT_CHANGE_HEADERS).appendRow([id,new Date(),code,type,date,type==='refund'?'PENDIENTE_REVISION':'PENDIENTE_PAGO','USD',amount/100,mctChangeSafeNote_(p.reason),'','',new Date(),'']);
      SpreadsheetApp.flush();
      item=mctChangeFind_(id);
      if (!item) throw new Error('No se pudo registrar la solicitud. Comunícate con tu agente.');
    }
    if (type==='refund') {
      mctChangeNotify_(item);
      return {ok:true,requestId:item.row.SolicitudID,status:'PENDIENTE_REVISION',amount:amount/100};
    }
    const id=item.row.SolicitudID;
    // No se genera otra orden si existe una pendiente; el cliente puede retomar la misma.
    let orderId=clean_(item.row.PayPalOrderID), order;
    if (orderId) {
      order=mctChangePaypal_('get','/v2/checkout/orders/'+encodeURIComponent(orderId),null);
    } else {
      if (Date.now()-new Date(item.row.FechaRegistro).getTime()>5*60*60*1000)
        throw new Error('La solicitud de pago requiere revisión del agente.');
      const back='https://mycuscotrip.com/detalle-reserva.html?codigo='+encodeURIComponent(code)+'&gestion='+encodeURIComponent(id);
      order=mctChangePaypal_('post','/v2/checkout/orders',{
        intent:'CAPTURE',purchase_units:[{reference_id:id,custom_id:id,description:'Postergación de reserva '+code,amount:{currency_code:'USD',value:(amount/100).toFixed(2)}}],
        payment_source:{paypal:{experience_context:{brand_name:'My Cusco Trip',shipping_preference:'NO_SHIPPING',user_action:'PAY_NOW',return_url:back,cancel_url:back+'&gestionCancelada=1'}}}
      },id+'-P');
      orderId=clean_(order.id);
      if (!orderId) throw new Error('No se pudo obtener la orden. Comunícate con tu agente.');
      updateRowFields_(item,{PayPalOrderID:orderId,FechaActualizacion:new Date()});
      SpreadsheetApp.flush();
    }
    if (order.status==='APPROVED' || order.status==='COMPLETED')
      return {ok:true,requestId:id,orderId:orderId,status:'VERIFY_PAYMENT'};
    const approval=getPayPalApprovalUrl_(order);
    if (!approval) throw new Error('No se pudo retomar la orden de PayPal. Comunícate con tu agente.');
    return {ok:true,requestId:id,status:'PENDIENTE_PAGO',approvalUrl:approval};
  } finally { lock.releaseLock(); }
}

function mctChangeCapture_(p) {
  const lock=LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const id=String(p.requestId||'').trim(), token=String(p.orderId||'').trim();
    if (!/^[a-zA-Z0-9-]{36}$/.test(id) || !/^[a-zA-Z0-9]{10,32}$/.test(token)) throw new Error('Referencia de pago inválida.');
    const item=mctChangeFind_(id);
    if (!item || (p.code && normalizeCode_(p.code)!==item.row.CodigoReserva) || item.row.Tipo!=='postpone' || String(item.row.PayPalOrderID)!==token) throw new Error('La orden no corresponde a la solicitud.');
    const row=item.row;
    if (row.Estado==='PAGO_CONFIRMADO_PENDIENTE_REVISION') {
      mctChangeNotify_(item);
      return {ok:true,status:row.Estado,requestId:id,amount:Number(row.Importe)};
    }
    if (['PENDIENTE_PAGO','EN_REVISION_PAGO'].indexOf(row.Estado)<0) throw new Error('La solicitud requiere revisión administrativa.');
    const path='/v2/checkout/orders/'+encodeURIComponent(token);
    let order=mctChangePaypal_('get',path,null);
    if (!mctChangeOrderMatches_(order,row)) throw new Error('Importe u orden no coinciden. Revisión requerida.');
    if (order.status==='APPROVED') {
      mctChangePaypal_('post',path+'/capture',{},id+'-C');
      order=mctChangePaypal_('get',path,null);
    }
    const unit=order.purchase_units && order.purchase_units[0];
    const captures=unit && unit.payments && unit.payments.captures || [];
    const capture=captures.length===1 ? captures[0] : null;
    const completed=order.status==='COMPLETED' && capture && capture.status==='COMPLETED' &&
      capture.amount && capture.amount.currency_code==='USD' && Math.round(Number(capture.amount.value)*100)===Math.round(Number(row.Importe)*100);
    if (!completed) {
      if (capture) updateRowFields_(item,{Estado:'EN_REVISION_PAGO',PayPalCaptureID:capture.id||'',FechaActualizacion:new Date()});
      throw new Error('No se ha confirmado el pago. No vuelvas a pagar; comunícate con tu agente.');
    }
    updateRowFields_(item,{Estado:'PAGO_CONFIRMADO_PENDIENTE_REVISION',PayPalCaptureID:capture.id,FechaActualizacion:new Date()});
    SpreadsheetApp.flush();
    mctChangeNotify_(mctChangeFind_(id));
    return {ok:true,status:'PAGO_CONFIRMADO_PENDIENTE_REVISION',requestId:id,amount:Number(row.Importe)};
  } finally {lock.releaseLock();}
}

/* Comprobación sin cobros ni escrituras, para verificar la publicación. */
function mctChangeHealth_() {
  const bookings={};
  Object.keys(MCT_CHANGE_BOOKINGS).forEach(code=>{
    const c=MCT_CHANGE_BOOKINGS[code];
    bookings[code]={requestUntil:c.requestUntil,standardDeadline:mctChangeStandardDeadline_(c.start),openUntil:c.openUntil,acceptingRequests:mctChangeToday_()<=c.requestUntil,postponeAmount:mctChangeTerms_(code).change,refundAllowed:c.refund};
  });
  return Object.assign({ok:true,version:'2026-12-21.3',paypalLive:getProp_('PAYPAL_MODE','sandbox')==='live',bookings:bookings},bookings[MCT_CHANGE_DEFAULT_CODE]);
}
