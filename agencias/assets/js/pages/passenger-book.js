
(()=>{const url='https://script.google.com/macros/s/AKfycbycmduYce7cpGoMSqR3iqubsC46DiIox7qaNJXFFW8abQpr0s1SYCnYfyA2w95_vGYQ/exec?authuser=0';
async function api(action,payload={}){const s=JSON.parse(localStorage.getItem('mct_agency_session')||'null');if(!s?.sessionToken)throw Error('Inicia sesión.');const r=await fetch(url,{method:'POST',body:JSON.stringify({action,payload,sessionToken:s.sessionToken})});const d=await r.json();if(!d.ok)throw Error(d.message||'Error de servidor');return d;}
const fields=[["firstName","Nombres"],["lastName","Apellidos"],["docType","Tipo de documento"],["docNumber","Número de documento"],["nationality","Nacionalidad"],["birthDate","Fecha de nacimiento"],["phoneCountry","Código de país"],["phone","Celular"],["email","Correo electrónico"],["language","Idioma"]];let cache=null;
async function list(refresh=false){if(!cache||refresh)cache=(await api('listPassengers')).passengers;return cache;}
async function save(p,id){const r=await api('savePassenger',{passenger:p,id,authorized:true});cache=null;return r.passenger;}
function picker(root,read,fill){if(root.querySelector('[data-book-picker]'))return;const wrap=document.createElement('div');wrap.dataset.bookPicker='1';wrap.className='ag-book-picker';const input=document.createElement('input');input.type='search';input.className='ag-book-search';input.placeholder='Buscar pasajero guardado';input.setAttribute('aria-label','Buscar pasajero guardado');const results=document.createElement('div');results.className='ag-book-results';results.setAttribute('aria-live','polite');input.addEventListener('keydown',e=>{if(e.key==='Enter')e.preventDefault();});const label=document.createElement('label');label.style.cssText='display:flex;align-items:center;gap:8px;font-size:13px';const check=document.createElement('input');check.type='checkbox';check.dataset.savePassenger='1';label.append(check,document.createTextNode('Guardar datos de este turista para futuros servicios (con su autorización)'));wrap.append(input,results);const summary=root.querySelector(':scope > summary');if(summary)summary.after(wrap);else root.prepend(wrap);root.append(label);const norm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();let seq=0;input.addEventListener('input',async()=>{const n=++seq,q=norm(input.value.trim());results.replaceChildren();if(!q)return;try{const rows=await list();if(n!==seq)return;rows.filter(p=>norm(p.firstName+' '+p.lastName+' '+p.docNumber+' '+p.nationality).includes(q)).slice(0,10).forEach(p=>{const b=document.createElement('button');b.type='button';b.className='agency-button agency-button--ghost';b.textContent=p.firstName+' '+p.lastName+' ('+(p.nationality||'Sin nacionalidad')+')';b.onclick=()=>{fill(p);input.value='';results.replaceChildren();};results.append(b);});}catch(e){results.textContent=e.message;}});root._bookRead=read;}
function validBirth(v){if(!/^\d{4}-\d{2}-\d{2}$/.test(v||''))return false;const d=new Date(v+'T00:00:00Z');return !isNaN(d)&&d.toISOString().slice(0,10)===v&&v>='1900-01-01'&&v<=new Date().toISOString().slice(0,10);}function birthPicker(el){
 if(!el||el._mctBirth)return;
 const en=localStorage.getItem('site_lang')==='en',today=new Date(),maxYear=today.getFullYear(),maxMonth=today.getMonth();
 let year=maxYear,month=maxMonth,mode='days',host=null;
 const wrap=document.createElement('div');wrap.className='ag-birth-wrap';
 const button=(label,cls)=>{const b=document.createElement('button');b.type='button';b.className=cls;b.textContent=label;return b;};
 const toggle=button('','ag-birth-toggle');toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-label',en?'Date of birth':'Fecha de nacimiento');
 const panel=document.createElement('div');panel.className='ag-birth-panel';panel.hidden=true;panel.setAttribute('role','group');panel.setAttribute('aria-label',en?'Choose date of birth':'Elegir fecha de nacimiento');
 const nav=document.createElement('div');nav.className='ag-birth-nav';
 const ms=button('','ag-birth-choice'),ys=button('','ag-birth-choice');ms.setAttribute('aria-label',en?'Choose month':'Elegir mes');ys.setAttribute('aria-label',en?'Choose year':'Elegir año');
 nav.append(ms,ys);
 const grid=document.createElement('div');grid.className='ag-birth-days';
 const choices=document.createElement('div');choices.className='ag-birth-choices';choices.hidden=true;
 panel.append(nav,grid,choices);wrap.append(toggle);el.type='hidden';el.after(wrap);
 const months=Array.from({length:12},(_,i)=>new Intl.DateTimeFormat(en?'en':'es',{month:'long'}).format(new Date(2020,i,1)));
 const format=v=>validBirth(v)?v.split('-').reverse().join('/'):(en?'Select date':'Seleccionar fecha');
 function close(){panel.hidden=true;panel.remove();host=null;mode='days';toggle.setAttribute('aria-expanded','false');}
 function sync(){toggle.textContent=format(el.value);if(validBirth(el.value)){year=Number(el.value.slice(0,4));month=Number(el.value.slice(5,7))-1;}else{year=maxYear;month=maxMonth;}}
 function position(){if(panel.hidden)return;const rect=toggle.getBoundingClientRect(),vv=window.visualViewport,x=vv?.offsetLeft||0,y=vv?.offsetTop||0,w=vv?.width||innerWidth,h=vv?.height||innerHeight;const bounds=host&&host!==document.body?host.getBoundingClientRect():{left:x,top:y,right:x+w,bottom:y+h};if(rect.bottom<Math.max(y,bounds.top)||rect.top>Math.min(y+h,bounds.bottom)){close();return;}const width=Math.min(330,w-16,Math.max(220,bounds.right-bounds.left-16)),left=Math.max(x+8,bounds.left+8),right=Math.min(x+w-8,bounds.right-8);panel.style.width=width+'px';panel.style.maxHeight=Math.max(100,h-16)+'px';const height=panel.offsetHeight;panel.style.left=Math.max(left,Math.min(rect.left,right-width))+'px';panel.style.top=Math.max(y+8,Math.min(rect.bottom+6+height>y+h-8?rect.top-height-6:rect.bottom+6,y+h-height-8))+'px';}
 function render(){
  if(year===maxYear&&month>maxMonth)month=maxMonth;
  ms.textContent=months[month];ys.textContent=String(year);ms.setAttribute('aria-expanded',String(mode==='months'));ys.setAttribute('aria-expanded',String(mode==='years'));
  grid.hidden=mode!=='days';choices.hidden=mode==='days';choices.replaceChildren();grid.replaceChildren();
  if(mode!=='days'){
   const entries=mode==='years'?Array.from({length:maxYear-1899},(_,i)=>[maxYear-i,String(maxYear-i)]):months.map((name,i)=>[i,name]);
   const isYear=mode==='years';choices.classList.toggle('ag-birth-years',isYear);
   for(const [value,label] of entries){const b=button(label,'ag-birth-option');b.disabled=!isYear&&year===maxYear&&value>maxMonth;b.setAttribute('aria-pressed',String(value===(isYear?year:month)));b.onclick=()=>{if(isYear)year=value;else month=value;mode=isYear?'months':'days';render();};choices.append(b);}
   choices.scrollTop=0;if(isYear){const selected=choices.querySelector('[aria-pressed="true"]');if(selected)choices.scrollTop=Math.max(0,selected.offsetTop-choices.offsetTop-55);}
  }else{
   for(const day of (en?['Mo','Tu','We','Th','Fr','Sa','Su']:['Lu','Ma','Mi','Ju','Vi','Sá','Do'])){const d=document.createElement('span');d.textContent=day;grid.append(d);}
   const offset=(new Date(year,month,1).getDay()+6)%7;for(let i=0;i<offset;i++)grid.append(document.createElement('span'));
   for(let day=1;day<=new Date(year,month+1,0).getDate();day++){const v=year+'-'+String(month+1).padStart(2,'0')+'-'+String(day).padStart(2,'0'),b=button(String(day),'ag-birth-day');b.disabled=!validBirth(v);b.setAttribute('aria-pressed',String(el.value===v));b.onclick=()=>{setDate(v);el.dispatchEvent(new Event('change',{bubbles:true}));close();toggle.focus({preventScroll:true});};grid.append(b);}
  }position();
 }
 function setDate(v){el.value=validBirth(v)?v:'';sync();if(!panel.hidden)render();}
 toggle.onclick=()=>{if(!panel.hidden){close();return;}document.dispatchEvent(new Event('agency:close-birth'));document.dispatchEvent(new Event('agency:close-controls'));sync();host=el.closest('dialog[open]')||document.body;host.append(panel);panel.hidden=false;mode='days';toggle.setAttribute('aria-expanded','true');render();};
 ms.onclick=()=>{mode=mode==='months'?'days':'months';render();};ys.onclick=()=>{mode=mode==='years'?'days':'years';render();};
 const reset=()=>{setTimeout(()=>{sync();close();},0);},outside=e=>{if(!wrap.contains(e.target)&&!panel.contains(e.target))close();},escape=e=>{if(e.key==='Escape'&&!panel.hidden){e.preventDefault();e.stopPropagation();close();toggle.focus({preventScroll:true});}},scroll=e=>{if(!panel.hidden&&!panel.contains(e.target))position();};
 const dialog=el.closest('dialog');dialog?.addEventListener('close',close);el.form?.addEventListener('reset',reset);document.addEventListener('agency:close-birth',close);document.addEventListener('agency:close-controls',close);document.addEventListener('pointerdown',outside);document.addEventListener('scroll',scroll,true);window.addEventListener('resize',position);window.visualViewport?.addEventListener('resize',position);wrap.addEventListener('keydown',escape);panel.addEventListener('keydown',escape);
 el._mctBirth={setDate,clear:()=>{setDate('');close();},destroy:()=>{close();dialog?.removeEventListener('close',close);el.form?.removeEventListener('reset',reset);document.removeEventListener('agency:close-birth',close);document.removeEventListener('agency:close-controls',close);document.removeEventListener('pointerdown',outside);document.removeEventListener('scroll',scroll,true);window.removeEventListener('resize',position);window.visualViewport?.removeEventListener('resize',position);wrap.remove();el.type='text';delete el._mctBirth;}};sync();
}
window.MCTPassengerBook={api,list,save,picker,fields,validBirth,birthPicker};})();
