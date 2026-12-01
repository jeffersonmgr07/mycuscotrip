var MCTB2BPrice = (function(){
 const version='12.0',round=x=>Math.round((Number(x)+Number.EPSILON)*100)/100,half=x=>Math.ceil(Number(x)*2-1e-8)/2,pe=v=>['PE','PERU','PERÚ'].includes(String(v||'').trim().toUpperCase()),english=v=>/^(ingl[eé]s|english)$/i.test(String(v||'').trim());
 function unit(p,domestic,rate){const amount=Number(p);if(!Number.isFinite(amount)||amount<0||!Number.isFinite(rate)||rate<=0)throw Error('Tarifa o tipo de cambio inválido.');if(domestic)return {base:round(amount),total:round(amount)};const base=half(amount/rate);return {base,total:half((base+.30)/(1-.054))};}
 function nationalities(i){return Array.from({length:Number(i.pax)},(_,n)=>String((n===0?i.lead:i.passengers?.[n-1])?.nationality||'').trim());}
 function quote(s,i,domestic,rate,strict=true){
 const pax=Number(i.pax),nats=nationalities(i);if(!Number.isInteger(pax)||pax<(s.minPax||1)||pax>(s.maxPax||50))throw Error('Cantidad de pasajeros no permitida.');
 if(s.peruOnly&&(!domestic||(strict&&nats.some(n=>!pe(n)))))throw Error('Esta tarifa requiere agencia de Perú y todos los turistas de nacionalidad peruana.');
 const lines=[];function add(id,name,p,qty,kind){if(!qty)return;const u=unit(p,domestic,rate);lines.push({id,name,kind,qty,unit:u.total,base:round(u.base*qty),total:round(u.total*qty)});}
 if(s.pricingMode==='private'||(s.pricingMode==='guide2'&&english(i.lead?.language))){add('guide-group','Guiado · tarifa por grupo',s.groupPEN,1,'service');if(s.pricingMode==='guide2')add('guide-extra','Pasajeros adicionales',s.extraPEN,Math.max(0,pax-s.groupCapacity),'service');}else add('tour','Experiencia',s.pricePEN,pax,'service');
 const ids=(i.entryTickets||[]).map(x=>String(x.id));if(new Set(ids).size!==ids.length)throw Error('Entrada duplicada.');
 ids.forEach(id=>{const t=(s.entryTickets||[]).find(x=>x.id===id);if(!t)throw Error('Entrada o adicional inválido.');if(t.peruvianPEN!=null){if(strict&&nats.some(n=>!n))throw Error('Indica la nacionalidad de todos los pasajeros para calcular las entradas.');const count=nats.filter(pe).length;add(id,t.name+' · Peruano',t.peruvianPEN,count,'extra');add(id,t.name+' · Otra nacionalidad',t.pricePEN,pax-count,'extra');}else add(id,t.name,t.pricePEN,pax,'extra');});
 return {version,currency:domestic?'PEN':'USD',lines,net:round(lines.reduce((v,l)=>v+l.base,0)),total:round(lines.reduce((v,l)=>v+l.total,0))};
 }
 function total(quotes,method){const net=round(quotes.reduce((v,q)=>v+q.net,0)),base=round(quotes.reduce((v,q)=>v+q.total,0)),gross=method==='mercadopago'&&base>0?Math.ceil((base+1)/(1-.03)*100-1e-8)/100:base;return {net,total:gross,fee:round(gross-net),currency:method==='paypal'?'USD':'PEN',method};}
 function earliest(today,days){const d=new Date(today+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10);}
 return {version,round,half,pe,english,unit,quote,total,earliest,nationalities};
})();
