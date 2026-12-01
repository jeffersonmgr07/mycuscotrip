var MCTB2BPrice = (function(){
 const version='12.2',round=x=>Math.round((Number(x)+Number.EPSILON)*100)/100,half=x=>Math.ceil(Number(x)*2-1e-8)/2,pe=v=>['PE','PERU','PERÚ'].includes(String(v||'').trim().toUpperCase()),english=v=>/^(ingl[eé]s|english)$/i.test(String(v||'').trim());
 function unit(p,domestic,rate,currency=domestic?'PEN':'USD'){const amount=Number(p);if(!Number.isFinite(amount)||amount<0||!Number.isFinite(rate)||rate<=0)throw Error('Tarifa o tipo de cambio inválido.');if(domestic){const v=currency==='USD'?Math.ceil(amount/rate*100-1e-8)/100:round(amount);return {base:v,total:v};}const base=half(amount/rate);return {base,total:half((base+.30)/(1-.054))};}
 function nationalities(i){return Array.from({length:Number(i.pax)},(_,n)=>String((n===0?i.lead:i.passengers?.[n-1])?.nationality||'').trim());}
 function needsFull(s,ids){return s.pricingMode==='general-ticket'||ids.some(id=>(s.entryTickets||[]).some(t=>t.id===id&&t.kind!=='service'));}
 function complete(p){return ['firstName','lastName','docType','docNumber','nationality'].every(k=>String(p?.[k]||'').trim());}
 function quote(s,i,domestic,rate,strict=true,currency=domestic?'PEN':'USD'){
 const pax=Number(i.pax),nats=nationalities(i);if(!Number.isInteger(pax)||pax<(s.minPax||1)||pax>(s.maxPax||50))throw Error('Cantidad de pasajeros no permitida.');
 if(s.peruOnly&&(!domestic||(strict&&nats.some(n=>!pe(n)))))throw Error('Esta tarifa requiere agencia de Perú y todos los turistas de nacionalidad peruana.');
 if(strict&&s.languageOnly&&!['español','espanol','spanish'].includes(String(i.lead?.language||'').trim().toLowerCase()))throw Error('Este guiado está disponible solamente en español.');
 const ids=(i.entryTickets||[]).map(x=>String(x.id));if(new Set(ids).size!==ids.length)throw Error('Entrada duplicada.');
 if(strict===true&&needsFull(s,ids)&&Array.from({length:pax},(_,n)=>n===0?i.lead:i.passengers?.[n-1]).some(p=>!complete(p)))throw Error('Completa los datos de todos los pasajeros para incluir entradas.');
 const lines=[];function add(id,name,p,qty,kind){if(!qty)return;const u=unit(p,domestic,rate,currency);lines.push({id,name,kind,qty,unit:u.total,base:round(u.base*qty),total:round(u.total*qty)});}
 if(s.pricingMode==='general-ticket'){const count=nats.filter(pe).length;add('general-pe',s.name+' · Peruano',s.peruvianPEN,count,'service');add('general-foreign',s.name+' · Extranjero',s.pricePEN,pax-count,'service');}else if(s.pricingMode==='private'||(s.pricingMode==='guide2'&&english(i.lead?.language))){add('guide-group','Guiado · tarifa por grupo',s.groupPEN,1,'service');if(s.pricingMode==='guide2'||s.pricingMode==='private')add('guide-extra','Pasajeros adicionales',s.extraPEN,Math.max(0,pax-s.groupCapacity),'service');}else add('tour','Experiencia',s.pricePEN,pax,'service');
 ids.forEach(id=>{const t=(s.entryTickets||[]).find(x=>x.id===id);if(!t)throw Error('Entrada o adicional inválido.');if(t.peruvianPEN!=null){if(strict&&nats.some(n=>!n))throw Error('Indica la nacionalidad de todos los pasajeros para calcular las entradas.');const count=nats.filter(pe).length;add(id,t.name+' · Peruano',t.peruvianPEN,count,'extra');add(id,t.name+' · Extranjero',t.pricePEN,pax-count,'extra');}else add(id,t.name,t.pricePEN,pax,'extra');});
 return {version,currency,paypalIncluded:!domestic,lines,net:round(lines.reduce((v,l)=>v+l.base,0)),total:round(lines.reduce((v,l)=>v+l.total,0))};
 }
 function total(quotes,method,currency=quotes[0]?.currency||(method==='paypal'?'USD':'PEN'),domestic=true){const net=round(quotes.reduce((v,q)=>v+q.net,0)),base=round(quotes.reduce((v,q)=>v+q.total,0)),gross=method==='mercadopago'&&base>0?Math.ceil((base+1)/(1-.03)*100-1e-8)/100:method==='paypal'&&domestic&&base>0?Math.ceil((base+.30)/.946*100-1e-8)/100:base;return {net,total:gross,fee:round(gross-net),currency,method};}
 function earliest(today,days){const d=new Date(today+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10);}
 return {version,round,half,pe,english,unit,quote,total,earliest,nationalities,needsFull,complete};
})();
