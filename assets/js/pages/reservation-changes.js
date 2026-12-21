/* My Cusco Trip · gestión excepcional de reservas autorizadas, sin alterar el voucher. */
(function () {
  'use strict';
  const BOOKINGS = Object.freeze({
    CUZ5469EC: Object.freeze({code:'CUZ5469EC',start:'2027-01-04',requestUntil:'2027-01-03',openUntil:'2028-01-04',pax:2,refundAllowed:true,terms:{paid:94690,entry:4286,busChange:1200,trainChange:4800,trainPenalty:8400,busLoss:4800,excursions:11521,transaction:4735,postpone:10286,refund:60948}}),
    CUZDC9949: Object.freeze({code:'CUZDC9949',start:'2026-12-20',requestUntil:'2027-12-20',openUntil:'2027-12-20',pax:3,refundAllowed:false,terms:{paid:113990,entry:8409,busChange:1200,trainChange:3600,hotelChange:0,postpone:13209}})
  });
  const money = n => 'US$ ' + (n/100).toFixed(2);
  const normalize = v => String(v||'').trim().toUpperCase();
  const texts = {
    es:{title:'Gestiona tu reserva',change:'Solicitar cambio o postergación',refund:'Solicitar anulación y devolución',changeTitle:'Postergar mi viaje',refundTitle:'Anular mi reserva',changeIntro:'Selecciona una nueva fecha de llegada o déjala abierta. Los trenes y buses podrán reprogramarse según disponibilidad; se emitirán nuevas entradas a Machu Picchu.',refundIntro:'Revisa los cargos no reembolsables antes de enviar la solicitud. La anulación y la devolución se procesarán previa revisión de tu agente.',paid:'Total pagado',entry:'Entradas a Machu Picchu',busChange:'Cambio de boletos de bus',trainChange:'Cambio de boletos de tren',hotel:'Hotel',tours:'Excursiones y tours',free:'Sin penalidad',trainPenalty:'Tickets de trenes · 30%',busLoss:'Buses de Machu Picchu',tourPenalty:'Excursiones y tours · 20%',transaction:'Comisión por transacciones · 5%',deductions:'Total de deducciones',due:'Total a pagar por {pax} pasajeros',receive:'Devolución estimada para 2 pasajeros',date:'Nueva fecha de llegada',dateHint:'Todos los servicios quedan con fecha abierta por un año, hasta el {date}, sujetos a disponibilidad. Las entradas a Machu Picchu se emitirán nuevamente.',openDate:'Dejar con fecha abierta',openFailed:'No pudimos registrar la fecha abierta. No se ha realizado ningún cobro. Vuelve a intentarlo en unos minutos.',chooseDate:'Selecciona una fecha',dateRequired:'Selecciona una nueva fecha o marca la opción de fecha abierta.',calendarPrev:'Mes anterior',calendarNext:'Mes siguiente',calendarMonth:'Mes',calendarYear:'Año',validUntil:'Solicitud disponible hasta el',refundDeadline:'Puedes solicitar esta anulación hasta el',changeDeadline:'Puedes solicitar esta postergación hasta el',generalDeadline:'Puedes solicitar la anulación o postergación hasta el',refundWait:'Toda devolución aprobada toma entre 30 y 45 días calendario debido a las gestiones con los diversos proveedores de servicios.',generalContact:'Contacta con tu agente para consultar las condiciones específicas de tu reserva.',expired:'El plazo de gestión en línea ha finalizado. Comunícate con tu agente.',reason:'Motivo de anulación',reasonPlaceholder:'Cuéntanos brevemente el motivo',phone:'Últimos 4 dígitos del WhatsApp registrado',accept:'He leído y acepto los cargos y condiciones de esta solicitud.',close:'Cerrar',submitChange:'Confirmar postergación y pagar con PayPal',submitRefund:'Confirmar solicitud de devolución',loading:'Procesando…',successRefund:'Solicitud de devolución recibida. Tu agente revisará la anulación y el importe. Tu reserva permanece vigente hasta la confirmación.',successChange:'Pago de postergación verificado. Tu agente revisará la disponibilidad y confirmará las nuevas fechas.',noAccess:'Para enviar la solicitud, vuelve a Mi Reserva e ingresa tu código y apellido.',back:'Ir a Mi Reserva',error:'No se pudo procesar la solicitud. Puedes volver a intentarlo o contactar a tu agente.',verify:'Verificando tu pago con PayPal…',cancelled:'No se ha confirmado ningún pago. Puedes volver a abrir el formulario para retomar tu solicitud.',ref:'Referencia',help:'Contactar a mi agente',conditions:'La postergación conserva los servicios sujetos a disponibilidad. El pago cubre cargos de cambio, no implica que la nueva fecha esté confirmada.',deductionNote:'Los cargos corresponden a los servicios de ambos pasajeros. La devolución no se ejecuta automáticamente.',pending:'Tu solicitud está en revisión. No realices otro pago.',checking:'Comprobando la disponibilidad del servicio…',unavailable:'No se pudo conectar con el servicio de solicitudes. Cierra y vuelve a abrir el formulario o comunícate con tu agente.',paypalOff:'El pago en línea no está habilitado. Comunícate con tu agente para postergar tu viaje.'},
    en:{title:'Manage your booking',change:'Request a date change',refund:'Request cancellation and refund',changeTitle:'Reschedule my trip',refundTitle:'Cancel my booking',changeIntro:'Choose a new arrival date or leave it open. Trains and buses may be rescheduled subject to availability; new Machu Picchu admission tickets will be issued.',refundIntro:'Review the non-refundable charges before submitting. Your travel agent must review the request before cancellation or refund.',paid:'Total paid',entry:'Machu Picchu admission',busChange:'Bus ticket changes',trainChange:'Train ticket changes',hotel:'Hotel',tours:'Excursions and tours',free:'No charge',trainPenalty:'Train tickets · 30%',busLoss:'Machu Picchu buses',tourPenalty:'Excursions and tours · 20%',transaction:'Transaction charge · 5%',deductions:'Total deductions',due:'Total for {pax} travelers',receive:'Estimated refund for 2 travelers',date:'New arrival date',dateHint:'All services remain open for one year, until {date}, subject to availability. New Machu Picchu tickets will be issued.',openDate:'Leave date open',openFailed:'We could not register an open date. No payment was made. Please try again in a few minutes.',chooseDate:'Select a date',dateRequired:'Select a new date or choose the open-date option.',calendarPrev:'Previous month',calendarNext:'Next month',calendarMonth:'Month',calendarYear:'Year',validUntil:'Request available until',refundDeadline:'You may request this cancellation until',changeDeadline:'You may request this postponement until',generalDeadline:'You may request cancellation or postponement until',refundWait:'Approved refunds take 30 to 45 calendar days due to processing with the various service providers.',generalContact:'Contact your agent to check the specific conditions of your booking.',expired:'The online request period has ended. Contact your travel agent.',reason:'Reason for cancellation',reasonPlaceholder:'Briefly describe your reason',phone:'Last 4 digits of registered WhatsApp',accept:'I have read and accept the charges and conditions of this request.',close:'Close',submitChange:'Confirm date change and pay with PayPal',submitRefund:'Confirm refund request',loading:'Processing…',successRefund:'Refund request received. Your agent will review the cancellation and amount. The booking remains active until confirmed.',successChange:'Rescheduling payment verified. Your agent will review availability and confirm the new dates.',noAccess:'Please return to My Booking and enter your booking code and surname before submitting.',back:'Go to My Booking',error:'Unable to process the request. Try again or contact your agent.',verify:'Verifying your PayPal payment…',cancelled:'No payment has been confirmed. Reopen the form to continue your request.',ref:'Reference',help:'Contact my agent',conditions:'Services are subject to availability. This payment covers change fees; new dates are not yet confirmed.',deductionNote:'Charges apply to both travelers. Refund is not issued automatically.',pending:'Your request is under review. Do not make another payment.',checking:'Checking service availability…',unavailable:'Unable to connect to the request service. Reopen the form or contact your travel agent.',paypalOff:'Online payment is unavailable. Contact your agent to reschedule.'}
  };
  const el=(name,cls,text)=>{const e=document.createElement(name);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
  function limaToday(){const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'America/Lima',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(p=>[p.type,p.value]));return parts.year+'-'+parts.month+'-'+parts.day;}
  function minDate(cfg){const s=limaToday();let next=new Date((s>cfg.start?s:cfg.start)+'T12:00:00Z');next.setUTCDate(next.getUTCDate()+1);return next.toISOString().slice(0,10);}
  function access(code){
    try{
      const a=JSON.parse(sessionStorage.getItem('mct_reservation_access_'+code)||'null');
      return a && a.identifier && Number(a.expiresAt)>Date.now()?a:null;
    }catch(_){return null;}
  }
  function row(container,label,value,negative=false){
    const r=el('div','mct-change-line'); r.append(el('span','',label),el('strong',negative?'mct-change-negative':'',value)); container.append(r);
  }
  function helpLink(t,code){
    const a=el('a','mct-change-help',t.help);
    a.href='https://wa.me/51900608980?text='+encodeURIComponent('Hola, necesito ayuda con mi reserva '+code+'.');
    a.target='_blank';a.rel='noopener noreferrer';return a;
  }
  function showStatus(container,t,msg,ref,code){
    container.replaceChildren(el('p','',msg));
    if(ref)container.append(el('p','mct-change-reference',t.ref+': '+ref));
    container.append(helpLink(t,code));container.hidden=false;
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
  function standardDeadline(parts) {
    if(!parts)return '';
    const d=new Date(Date.UTC(parts.year,parts.month-1,parts.day,12));
    if(!Number.isFinite(d.getTime())||d.getUTCFullYear()!==parts.year||d.getUTCMonth()!==parts.month-1||d.getUTCDate()!==parts.day)return '';
    d.setUTCDate(d.getUTCDate()-15);
    return d.toISOString().slice(0,10);
  }
  function deadlineBadge(t,label,iso){
    const badge=el('p','mct-change-deadline'), icon=el('i','fa-solid fa-triangle-exclamation');
    icon.setAttribute('aria-hidden','true');badge.append(icon,el('span','',label+' '+formatDate(iso,t)));return badge;
  }
  function formatDate(value,t) {
    return new Intl.DateTimeFormat(t===texts.en?'en-US':'es-PE',{dateStyle:'long',timeZone:'UTC'}).format(new Date(value+'T12:00:00Z'));
  }
  function makeCalendar(container,t,cfg) {
    const locale=t===texts.en?'en-US':'es-PE', min=minDate(cfg), max=cfg.openUntil;
    let value='', anchor=new Date(min+'T12:00:00Z');
    const wrap=el('div','mct-change-field'), label=el('label','',t.date);label.htmlFor='mct-change-date';
    const fieldRow=el('div','mct-date-row'), trigger=el('button','mct-calendar-trigger',t.chooseDate);
    trigger.type='button';trigger.id='mct-change-date';trigger.setAttribute('aria-expanded','false');trigger.setAttribute('aria-controls','mct-change-calendar');
    const openLabel=el('label','mct-date-open'), openBox=el('input');openBox.type='checkbox';openLabel.append(openBox,el('span','',t.openDate));fieldRow.append(trigger,openLabel);
    const cal=el('section','mct-calendar');cal.id='mct-change-calendar';cal.hidden=true;cal.setAttribute('aria-label',t.date);
    const openHint=el('p','mct-change-hint mct-change-open-hint',t.dateHint.replace('{date}',formatDate(cfg.openUntil,t)));openHint.hidden=true;
    const nav=el('div','mct-calendar-nav'), prev=el('button','mct-calendar-arrow','‹'), next=el('button','mct-calendar-arrow','›');
    prev.type=next.type='button';prev.setAttribute('aria-label',t.calendarPrev);next.setAttribute('aria-label',t.calendarNext);
    const month=el('select','mct-calendar-select'), year=el('select','mct-calendar-select');month.setAttribute('aria-label',t.calendarMonth);year.setAttribute('aria-label',t.calendarYear);
    for(let m=0;m<12;m++){const o=el('option','',new Intl.DateTimeFormat(locale,{month:'long',timeZone:'UTC'}).format(new Date(Date.UTC(2027,m,1))));o.value=String(m);month.append(o);}
    for(let y=Number(min.slice(0,4));y<=Number(max.slice(0,4));y++){const o=el('option','',String(y));o.value=String(y);year.append(o);}
    nav.append(prev,month,year,next);
    const week=el('div','mct-calendar-grid mct-calendar-week');for(let i=0;i<7;i++){week.append(el('span','',new Intl.DateTimeFormat(locale,{weekday:'short',timeZone:'UTC'}).format(new Date(Date.UTC(2027,0,4+i)))));}
    const days=el('div','mct-calendar-grid');cal.append(nav,week,days);wrap.append(label,fieldRow,cal,openHint);container.append(wrap);
    const dateKey=(y,m,d)=>new Date(Date.UTC(y,m,d,12)).toISOString().slice(0,10);
    const monthKey=(y,m)=>dateKey(y,m,1).slice(0,7);
    function toggle(show){cal.hidden=!show;trigger.setAttribute('aria-expanded',String(show));}
    function render(){
      const y=anchor.getUTCFullYear(), m=anchor.getUTCMonth(), first=dateKey(y,m,1), last=new Date(Date.UTC(y,m+1,0)).getUTCDate();
      month.value=String(m);year.value=String(y);
      for(const o of month.options){const k=monthKey(y,Number(o.value));o.disabled=k<min.slice(0,7)||k>max.slice(0,7);}
      prev.disabled=first.slice(0,7)<=min.slice(0,7);next.disabled=first.slice(0,7)>=max.slice(0,7);
      days.replaceChildren();const offset=(new Date(first+'T12:00:00Z').getUTCDay()+6)%7;
      for(let i=0;i<offset;i++)days.append(el('span',''));
      for(let d=1;d<=last;d++){
        const iso=dateKey(y,m,d), b=el('button','mct-calendar-day'+(iso===value?' is-selected':''),String(d));
        b.type='button';b.disabled=iso<min||iso>max;b.setAttribute('aria-label',formatDate(iso,t));b.setAttribute('aria-pressed',String(iso===value));
        b.onclick=()=>{value=iso;trigger.textContent=formatDate(iso,t);toggle(false);trigger.focus();render();};days.append(b);
      }
    }
    const move=(n)=>{anchor=new Date(Date.UTC(anchor.getUTCFullYear(),anchor.getUTCMonth()+n,1,12));render();};
    prev.onclick=()=>move(-1);next.onclick=()=>move(1);
    month.onchange=()=>{anchor=new Date(Date.UTC(Number(year.value),Number(month.value),1,12));render();};
    year.onchange=()=>{let ym=String(year.value)+'-'+String(Number(month.value)+1).padStart(2,'0');ym=ym<min.slice(0,7)?min.slice(0,7):ym>max.slice(0,7)?max.slice(0,7):ym;anchor=new Date(ym+'-01T12:00:00Z');render();};
    trigger.onclick=()=>{if(cal.hidden)render();toggle(cal.hidden);};
    openBox.onchange=()=>{if(openBox.checked){value='';trigger.textContent=t.chooseDate;toggle(false);}trigger.disabled=openBox.checked;openHint.hidden=!openBox.checked;};
    return {get value(){return value;},get open(){return openBox.checked;},focus(){trigger.focus();toggle(true);render();}};
  }
  function openModal(type,t,ordinaryUntil,cfg){
    const code=cfg.code, TERMS=cfg.terms;
    const report=(container,msg,ref)=>showStatus(container,t,msg,ref,code);
    document.getElementById('mct-change-dialog')?.remove();
    const refund=type==='refund', dialog=el('dialog','mct-change-dialog');dialog.id='mct-change-dialog';dialog.setAttribute('aria-labelledby','mct-change-title');
    const head=el('header','mct-change-head'), title=el('h2','',refund?t.refundTitle:t.changeTitle);title.id='mct-change-title';
    const close=el('button','mct-change-close','×');close.type='button';close.setAttribute('aria-label',t.close);close.onclick=()=>dialog.close();head.append(title,close);
    const form=el('form','mct-change-form'), body=el('div','mct-change-body');form.append(body);
    body.append(deadlineBadge(t,refund?t.refundDeadline:t.changeDeadline,ordinaryUntil),el('p','mct-change-intro',refund?t.refundIntro:t.changeIntro));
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
      row(summary,t.trainChange,money(TERMS.trainChange));if(TERMS.hotelChange!==undefined)row(summary,t.hotel,TERMS.hotelChange?money(TERMS.hotelChange):t.free);row(summary,t.tours,t.free);
    }
    const total=el('div','mct-change-total');total.append(el('span','',refund?t.receive:t.due.replace('{pax}',String(cfg.pax))),el('strong','',money(refund?TERMS.refund:TERMS.postpone)));
    summary.append(total);body.append(summary);
    let date=null,reason=null;
    if(refund){reason=makeField(body,t.reason,'textarea','mct-change-reason',t.reasonPlaceholder);reason.maxLength=500;reason.rows=3;}
    else{date=makeCalendar(body,t,cfg);}
    body.append(el('p','mct-change-hint',refund?t.deductionNote:t.conditions));
    const phone=makeField(body,t.phone,'text','mct-change-phone','0000');phone.inputMode='numeric';phone.pattern='[0-9]{4}';phone.maxLength=4;phone.autocomplete='off';
    phone.addEventListener('input',()=>{phone.value=phone.value.replace(/\D/g,'').slice(0,4);});
    const consent=el('label','mct-change-consent'), check=el('input');check.type='checkbox';check.required=true;consent.append(check,el('span','',t.accept));body.append(consent);
    if(refund)body.append(el('p','mct-change-refund-wait',t.refundWait));
    const status=el('div','mct-change-status');status.hidden=true;status.setAttribute('role','status');body.append(status);
    const footer=el('footer','mct-change-foot'), submit=el('button','mct-change-submit',refund?t.submitRefund:t.submitChange);submit.type='submit';footer.append(submit);form.append(footer);
    dialog.append(head,form);document.body.append(dialog);
    dialog.addEventListener('close',()=>{dialog.remove();document.documentElement.classList.remove('mct-change-open');});
    let processing=false,supportsOpenDate=false;
    dialog.addEventListener('cancel',e=>{if(processing)e.preventDefault();});
    form.addEventListener('submit',async e=>{
      e.preventDefault();if(submit.disabled||submit.hidden)return;
      if(!refund && !date.value && !date.open){report(status,t.dateRequired);date.focus();return;}
      // No iniciar un cobro hasta que el servicio confirme que admite la fecha abierta.
      if(!refund && date.open && !supportsOpenDate){report(status,t.openFailed);return;}
      const auth=access(code);
      if(!auth){report(status,t.noAccess);const a=el('a','mct-change-help',t.back);a.href='./mi-reserva.html';status.append(a);return;}
      processing=true;submit.disabled=true;close.disabled=true;submit.textContent=t.loading;status.hidden=true;
      try{
        const r=await action('mctChangeCreate',{code,identifier:auth.identifier,phoneLast4:phone.value,type,accepted:check.checked,arrivalDate:date?.value||'',openDate:date?.open===true,reason:reason?.value||''});
        if(r.approvalUrl){
          const u=new URL(r.approvalUrl);
          if(u.protocol!=='https:'||!['paypal.com','www.paypal.com'].includes(u.hostname))throw new Error(t.error);
          location.assign(u.href);return;
        }
        let result=r;
        if(r.status==='VERIFY_PAYMENT')result=await action('mctChangeCapture',{code,requestId:r.requestId,orderId:r.orderId});
        if(!['PENDIENTE_REVISION','PAGO_CONFIRMADO_PENDIENTE_REVISION','EN_REVISION_PAGO'].includes(result.status))throw new Error(t.error);
        report(status,result.status==='PENDIENTE_REVISION'?t.successRefund:result.status==='PAGO_CONFIRMADO_PENDIENTE_REVISION'?t.successChange:t.pending,result.requestId);
        submit.hidden=true;phone.value='';check.checked=false;
      }catch(err){report(status,err?.message||t.error);}
      finally{processing=false;submit.disabled=false;close.disabled=false;submit.textContent=refund?t.submitRefund:t.submitChange;}
    });
    document.documentElement.classList.add('mct-change-open');dialog.showModal();
    submit.disabled=true;status.hidden=false;status.textContent=t.checking;
    action('mctChangeHealth',{}).then(result=>{
      if(!dialog.open)return;
      if(!['2026-12-21.1','2026-12-21.2','2026-12-21.3'].includes(result.version))throw new Error(t.unavailable);
      // Compatibilidad con la implementación anterior solo para Angie, nunca para otra reserva.
      const policy=result.bookings?.[code] || (code==='CUZ5469EC' && result.version!=='2026-12-21.3'?result:null);
      if(!policy || (result.version==='2026-12-21.3' && (policy.postponeAmount!==TERMS.postpone || policy.openUntil!==cfg.openUntil || policy.refundAllowed!==cfg.refundAllowed)))throw new Error(t.unavailable);
      if(policy.acceptingRequests===false || limaToday()>cfg.requestUntil){report(status,t.expired);return;}
      if(!refund && result.paypalLive!==true){report(status,t.paypalOff);return;}
      status.hidden=true;submit.disabled=false;
      supportsOpenDate=result.version!=='2026-12-21.1';
    }).catch(()=>{if(dialog.open)report(status,t.unavailable);});

  }
  function mount(reserva,lang,container,startParts){
    if(!container || !reserva?.codigo)return false;
    const cfg=BOOKINGS[normalize(reserva.codigo)];
    const fixedStart=cfg?cfg.start.split('-').map(Number):null;
    const ordinaryUntil=standardDeadline(startParts)||(fixedStart?standardDeadline({year:fixedStart[0],month:fixedStart[1],day:fixedStart[2]}):'');
    if(!ordinaryUntil)return false;
    const t=texts[lang==='en'?'en':'es'];
    const panel=el('section','mct-change-panel');panel.id='mct-change-panel';
    panel.append(el('h2','',t.title));
    const buttons=el('div','mct-change-buttons');
    if(cfg)[[t.change,'postpone'],...(cfg.refundAllowed?[[t.refund,'refund']]:[])].forEach(([label,type])=>{
      const b=el('button','mct-change-button'+(type==='refund'?' mct-change-refund':''),label);b.type='button';b.onclick=()=>openModal(type,t,ordinaryUntil,cfg);buttons.append(b);
    });
    let anchor=container.querySelector('#mct-change-anchor');if(!anchor){const services=container.querySelector('.row-secondary');if(!services)return false;anchor=el('div','mct-change-anchor');anchor.id='mct-change-anchor';services.after(anchor);}
    if(cfg)panel.append(buttons);
    else {panel.append(deadlineBadge(t,t.generalDeadline,ordinaryUntil),el('p','mct-change-hint',t.generalContact));const a=el('a','mct-change-help',t.help);a.href='https://wa.me/51900608980?text='+encodeURIComponent('Hola, necesito ayuda con mi reserva '+reserva.codigo+'.');a.target='_blank';a.rel='noopener noreferrer';panel.append(a);}
    anchor.replaceChildren(panel);anchor.hidden=false;return true;
  }
  async function handleReturn(){
    const p=new URLSearchParams(location.search);
    const code=normalize(p.get('codigo'));
    if(!BOOKINGS[code] || !p.get('gestion'))return;
    const t=texts.es, report=(container,msg,ref)=>showStatus(container,t,msg,ref,code), shell=document.querySelector('.voucher-shell');if(!shell)return;
    const s=el('section','mct-change-return');s.setAttribute('role','status');shell.prepend(s);
    if(p.get('gestionCancelada')==='1'){report(s,t.cancelled);return;}
    const id=p.get('gestion'),token=p.get('token');if(!token){report(s,t.error);return;}
    s.textContent=t.verify;
    try{
      const result=await action('mctChangeCapture',{code,requestId:id,orderId:token});
      if(result.status!=='PAGO_CONFIRMADO_PENDIENTE_REVISION')throw new Error(t.pending);
      report(s,t.successChange,result.requestId);
      const clean=new URL(location.href);['gestion','token','PayerID','gestionCancelada'].forEach(k=>clean.searchParams.delete(k));history.replaceState(null,'',clean.href);
    }catch(e){report(s,e.message||t.error);}
  }
  window.MCTReservationChanges={mount};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',handleReturn);else handleReturn();
})();
