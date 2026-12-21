/* My Cusco Trip · gestión excepcional CUZ5469EC, sin alterar el voucher. */
(function () {
  'use strict';
  const CODE = 'CUZ5469EC';
  const TERMS = Object.freeze({ paid:94690, entry:4286, busChange:1200, trainChange:4800, trainPenalty:8400, busLoss:4800, excursions:11521, transaction:4735, postpone:10286, refund:60948 });
  const money = n => 'US$ ' + (n/100).toFixed(2);
  const normalize = v => String(v||'').trim().toUpperCase();
  const texts = {
    es:{title:'Gestiona tu reserva',change:'Solicitar cambio o postergación',refund:'Solicitar anulación y devolución',changeTitle:'Postergar mi viaje',refundTitle:'Anular mi reserva',changeIntro:'Selecciona una nueva fecha de llegada. Los trenes y buses podrán reprogramarse según disponibilidad; se emitirán nuevas entradas a Machu Picchu.',refundIntro:'Revisa los cargos no reembolsables antes de enviar la solicitud. La anulación y la devolución se procesarán previa revisión de tu agente.',paid:'Total pagado',entry:'Entradas a Machu Picchu',busChange:'Cambio de boletos de bus',trainChange:'Cambio de boletos de tren',tours:'Excursiones y tours',free:'Sin penalidad',trainPenalty:'Trenes · 30%',busLoss:'Buses de Machu Picchu',tourPenalty:'Excursiones y tours · 20%',transaction:'Comisión por transacciones · 5%',deductions:'Total de deducciones',due:'Total a pagar por 2 pasajeros',receive:'Devolución estimada para 2 pasajeros',date:'Nueva fecha de llegada',dateHint:'La fecha debe ser posterior al 4 de enero de 2027 y está sujeta a disponibilidad. La solicitud no cambia automáticamente el itinerario.',reason:'Motivo de anulación',reasonPlaceholder:'Cuéntanos brevemente el motivo',phone:'Últimos 4 dígitos del WhatsApp registrado',accept:'He leído y acepto los cargos y condiciones de esta solicitud.',close:'Cerrar',submitChange:'Confirmar postergación y pagar con PayPal',submitRefund:'Confirmar solicitud de devolución',loading:'Procesando…',successRefund:'Solicitud de devolución recibida. Tu agente revisará la anulación y el importe. Tu reserva permanece vigente hasta la confirmación.',successChange:'Pago de postergación verificado. Tu agente revisará la disponibilidad y confirmará las nuevas fechas.',noAccess:'Para enviar la solicitud, vuelve a Mi Reserva e ingresa tu código y apellido.',back:'Ir a Mi Reserva',error:'No se pudo procesar la solicitud. Puedes volver a intentarlo o contactar a tu agente.',verify:'Verificando tu pago con PayPal…',cancelled:'No se ha confirmado ningún pago. Puedes volver a abrir el formulario para retomar tu solicitud.',ref:'Referencia',help:'Contactar a mi agente',fx:'Conversión de entradas: S/150.00 al tipo de cambio fijado de S/3.50 por US$1.',conditions:'La postergación conserva los servicios sujetos a disponibilidad. El pago cubre cargos de cambio, no implica que la nueva fecha esté confirmada.',deductionNote:'Los cargos corresponden a los servicios de ambos pasajeros. La devolución no se ejecuta automáticamente.',pending:'Tu solicitud está en revisión. No realices otro pago.',checking:'Comprobando la disponibilidad del servicio…',unavailable:'No se pudo conectar con el servicio de solicitudes. Cierra y vuelve a abrir el formulario o comunícate con tu agente.',paypalOff:'El pago en línea no está habilitado. Comunícate con tu agente para postergar tu viaje.'},
    en:{title:'Manage your booking',change:'Request a date change',refund:'Request cancellation and refund',changeTitle:'Reschedule my trip',refundTitle:'Cancel my booking',changeIntro:'Choose a new arrival date. Trains and buses may be rescheduled subject to availability; new Machu Picchu admission tickets will be issued.',refundIntro:'Review the non-refundable charges before submitting. Your travel agent must review the request before cancellation or refund.',paid:'Total paid',entry:'Machu Picchu admission',busChange:'Bus ticket changes',trainChange:'Train ticket changes',tours:'Excursions and tours',free:'No charge',trainPenalty:'Trains · 30%',busLoss:'Machu Picchu buses',tourPenalty:'Excursions and tours · 20%',transaction:'Transaction charge · 5%',deductions:'Total deductions',due:'Total for 2 travelers',receive:'Estimated refund for 2 travelers',date:'New arrival date',dateHint:'Choose a date after January 4, 2027. Availability must be confirmed by your agent.',reason:'Reason for cancellation',reasonPlaceholder:'Briefly describe your reason',phone:'Last 4 digits of registered WhatsApp',accept:'I have read and accept the charges and conditions of this request.',close:'Close',submitChange:'Confirm date change and pay with PayPal',submitRefund:'Confirm refund request',loading:'Processing…',successRefund:'Refund request received. Your agent will review the cancellation and amount. The booking remains active until confirmed.',successChange:'Rescheduling payment verified. Your agent will review availability and confirm the new dates.',noAccess:'Please return to My Booking and enter your booking code and surname before submitting.',back:'Go to My Booking',error:'Unable to process the request. Try again or contact your agent.',verify:'Verifying your PayPal payment…',cancelled:'No payment has been confirmed. Reopen the form to continue your request.',ref:'Reference',help:'Contact my agent',fx:'Admission conversion: S/150.00 at the fixed rate of S/3.50 per US$1.',conditions:'Services are subject to availability. This payment covers change fees; new dates are not yet confirmed.',deductionNote:'Charges apply to both travelers. Refund is not issued automatically.',pending:'Your request is under review. Do not make another payment.',checking:'Checking service availability…',unavailable:'Unable to connect to the request service. Reopen the form or contact your travel agent.',paypalOff:'Online payment is unavailable. Contact your agent to reschedule.'}
  };
  const el=(name,cls,text)=>{const e=document.createElement(name);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
  function minDate(){const today=new Date().toLocaleDateString('en-CA',{timeZone:'America/Lima',year:'numeric',month:'2-digit',day:'2-digit'});let s=/^\d{4}-\d{2}-\d{2}$/.test(today)?today:'2027-01-04';let next=new Date((s>'2027-01-04'?s:'2027-01-04')+'T12:00:00Z');next.setUTCDate(next.getUTCDate()+1);return next.toISOString().slice(0,10);}
  function access(){
    try{
      const a=JSON.parse(sessionStorage.getItem('mct_reservation_access_'+CODE)||'null');
      return a && a.identifier && Number(a.expiresAt)>Date.now()?a:null;
    }catch(_){return null;}
  }
  function row(container,label,value,negative=false){
    const r=el('div','mct-change-line'); r.append(el('span','',label),el('strong',negative?'mct-change-negative':'',value)); container.append(r);
  }
  function helpLink(t){
    const a=el('a','mct-change-help',t.help);
    a.href='https://wa.me/51900608980?text='+encodeURIComponent('Hola, necesito ayuda con mi reserva '+CODE+'.');
    a.target='_blank';a.rel='noopener noreferrer';return a;
  }
  function showStatus(container,t,msg,ref){
    container.replaceChildren(el('p','',msg));
    if(ref)container.append(el('p','mct-change-reference',t.ref+': '+ref));
    container.append(helpLink(t));container.hidden=false;
  }
  async function action(name,payload){
    const api=window.MyCuscoTripApiClient;
    if(!api || !api.postAction)throw new Error('Backend no disponible.');
    const result=await api.postAction(name,payload);
    if(!result || result.ok!==true || result.mock)throw new Error(result?.error||result?.message||'Backend no disponible.');
    return result;
  }
  function makeField(form,label,type,id,placeholder){
    const wrap=el('div','mct-change-field'), l=el('label','',label);l.htmlFor=id;
    const input=el(type==='textarea'?'textarea':'input','mct-change-input');
    input.id=id;input.required=true;if(type!=='textarea')input.type=type;if(placeholder)input.placeholder=placeholder;
    wrap.append(l,input);form.append(wrap);return input;
  }
  function openModal(type,t){
    document.getElementById('mct-change-dialog')?.remove();
    const refund=type==='refund', dialog=el('dialog','mct-change-dialog');dialog.id='mct-change-dialog';dialog.setAttribute('aria-labelledby','mct-change-title');
    const head=el('header','mct-change-head'), title=el('h2','',refund?t.refundTitle:t.changeTitle);title.id='mct-change-title';
    const close=el('button','mct-change-close','×');close.type='button';close.setAttribute('aria-label',t.close);close.onclick=()=>dialog.close();head.append(title,close);
    const form=el('form','mct-change-form'), body=el('div','mct-change-body');form.append(body);
    body.append(el('p','mct-change-intro',refund?t.refundIntro:t.changeIntro));
    const summary=el('div','mct-change-summary');
    if(refund){
      row(summary,t.paid,money(TERMS.paid));
      row(summary,t.trainPenalty,'− '+money(TERMS.trainPenalty),true);
      row(summary,t.busLoss,'− '+money(TERMS.busLoss),true);
      row(summary,t.entry,'− '+money(TERMS.entry),true);
      row(summary,t.tourPenalty,'− '+money(TERMS.excursions),true);
      row(summary,t.transaction,'− '+money(TERMS.transaction),true);
      row(summary,t.deductions,'− '+money(TERMS.paid-TERMS.refund),true);
    }else{
      row(summary,t.entry,money(TERMS.entry));row(summary,t.busChange,money(TERMS.busChange));
      row(summary,t.trainChange,money(TERMS.trainChange));row(summary,t.tours,t.free);
    }
    const total=el('div','mct-change-total');total.append(el('span','',refund?t.receive:t.due),el('strong','',money(refund?TERMS.refund:TERMS.postpone)));
    summary.append(total,el('p','mct-change-fx',t.fx));body.append(summary);
    let date=null,reason=null;
    if(refund){reason=makeField(body,t.reason,'textarea','mct-change-reason',t.reasonPlaceholder);reason.maxLength=500;reason.rows=3;}
    else{date=makeField(body,t.date,'date','mct-change-date');date.min=minDate();body.append(el('p','mct-change-hint',t.dateHint));}
    body.append(el('p','mct-change-hint',refund?t.deductionNote:t.conditions));
    const phone=makeField(body,t.phone,'text','mct-change-phone','0000');phone.inputMode='numeric';phone.pattern='[0-9]{4}';phone.maxLength=4;phone.autocomplete='off';
    phone.addEventListener('input',()=>{phone.value=phone.value.replace(/\D/g,'').slice(0,4);});
    const consent=el('label','mct-change-consent'), check=el('input');check.type='checkbox';check.required=true;consent.append(check,el('span','',t.accept));body.append(consent);
    const status=el('div','mct-change-status');status.hidden=true;status.setAttribute('role','status');body.append(status);
    const footer=el('footer','mct-change-foot'), submit=el('button','mct-change-submit',refund?t.submitRefund:t.submitChange);submit.type='submit';footer.append(submit);form.append(footer);
    dialog.append(head,form);document.body.append(dialog);
    dialog.addEventListener('close',()=>{dialog.remove();document.documentElement.classList.remove('mct-change-open');});
    let processing=false;
    dialog.addEventListener('cancel',e=>{if(processing)e.preventDefault();});
    form.addEventListener('submit',async e=>{
      e.preventDefault();if(submit.disabled||submit.hidden)return;
      const auth=access();
      if(!auth){showStatus(status,t,t.noAccess);const a=el('a','mct-change-help',t.back);a.href='./mi-reserva.html';status.append(a);return;}
      processing=true;submit.disabled=true;close.disabled=true;submit.textContent=t.loading;status.hidden=true;
      try{
        const r=await action('mctChangeCreate',{code:CODE,identifier:auth.identifier,phoneLast4:phone.value,type,accepted:check.checked,arrivalDate:date?.value||'',reason:reason?.value||''});
        if(r.approvalUrl){
          const u=new URL(r.approvalUrl);
          if(u.protocol!=='https:'||!['paypal.com','www.paypal.com'].includes(u.hostname))throw new Error(t.error);
          location.assign(u.href);return;
        }
        let result=r;
        if(r.status==='VERIFY_PAYMENT')result=await action('mctChangeCapture',{requestId:r.requestId,orderId:r.orderId});
        if(!['PENDIENTE_REVISION','PAGO_CONFIRMADO_PENDIENTE_REVISION','EN_REVISION_PAGO'].includes(result.status))throw new Error(t.error);
        showStatus(status,t,result.status==='PENDIENTE_REVISION'?t.successRefund:result.status==='PAGO_CONFIRMADO_PENDIENTE_REVISION'?t.successChange:t.pending,result.requestId);
        submit.hidden=true;phone.value='';check.checked=false;
      }catch(err){showStatus(status,t,err?.message||t.error);}
      finally{processing=false;submit.disabled=false;close.disabled=false;submit.textContent=refund?t.submitRefund:t.submitChange;}
    });
    document.documentElement.classList.add('mct-change-open');dialog.showModal();
    submit.disabled=true;status.hidden=false;status.textContent=t.checking;
    action('mctChangeHealth',{}).then(result=>{
      if(!dialog.open)return;
      if(result.version!=='2026-12-21.1')throw new Error(t.unavailable);
      if(!refund && result.paypalLive!==true){showStatus(status,t,t.paypalOff);return;}
      status.hidden=true;submit.disabled=false;
    }).catch(()=>{if(dialog.open)showStatus(status,t,t.unavailable);});

  }
  function mount(reserva,lang,container){
    if(!container || normalize(reserva?.codigo)!==CODE)return false;
    const t=texts[lang==='en'?'en':'es'];
    const panel=el('section','mct-change-panel');panel.id='mct-change-panel';
    panel.append(el('h2','',t.title));
    const buttons=el('div','mct-change-buttons');
    [[t.change,'postpone'],[t.refund,'refund']].forEach(([label,type])=>{
      const b=el('button','mct-change-button'+(type==='refund'?' mct-change-refund':''),label);b.type='button';b.onclick=()=>openModal(type,t);buttons.append(b);
    });
    panel.append(buttons);container.prepend(panel);return true;
  }
  async function handleReturn(){
    const p=new URLSearchParams(location.search);
    if(normalize(p.get('codigo'))!==CODE || !p.get('gestion'))return;
    const t=texts.es, shell=document.querySelector('.voucher-shell');if(!shell)return;
    const s=el('section','mct-change-return');s.setAttribute('role','status');shell.prepend(s);
    if(p.get('gestionCancelada')==='1'){showStatus(s,t,t.cancelled);return;}
    const id=p.get('gestion'),token=p.get('token');if(!token){showStatus(s,t,t.error);return;}
    s.textContent=t.verify;
    try{
      const result=await action('mctChangeCapture',{requestId:id,orderId:token});
      if(result.status!=='PAGO_CONFIRMADO_PENDIENTE_REVISION')throw new Error(t.pending);
      showStatus(s,t,t.successChange,result.requestId);
      const clean=new URL(location.href);['gestion','token','PayerID','gestionCancelada'].forEach(k=>clean.searchParams.delete(k));history.replaceState(null,'',clean.href);
    }catch(e){showStatus(s,t,e.message||t.error);}
  }
  window.MCTReservationChanges={mount};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',handleReturn);else handleReturn();
})();
