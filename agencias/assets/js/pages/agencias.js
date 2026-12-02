(() => {
  const STORAGE = {
    SESSION: 'mct_agency_session',
    CART: 'mct_reservation_cart',
    ORDERS: 'mct_reservation_orders'
  };

  const CONFIG = {
    catalogUrl: './assets/data/agencias-tours.json',
    googleScriptUrl: 'https://script.google.com/macros/s/AKfycbycmduYce7cpGoMSqR3iqubsC46DiIox7qaNJXFFW8abQpr0s1SYCnYfyA2w95_vGYQ/exec?authuser=0', // Pega aquí la URL de despliegue de Google Apps Script.
    paypalRate: 0.054,
    bankRate: 0.015,
    defaultExchangeRate: 3.38,
    paypalEnabled: true,
    mpRate: 0.029, mpFixed: 1
  };

  const state = {
    session: null,
    services: [],
    cart: readJSON(STORAGE.CART, []),
    orders: readJSON(STORAGE.ORDERS, []),
    currency: localStorage.getItem('mct_visible_currency') || '',
    exchangeRate: Number(localStorage.getItem('mct_exchange_rate') || CONFIG.defaultExchangeRate)
  };



  const COUNTRIES = [
    'Afganistán','Albania','Alemania','Andorra','Angola','Antigua y Barbuda','Arabia Saudita','Argelia','Argentina','Armenia','Australia','Austria','Azerbaiyán','Bahamas','Bangladés','Barbados','Baréin','Bélgica','Belice','Benín','Bielorrusia','Birmania / Myanmar','Bolivia','Bosnia y Herzegovina','Botsuana','Brasil','Brunéi','Bulgaria','Burkina Faso','Burundi','Bután','Cabo Verde','Camboya','Camerún','Canadá','Catar','Chad','Chile','China','Chipre','Colombia','Comoras','Corea del Norte','Corea del Sur','Costa de Marfil','Costa Rica','Croacia','Cuba','Dinamarca','Dominica','Ecuador','Egipto','El Salvador','Emiratos Árabes Unidos','Eritrea','Eslovaquia','Eslovenia','España','Estados Unidos','Estonia','Esuatini','Etiopía','Filipinas','Finlandia','Fiyi','Francia','Gabón','Gambia','Georgia','Ghana','Granada','Grecia','Guatemala','Guinea','Guinea-Bisáu','Guinea Ecuatorial','Guyana','Haití','Honduras','Hungría','India','Indonesia','Irak','Irán','Irlanda','Islandia','Islas Marshall','Islas Salomón','Israel','Italia','Jamaica','Japón','Jordania','Kazajistán','Kenia','Kirguistán','Kiribati','Kuwait','Laos','Lesoto','Letonia','Líbano','Liberia','Libia','Liechtenstein','Lituania','Luxemburgo','Macedonia del Norte','Madagascar','Malasia','Malaui','Maldivas','Malí','Malta','Marruecos','Mauricio','Mauritania','México','Micronesia','Moldavia','Mónaco','Mongolia','Montenegro','Mozambique','Namibia','Nauru','Nepal','Nicaragua','Níger','Nigeria','Noruega','Nueva Zelanda','Omán','Países Bajos','Pakistán','Palaos','Palestina','Panamá','Papúa Nueva Guinea','Paraguay','Perú','Polonia','Portugal','Reino Unido','República Centroafricana','República Checa','República del Congo','República Democrática del Congo','República Dominicana','Ruanda','Rumanía','Rusia','Samoa','San Cristóbal y Nieves','San Marino','San Vicente y las Granadinas','Santa Lucía','Santo Tomé y Príncipe','Senegal','Serbia','Seychelles','Sierra Leona','Singapur','Siria','Somalia','Sri Lanka','Sudáfrica','Sudán','Sudán del Sur','Suecia','Suiza','Surinam','Tailandia','Tanzania','Tayikistán','Timor Oriental','Togo','Tonga','Trinidad y Tobago','Túnez','Turkmenistán','Turquía','Tuvalu','Ucrania','Uganda','Uruguay','Uzbekistán','Vanuatu','Vaticano','Venezuela','Vietnam','Yemen','Yibuti','Zambia','Zimbabue'
  ];
  const COUNTRIES_EN = ['Afghanistan','Albania','Germany','Andorra','Angola','Antigua and Barbuda','Saudi Arabia','Algeria','Argentina','Armenia','Australia','Austria','Azerbaijan','Bahamas','Bangladesh','Barbados','Bahrain','Belgium','Belize','Benin','Belarus','Myanmar','Bolivia','Bosnia and Herzegovina','Botswana','Brazil','Brunei','Bulgaria','Burkina Faso','Burundi','Bhutan','Cape Verde','Cambodia','Cameroon','Canada','Qatar','Chad','Chile','China','Cyprus','Colombia','Comoros','North Korea','South Korea','Ivory Coast','Costa Rica','Croatia','Cuba','Denmark','Dominica','Ecuador','Egypt','El Salvador','United Arab Emirates','Eritrea','Slovakia','Slovenia','Spain','United States','Estonia','Eswatini','Ethiopia','Philippines','Finland','Fiji','France','Gabon','Gambia','Georgia','Ghana','Grenada','Greece','Guatemala','Guinea','Guinea-Bissau','Equatorial Guinea','Guyana','Haiti','Honduras','Hungary','India','Indonesia','Iraq','Iran','Ireland','Iceland','Marshall Islands','Solomon Islands','Israel','Italy','Jamaica','Japan','Jordan','Kazakhstan','Kenya','Kyrgyzstan','Kiribati','Kuwait','Laos','Lesotho','Latvia','Lebanon','Liberia','Libya','Liechtenstein','Lithuania','Luxembourg','North Macedonia','Madagascar','Malaysia','Malawi','Maldives','Mali','Malta','Morocco','Mauritius','Mauritania','Mexico','Micronesia','Moldova','Monaco','Mongolia','Montenegro','Mozambique','Namibia','Nauru','Nepal','Nicaragua','Niger','Nigeria','Norway','New Zealand','Oman','Netherlands','Pakistan','Palau','Palestine','Panama','Papua New Guinea','Paraguay','Peru','Poland','Portugal','United Kingdom','Central African Republic','Czech Republic','Republic of the Congo','Democratic Republic of the Congo','Dominican Republic','Rwanda','Romania','Russia','Samoa','Saint Kitts and Nevis','San Marino','Saint Vincent and the Grenadines','Saint Lucia','São Tomé and Príncipe','Senegal','Serbia','Seychelles','Sierra Leone','Singapore','Syria','Somalia','Sri Lanka','South Africa','Sudan','South Sudan','Sweden','Switzerland','Suriname','Thailand','Tanzania','Tajikistan','East Timor','Togo','Tonga','Trinidad and Tobago','Tunisia','Turkmenistan','Turkey','Tuvalu','Ukraine','Uganda','Uruguay','Uzbekistan','Vanuatu','Vatican City','Venezuela','Vietnam','Yemen','Djibouti','Zambia','Zimbabwe'];

  function countryOptions(selected = '') {
    const cleanSelected = String(selected || '').trim();
    const countryList = currentLocale() === 'en' ? COUNTRIES_EN : COUNTRIES;
    return `<option value="">${t('agency.selectCountry', 'Selecciona país')}</option>` + countryList.map((country) => `<option value="${escapeHtml(country)}" ${country === cleanSelected ? 'selected' : ''}>${escapeHtml(country)}</option>`).join('');
  }

  function hydrateCountrySelects(root = document) {
    $$('[data-country-select]', root).forEach((select) => {
      const current = select.value;
      select.innerHTML = countryOptions(current);
    });
  }

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const escapeHtml = (value = '') => String(value).replace(/[&<>'"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[c]));
  const I18N = window.MCTAgenciesI18n || null;
  const t = (key, fallback = key, vars = null) => { const value = I18N?.t ? I18N.t(key, vars) : ''; return value && value !== key ? value : fallback; };
  const currentLocale = () => I18N?.lang || 'es';
  function readJSON(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch { return fallback; } }
  const writeJSON = (key, value) => localStorage.setItem(key, JSON.stringify(value));
  const isoPlusDays = (days = 0) => { const d = new Date(); d.setDate(d.getDate() + days); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
  const todayISO = () => isoPlusDays(0);
  const tomorrowISO = () => isoPlusDays(1);

  function money(amount, currency = state.currency) {
    const n = Number(amount || 0);
    return currency === 'USD' ? `USD ${n.toFixed(2)}` : `S/ ${n.toFixed(2)}`;
  }

  function convert(amountPEN, serviceCurrency = 'PEN', serviceUSD = null) {
    if (state.currency === 'PEN') {
      if (serviceCurrency === 'USD' && serviceUSD != null) return Number(serviceUSD) * state.exchangeRate;
      return Number(amountPEN || 0);
    }
    if (serviceCurrency === 'USD' && serviceUSD != null) return Number(serviceUSD);
    return Number(amountPEN || 0) / state.exchangeRate;
  }

  function servicePrice(service) {
    return displayQuote(MCTB2BPrice.unit(service.pricePEN,isPeruvianAgency(),state.exchangeRate,paymentCurrency()).total);
  }

  function serviceAltPrice(service) {
    if (!service.priceAltPEN) return null;
    return state.currency === 'USD' ? Number(service.priceAltPEN) / state.exchangeRate : Number(service.priceAltPEN);
  }

  function ticketPrice(ticket) {
    return displayQuote(MCTB2BPrice.unit(ticket.pricePEN,isPeruvianAgency(),state.exchangeRate,paymentCurrency()).total);
  }

  function isPeruvianAgency() {
    if(state.paymentConfig && typeof state.paymentConfig.peruvian==='boolean')return state.paymentConfig.peruvian;
    const country = String(state.session?.country || state.session?.pais || '').trim().toUpperCase();
    return country === 'PE' || country === 'PERU' || country === 'PERÚ';
  }


  function paymentMethodFor(order) { return order?.paymentMethod || (isPeruvianAgency() ? 'mercadopago' : 'paypal'); }

  function paymentButtonLabel(order) {return paymentMethodFor(order)==='transfer'?'Coordinar transferencia':(currentLocale()==='en'?'Pay online':'Pagar online');}


  function getMercadoPagoDeviceId() {
    return String(window.MP_DEVICE_SESSION_ID || window.MP_DEVICE_SESSION_ID_PUBLIC || '').trim();
  }




  function updateCurrencyMenu() {
    const button = $('#currencyMenuButton');
    const select = $('#currencySelect');
    if (select) select.value = state.currency;
    if (button) button.innerHTML = `${state.currency === 'USD' ? 'USD' : 'PEN'} <i class="fa-solid fa-chevron-down" aria-hidden="true"></i>`;
    $$('[data-currency-option]').forEach((option) => {
      option.classList.toggle('is-active', option.dataset.currencyOption === state.currency);
      option.setAttribute('aria-selected', String(option.dataset.currencyOption === state.currency));
    });
  }

  function setCurrency(currency) {
    if(state.submitting)return;
    state.currency = !isPeruvianAgency()||String(currency || 'PEN').toUpperCase() === 'USD' ? 'USD' : 'PEN';
    localStorage.setItem('mct_visible_currency', state.currency);
    updateCurrencyMenu();
    state.pendingCode=null;
    configurePaymentMode();renderExperiences();
    renderCart();
  }

  function syncLanguageNotice() {
    const select = $('#leadLanguage');
    const notice = $('#languageNotice');
    if (!select || !notice) return;
    const value = String(select.value || '').trim().toLowerCase();
    notice.hidden = !value || value === 'español' || value === 'ingles' || value === 'inglés';
  }

  function greetingFor(name = '') {
    const hour = new Date().getHours();
    if (currentLocale() === 'en') {
      const greeting = hour < 12 ? 'Good morning' : (hour < 18 ? 'Good afternoon' : 'Good evening');
      const clean = String(name || '').trim().split(/\s+/)[0] || 'welcome';
      return `${greeting}, ${clean}!`;
    }
    const greeting = hour < 12 ? 'Buenos días' : (hour < 18 ? 'Buenas tardes' : 'Buenas noches');
    const clean = String(name || '').trim().split(/\s+/)[0] || 'bienvenido';
    return `${greeting}, ${clean}!`;
  }

  function requireSession() {
    const session = readJSON(STORAGE.SESSION, null);
    if (!session?.email || !session.sessionToken) {
      window.location.href = './login.html';
      return null;
    }
    state.session = session;
    state.cart = readJSON(STORAGE.CART + ':' + session.agencyId, []);
    state.orders = readJSON(STORAGE.ORDERS + ':' + session.agencyId, []);
    return session;
  }

  async function init() {
    const session = requireSession();
    if (!session) return;

    $('#agencyNameHeading').textContent = session.companyName || session.contactName || t('agency.affiliateDefault', 'Agencia afiliada');
    $('#sessionWelcome').textContent = greetingFor(session.contactName || session.representanteNombres || session.companyName || '');
    if (!state.currency) {
      const country = String(session.country || session.pais || '').trim().toUpperCase();
      state.currency = country === 'PE' || country === 'PERU' || country === 'PERÚ' ? 'PEN' : 'USD';
      localStorage.setItem('mct_visible_currency', state.currency);
    }
    if(!isPeruvianAgency()){state.currency='USD';localStorage.setItem('mct_visible_currency','USD');}
    if ($('#currencySelect')) $('#currencySelect').value = state.currency;
    updateCurrencyMenu();
    if ($('#exchangeRateInput')) $('#exchangeRateInput').value = state.exchangeRate.toFixed(2);
    $('#serviceDate').min = tomorrowISO();
    $('#serviceDate').value = tomorrowISO();

    hydrateCountrySelects();
    fetch('../assets/data/countries.json').then(r=>r.json()).then(countries=>{const select=$('#leadPhoneCountry');if(!select||!Array.isArray(countries))return;const dn=new Intl.DisplayNames([currentLocale()==='en'?'en':'es'],{type:'region'});select.innerHTML=countries.filter(x=>/^[A-Z]{2}$/.test(x.code)&&x.dialCode).map(x=>{return '<option data-flag="'+x.code.toLowerCase()+'" value="'+escapeHtml(x.dialCode)+'" '+(x.code==='PE'?'selected':'')+'>'+escapeHtml(dn.of(x.code)||x.name)+' '+escapeHtml(x.dialCode)+'</option>';}).join('');}).catch(()=>{});
    // Hotel suggestions and address selection are managed by agency-controls.js.
    configurePaymentMode();setInterval(refreshPaymentWindow,15000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshPaymentWindow();});
    bindEvents();
    await loadCatalog();
    const quote=await sendToSheet("agencyPaymentConfig",{});if(quote.ok&&quote.checkoutVersion==='12.3'&&quote.pricingVersion===MCTB2BPrice.version&&Number(quote.rate)>0){state.exchangeRate=Number(quote.rate);state.paymentConfig=quote;state.serverClockOffset=Number(quote.serverNow)-Date.now();if(!quote.peruvian){state.currency='USD';localStorage.setItem('mct_visible_currency','USD');}updateCurrencyMenu();window.dispatchEvent(new CustomEvent('agency:country',{detail:{peruvian:quote.peruvian}}));configurePaymentMode();}else{state.paymentConfig=null;if(quote.code==='SESSION_EXPIRED'){location.href='./login.html';return;}}
    renderExperiences();
    renderCart();
    renderOrders();
    I18N?.apply?.();
  }

  async function loadCatalog() {
    try {
      const response = await fetch(CONFIG.catalogUrl, { cache: 'no-store' });
      if (!response.ok) throw new Error('catalog');
      const data = await response.json();
      state.services = Array.isArray(data.services) ? data.services.map((service) => I18N?.localizeService ? I18N.localizeService(service) : service) : [];
      if (data.exchangeRate) {
        state.exchangeRate = Number(data.exchangeRate);localStorage.setItem('mct_exchange_rate',state.exchangeRate);
        if ($('#exchangeRateInput')) $('#exchangeRateInput').value = state.exchangeRate.toFixed(2);
      }
    } catch (error) {
      $('#emptyExperiences').hidden = false;
      $('#emptyExperiences').textContent = t('agency.catalogError', 'No se pudo cargar el catálogo de experiencias. Revisa la ruta agencias/assets/data/agencias-tours.json.');
    }
  }

  function bindEvents() {
    $('#searchInput')?.addEventListener('input', renderExperiences);
    $('#currencySelect')?.addEventListener('change', (event) => setCurrency(event.target.value));
    $('#currencyMenuButton')?.addEventListener('click', (event) => {
      event.stopPropagation();
      const list = $('#currencyMenuList');
      const isOpen = list && !list.hidden;
      if (list) list.hidden = isOpen;
      $('#currencyMenuButton')?.setAttribute('aria-expanded', String(!isOpen));
    });
    $$('[data-currency-option]').forEach((button) => button.addEventListener('click', () => {
      setCurrency(button.dataset.currencyOption);
      const list = $('#currencyMenuList');
      if (list) list.hidden = true;
      $('#currencyMenuButton')?.setAttribute('aria-expanded', 'false');
    }));
    $('#moreOptionsButton')?.addEventListener('click', (event) => {
      event.stopPropagation();
      const list = $('#agencyMoreMenuList');
      const isOpen = list && !list.hidden;
      if (list) list.hidden = isOpen;
      $('#moreOptionsButton')?.setAttribute('aria-expanded', String(!isOpen));
    });
    document.addEventListener('click', (event) => {
      if (!event.target.closest('#currencyMenu')) {
        const list = $('#currencyMenuList');
        if (list) list.hidden = true;
        $('#currencyMenuButton')?.setAttribute('aria-expanded', 'false');
      }
      if (!event.target.closest('#agencyMoreMenu')) {
        const list = $('#agencyMoreMenuList');
        if (list) list.hidden = true;
        $('#moreOptionsButton')?.setAttribute('aria-expanded', 'false');
      }
    });
    $('#exchangeRateInput')?.addEventListener('input', (event) => {
      state.exchangeRate = Number(event.target.value || CONFIG.defaultExchangeRate);
      localStorage.setItem('mct_exchange_rate', state.exchangeRate);
      renderExperiences(); renderCart();
    });
    $('#paxCount')?.addEventListener('input', () => { renderAdditionalPassengers(); renderEntryTickets(findService($('#selectedServiceId').value)); });
    $$('[data-pax-step]').forEach((button) => button.addEventListener('click', () => {
      const input = $('#paxCount');
      if (!input) return;
      const current = Math.max(1, Number(input.value || 1));
      const next = Math.min(Number(input.max||50), Math.max(Number(input.min||1), current + Number(button.dataset.paxStep || 0)));
      input.value = next;
      renderAdditionalPassengers();
      renderEntryTickets(findService($('#selectedServiceId').value));
    }));
    $('#leadLanguage')?.addEventListener('change', syncLanguageNotice);
    $('#logoutButton')?.addEventListener('click', logout);
    $('#reserveForm').addEventListener('submit', addToCart);
    $('#clearCartButton').addEventListener('click', clearCart);
    $('#generateOrderButton').addEventListener('click', generateOrder);
    $$('[data-close-modal]').forEach((button) => button.addEventListener('click', closeModals));
    $$('.modal-backdrop').forEach((modal) => modal.addEventListener('click', (event) => { if (event.target === modal) closeModals(); }));
  }

  function canSeeService(service) {
    if(service.peruOnly&&!isPeruvianAgency())return false;
    const allowed = Array.isArray(service.visibleForEmails) ? service.visibleForEmails.map((email) => String(email || '').trim().toLowerCase()).filter(Boolean) : [];
    if (!allowed.length) return true;
    const sessionEmail = String(state.session?.email || state.session?.correo || '').trim().toLowerCase();
    return allowed.includes(sessionEmail);
  }

  function renderExperiences() {
    const q = ($('#searchInput')?.value || '').trim().toLowerCase();
    const filtered = state.services.filter((service) => {
      if (!canSeeService(service) || service.id === "paypal-test-product-1usd") return false;
      const text = [service.name, service.shortName, service.category, service.description, service.startLabel].join(' ').toLowerCase();
      return !q || text.includes(q);
    });
    $('#emptyExperiences').hidden = filtered.length > 0;
    $('#experienceGrid').innerHTML = filtered.map(serviceCard).join('');
    $$('[data-reserve]').forEach((button) => button.addEventListener('click', () => openReserveChecked(button.dataset.reserve)));
    $$('[data-itinerary]').forEach((button) => button.addEventListener('click', () => openItinerary(button.dataset.itinerary)));
  }

  function serviceCard(service) {
    const price = servicePrice(service);
    const alt = serviceAltPrice(service);
    const unit = service.priceUnit || t('agency.perPerson', 'por persona');
    const altHtml = alt ? `<small>${money(alt)} ${escapeHtml(service.priceAltLabel || '')}</small>` : '';
    return `
      <article class="experience-card">
        <img class="experience-cover" src="${escapeHtml(service.image || '../assets/img/placeholder/experience.jpg')}" alt="${escapeHtml(service.name)}" onerror="this.src='../assets/img/placeholder/experience.jpg'" />
        <div class="experience-body">
          
          <h3>${escapeHtml(service.name)}</h3>
          <p class="compact-schedule"><i class="fa-regular fa-clock"></i> ${escapeHtml(service.startLabel || '')}</p><details class="experience-expand" ><summary>${currentLocale() === 'en' ? 'View more details' : 'Ver detalles'}</summary><p class="experience-desc">${escapeHtml(service.description || '')}</p>
          <table class="mini-table">
            <tr><td>${currentLocale() === 'en' ? 'Frequency' : 'Frecuencia'}</td><td>${escapeHtml(service.frequency || '')}</td></tr>
            <tr><td>${t('agency.duration', 'Duración')}</td><td>${escapeHtml(service.durationLabel || '')}</td></tr>
            <tr><td>${t('agency.price', 'Precio')}</td><td><span class="price">${service.pricingMode==='general-ticket'?escapeHtml(money(displayQuote(MCTB2BPrice.unit(service.peruvianPEN,isPeruvianAgency(),state.exchangeRate,paymentCurrency()).total))+' Perú / '+money(price)+' extranjero'):money(price)}<small>${escapeHtml(unit)}</small>${service.pricingMode==='private'?'<small>'+money(MCTB2BPrice.unit(service.extraPEN,isPeruvianAgency(),state.exchangeRate,paymentCurrency()).total)+' '+(currentLocale()==='en'?'per additional traveler from 7 (max. 15)':'por adicional desde el séptimo (máx. 15)')+'</small>':''}${altHtml}</span></td></tr>
            <tr><td>${t('agency.entrances', 'Entradas')}</td><td>${escapeHtml((service.includedAdmissions||[]).length?service.includedAdmissions.join(' · '):service.notIncluded || t('agency.confirm', 'Consultar según experiencia.'))}</td></tr>
          </table></details>
        </div>
        <div class="card-actions">
          <button type="button" class="agency-button agency-button--primary" data-reserve="${escapeHtml(service.id)}">${t('agency.book', 'Reservar')}</button>
          <button type="button" class="agency-button agency-button--ghost" data-itinerary="${escapeHtml(service.id)}"><span class="ag-desktop-label">${currentLocale()==='en'?'View details':'Ver detalles'}</span><span class="ag-mobile-label">${t('agency.viewItinerary', 'Ver itinerario')}</span></button>
        </div>
      </article>
    `;
  }

  function findService(id) { return state.services.find((service) => service.id === id); }

  function displayQuote(value){return value;}
  function currentPeruDay(){const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Lima',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());return ['year','month','day'].map(k=>parts.find(x=>x.type===k).value).join('-');}
  function dateMin(s){return MCTB2BPrice.earliest(currentPeruDay(),s.minLeadDays||1);}
  function reservePreviewItem(service){return {pax:Number($('#paxCount').value||1),lead:{nationality:$('#leadNationality').value,language:$('#leadLanguage').value},passengers:$$('[data-passenger-extra]').map(c=>({nationality:$('[data-pax="nationality"]',c)?.value||''})),entryTickets:selectedEntryTickets(service,Number($('#paxCount').value||1))};}
  function cartQuote(item,strict=true){const service=findService(item.serviceId);if(!service||!canSeeService(service)||item.travelDate<dateMin(service))throw Error('Revisa disponibilidad y fecha del servicio. Quita y vuelve a agregar esta reserva.');if(item.priceVersion!==MCTB2BPrice.version)throw Error('Tarifa actualizada: quita y vuelve a agregar esta reserva.');return MCTB2BPrice.quote(service,item,isPeruvianAgency(),state.exchangeRate,strict,paymentCurrency());}
  function ticketLabel(ticket){const other=money(ticketPrice(ticket));return ticket.peruvianPEN!=null?money(displayQuote(MCTB2BPrice.unit(ticket.peruvianPEN,isPeruvianAgency(),state.exchangeRate,paymentCurrency()).total))+' Perú / '+other+' extranjero':other;}
  function fullTravelersRequired(){const s=findService($('#selectedServiceId').value);return !!s&&MCTB2BPrice.needsFull(s,$$('[data-entry-ticket]:checked').map(x=>x.dataset.entryTicket));}
  function syncTravelerRequirements(){const s=findService($('#selectedServiceId').value);if(!s)return;const all=true,d=$('#passengersDetails'),cards=$$('[data-passenger-extra]');d.hidden=cards.length===0;if(d.hidden)d.open=false;if(all){$('#leadDetails').open=true;if(cards.length)d.open=true;}d.querySelector('summary small').textContent=all?(currentLocale()==='en'?'Required':'Obligatorio'):(currentLocale()==='en'?'Optional':'Opcional');const keys=['firstName','lastName','docType','docNumber','nationality','birthDate'];cards.forEach(c=>{keys.forEach(k=>{const el=$('[data-pax="'+k+'"]',c);if(el)el.required=all;});});const leadKeys=['leadFirstName','leadLastName','leadDocType','leadDocNumber','leadNationality','leadBirthDate','leadLanguage','leadPhone'];const leadValid=leadKeys.every(id=>String(document.getElementById(id)?.value||'').trim())&&($('#leadPhoneCountry').value+$('#leadPhone').value).replace(/\D/g,'').length>=7;const valid=!all||(leadValid&&cards.every(c=>keys.every(k=>String($('[data-pax="'+k+'"]',c)?.value||'').trim())));$('#reserveForm button[type="submit"]').disabled=!valid;const pickup=$('#pickupDetails');pickup.hidden=s.pricingMode==='general-ticket';}
  function openReserveChecked(id){try{openReserve(id);}catch(error){console.error('Error al abrir reserva:',error);alert('No se pudo abrir la reserva: '+error.message);}}
  function openReserve(id) {
    const service = findService(id);
    if (!service||!canSeeService(service)) return;
    if(!state.paymentConfig){alert('Las tarifas se están actualizando. Recarga la página después de actualizar el backend.');return;}
    $('#reserveTitle').textContent = `${t('agency.book', 'Reservar')} · ${service.name}`;
    closeModals();
    $('#reserveForm').reset();$('#leadBirthDate')._mctBirth?.clear();
    $('#entryTicketOptions').innerHTML='';
    $('#selectedServiceId').value = id;
    $('#leadDetails').open = true; $('#pickupDetails').open = false; $('#passengersDetails').open=false; $('#entryTicketsBox').open=false;
    const language=$('#leadLanguage');language.innerHTML='<option value="Español">'+(currentLocale()==='en'?'Spanish':'Español')+'</option>'+(service.languageOnly?'':'<option value="Inglés">'+(currentLocale()==='en'?'English':'Inglés')+'</option>');language.value='Español';language.dispatchEvent(new Event('agency:refresh'));syncLanguageNotice();
    const min=dateMin(service);$('#serviceDate').min=min;$('#serviceDate').value=min;
    $('#paxCount').value = Math.max(2,service.minPax||1);$('#paxCount').max=service.maxPax||50;$('#paxCount').min=service.minPax||1;
    renderScheduleOptions(service);
    renderEntryTickets(service);
    $$('[data-pax="birthDate"]').forEach(x=>x._mctBirth?.destroy());$('#additionalPassengers').innerHTML = ''; renderAdditionalPassengers();
    hydrateCountrySelects($('#reserveModal'));if(service.peruOnly)$$('[data-country-select]',$('#reserveModal')).forEach(s=>{s.innerHTML='<option value="Perú">'+(currentLocale()==='en'?'Peru':'Perú')+'</option>';s.value='Perú';s.dispatchEvent(new Event('agency:refresh'));});
    syncTravelerRequirements();updateReserveSubtotal();
    $('#reserveModal').classList.add('show');
    $('#reserveForm').scrollTop=0;
    $('#reserveForm').querySelectorAll('select').forEach(x=>x.dispatchEvent(new Event('agency:refresh')));
    if($('#serviceDate')._flatpickr){$('#serviceDate')._flatpickr.set('minDate',min);$('#serviceDate')._flatpickr.setDate(min,false);}
  }

  function renderScheduleOptions(service) {
    const select = $('#serviceTime');
    if (!select) return;
    const schedules = Array.isArray(service.schedules) && service.schedules.length
      ? service.schedules
      : (service.startLabel ? [service.startLabel] : [t('agency.confirm', 'Por confirmar')]);
    const field=select.closest('label');if(field)field.hidden=!!service.noStartTime;select.required=!service.noStartTime;
    select.innerHTML = schedules.map((time) => `<option value="${escapeHtml(time)}">${escapeHtml(currentLocale()==='en'&&time==='A coordinar'?'To be arranged':time)}</option>`).join('');
  }

  function renderEntryTickets(service) {
    const box=$('#entryTicketsBox'),options=$('#entryTicketOptions');const selected=new Set($$('[data-entry-ticket]:checked',options).map(x=>x.dataset.entryTicket));
    const tickets=Array.isArray(service?.entryTickets)?service.entryTickets:[];box.hidden=!tickets.length;
    const hasService=tickets.some(t=>t.kind==='service');const heading=box.querySelector('summary strong');heading.textContent=hasService?(currentLocale()==='en'?'Add tickets and services':'Incluir tickets de ingreso y servicios'):(currentLocale()==='en'?'Add entrance tickets':'Incluir tickets de ingreso');heading.dataset.agEs=hasService?'Incluir tickets de ingreso y servicios':'Incluir tickets de ingreso';heading.dataset.agEn=hasService?'Add tickets and services':'Add entrance tickets';
    options.innerHTML=tickets.map(ticket=>`<label class="entry-ticket-option"><input type="checkbox" data-entry-ticket="${escapeHtml(ticket.id)}" ${selected.has(ticket.id)?'checked':''}><span><strong>${escapeHtml(ticket.name)}</strong><small>${escapeHtml(ticketLabel(ticket))} ${currentLocale()==='en'?'per traveler':'por pasajero'}</small></span></label>`).join('');
  }

  function selectedEntryTickets(service, pax) {
    const tickets = Array.isArray(service?.entryTickets) ? service.entryTickets : [];
    if (!tickets.length) return [];
    const selectedIds = $$('[data-entry-ticket]:checked').map((input) => input.dataset.entryTicket);
    return tickets.filter((ticket) => selectedIds.includes(ticket.id)).map((ticket) => ({
      id: ticket.id,
      name: ticket.name,
      pricePEN: Number(ticket.pricePEN || 0),
      priceUSD: ticket.priceUSD != null ? Number(ticket.priceUSD) : null,
      currency: ticket.currency || 'PEN',
      note: ticket.note || '',
      pax,
      totalPEN: Number(ticket.pricePEN || 0) * pax,
      totalUSD: ticket.priceUSD != null ? Number(ticket.priceUSD) * pax : null
    }));
  }


  function attachPassengerBook(){
    const book=window.MCTPassengerBook;if(!book)return;
    const lead=$('#leadDetails'),map={firstName:'leadFirstName',lastName:'leadLastName',docType:'leadDocType',docNumber:'leadDocNumber',nationality:'leadNationality',birthDate:'leadBirthDate',email:'leadEmail',language:'leadLanguage',phoneCountry:'leadPhoneCountry',phone:'leadPhone'};
    const wire=(root,lookup)=>{const read=()=>Object.fromEntries(book.fields.map(([k])=>[k,lookup(k)?.value||'']));book.picker(root,read,p=>{book.fields.forEach(([k])=>{const el=lookup(k);if(el&&p[k]&&(!el.options||Array.from(el.options).some(o=>o.value===p[k]))){if(el._mctBirth)el._mctBirth.setDate(p[k]);else el.value=p[k];el.dispatchEvent(new Event('agency:refresh'));}});syncTravelerRequirements();});};
    book.birthPicker($('#leadBirthDate'));$$('[data-pax="birthDate"]').forEach(book.birthPicker);if(lead)wire(lead,k=>document.getElementById(map[k]));
    $$('[data-passenger-extra]').forEach(c=>wire(c,k=>$('[data-pax="'+k+'"]',c)));
  }

  function renderAdditionalPassengers() {
    const pax = Math.max(1, Number($('#paxCount').value || 1));
    const box = $('#additionalPassengers');
    const prior = Array.from(box.querySelectorAll('[data-passenger-extra]')).map(c=>Object.fromEntries(Array.from(c.querySelectorAll('[data-pax]')).map(x=>[x.dataset.pax,x.value])));
    box.querySelectorAll('[data-pax="birthDate"]').forEach(x=>x._mctBirth?.destroy());box.innerHTML = '';
    for (let i = 2; i <= pax; i++) {
      box.insertAdjacentHTML('beforeend', `
        <div class="passenger-extra" data-passenger-extra>
          <div class="passenger-extra__title">${t('agency.passenger', 'Pasajero')} ${i}</div>
          <div class="form-grid">
            <label class="field"><span>${t('agency.firstName', 'Nombres')}</span><input data-pax="firstName" /></label>
            <label class="field"><span>${t('agency.lastName', 'Apellidos')}</span><input data-pax="lastName" /></label>
            <label class="field"><span>${t('agency.docType', 'Tipo de documento')}</span><select data-pax="docType"><option>DNI</option><option>Pasaporte</option><option>Carnet de extranjería</option><option>Otro</option></select></label>
            <label class="field"><span>${t('agency.docNumber', 'Número de documento')}</span><input data-pax="docNumber" /></label><label class="field"><span>${currentLocale()==='en'?'Nationality':'Nacionalidad'}</span><select data-pax="nationality" data-country-select>${findService($('#selectedServiceId').value)?.peruOnly?'<option value="Perú">Perú</option>':countryOptions()}</select></label>
            <label class="field"><span>Fecha de nacimiento</span><input data-pax="birthDate" placeholder="dd/mm/aaaa"></label><label class="field"><span>Correo (opcional)</span><input data-pax="email" type="email"></label><label class="field"><span>Idioma</span><select data-pax="language"><option value="">Opcional</option><option>Español</option><option>Inglés</option></select></label><label class="field"><span>Código de país</span><select data-pax="phoneCountry">${$('#leadPhoneCountry').innerHTML}</select></label><label class="field"><span>Celular (opcional)</span><input data-pax="phone" type="tel"></label>
          </div>
        </div>
      `);
    }
    Array.from(box.querySelectorAll("[data-passenger-extra]")).forEach((c,i)=>c.querySelectorAll("[data-pax]").forEach(x=>{if(prior[i]?.[x.dataset.pax] != null)x.value=prior[i][x.dataset.pax]}));syncTravelerRequirements();attachPassengerBook();
  }

  async function addToCart(event) {
    event.preventDefault();
    const form = $('#reserveForm');
    syncTravelerRequirements();if(form.querySelector('button[type="submit"]').disabled)return;if (!form.reportValidity()) return;
    const service = findService($('#selectedServiceId').value);
    if (!service) return;
    if(state.submitting)return;
    const pax = Math.max(1, Number($('#paxCount').value || 1));
    const passengers = $$('[data-passenger-extra]').map((card) => ({
      firstName: $('[data-pax="firstName"]', card).value.trim(),
      lastName: $('[data-pax="lastName"]', card).value.trim(),
      docType: $('[data-pax="docType"]', card).value,
      docNumber: $('[data-pax="docNumber"]', card).value.trim(),
      nationality: $('[data-pax="nationality"]', card)?.value.trim() || '',birthDate:$('[data-pax="birthDate"]',card).value,email:$('[data-pax="email"]',card).value,language:$('[data-pax="language"]',card).value,phoneCountry:$('[data-pax="phoneCountry"]',card).value,phone:$('[data-pax="phone"]',card).value
    }));

    const leadFields=['leadFirstName','leadLastName','leadDocType','leadDocNumber','leadNationality','leadBirthDate','leadLanguage','leadPhone'];
    if(!leadFields.every(id=>document.getElementById(id).value.trim())||($('#leadPhoneCountry').value+$('#leadPhone').value).replace(/\D/g,'').length<7){$('#leadDetails').open=true;alert(currentLocale()==='en'?'Complete all lead traveler fields.':'Completa los datos obligatorios del titular: nombre, apellido, documento, nacionalidad, fecha de nacimiento, WhatsApp e idioma.');return;}
    if(!MCTPassengerBook.validBirth($('#leadBirthDate').value)||passengers.some(p=>!p.firstName||!p.lastName||!p.docType||!p.docNumber||!p.nationality||!MCTPassengerBook.validBirth(p.birthDate))){alert(currentLocale()==='en'?'Complete each entered passenger.':'Completa los datos de cada pasajero ingresado.');return;}
    const item = {
      id: `item_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      serviceId: service.id,priceVersion:MCTB2BPrice.version,
      serviceName: service.name,
      serviceShortName: service.shortName || service.name,
      travelDate: $('#serviceDate').value,
      serviceTime: $('#serviceTime')?.value || '',
      pax,
      unitPricePEN: Number(service.pricePEN || 0),
      unitPriceUSD: service.priceUSD != null ? Number(service.priceUSD) : null,
      serviceCurrency: service.currency || 'PEN',
      priceUnit: service.priceUnit || t('agency.perPerson', 'por persona'),
      lead: {
        firstName: $('#leadFirstName').value.trim(),
        lastName: $('#leadLastName').value.trim(),
        docType: $('#leadDocType').value,
        docNumber: $('#leadDocNumber').value.trim(),
        nationality: $('#leadNationality')?.value.trim() || '',birthDate:$('#leadBirthDate').value,email:$('#leadEmail').value,phoneCountry:$('#leadPhoneCountry').value,
        language: $('#leadLanguage')?.value || '',
        phone: `${$('#leadPhoneCountry')?.value || ''} ${$('#leadPhone').value.trim()}`.trim()
      },
      entryTickets: selectedEntryTickets(service, pax),
      groupMode: $('#groupMode').value,
      pickupPoint: [$('#pickupHotel').value.trim(), $('#pickupAddress').value.trim()].filter(Boolean).join(' — '),
      pickupHotel: $('#pickupHotel').value.trim(), pickupAddress: $('#pickupAddress').value.trim(),
      notes: $('#bookingNotes').value.trim(),
      passengers
    };
    try{if(item.travelDate<dateMin(service))throw Error('Selecciona una fecha disponible.');MCTB2BPrice.quote(service,item,isPeruvianAgency(),state.exchangeRate,true,paymentCurrency());}catch(err){alert(err.message);return;}
    const selected=[$('#leadDetails'),...$$('[data-passenger-extra]')].filter(c=>c?.querySelector('[data-save-passenger]:checked'));if(selected.length){const submit=form.querySelector('button[type=submit]');submit.disabled=true;try{for(const c of selected)await window.MCTPassengerBook.save(c._bookRead());}catch(e){alert('No se pudo guardar el pasajero: '+e.message);return;}finally{submit.disabled=false;}}
    state.pendingCode=null;
    state.cart.push(item);
    writeJSON(STORAGE.CART + ':' + state.session.agencyId, state.cart);
    closeModals();
    renderCart();
    $('#checkout').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function updateReserveSubtotal(){const service=findService($('#selectedServiceId').value);if(!service)return;const target=$('#reserveSubtotal');const preview=reservePreviewItem(service),ids=preview.entryTickets.map(t=>t.id);const byNationality=service.pricingMode==='general-ticket'||(service.entryTickets||[]).some(t=>t.peruvianPEN!=null&&ids.includes(t.id));if(byNationality&&MCTB2BPrice.nationalities(preview).some(n=>!n)){target.textContent='—';return;}try{const q=MCTB2BPrice.quote(service,preview,isPeruvianAgency(),state.exchangeRate,false,paymentCurrency());target.textContent=money(displayQuote(q.total));}catch(e){target.textContent='—';}}
  $('#reserveForm')?.addEventListener('change',()=>{syncTravelerRequirements();updateReserveSubtotal();});$('#reserveForm')?.addEventListener('input',()=>{syncTravelerRequirements();updateReserveSubtotal();});
  $('#reserveForm')?.addEventListener('click',()=>queueMicrotask(()=>{syncTravelerRequirements();updateReserveSubtotal();}));
  function itemServiceSubtotal(item) {
    return convert(item.unitPricePEN, item.serviceCurrency, item.unitPriceUSD) * item.pax;
  }

  function itemTicketsSubtotal(item) {
    return (item.entryTickets || []).reduce((sum, ticket) => sum + convert(ticket.pricePEN, ticket.currency || 'PEN', ticket.priceUSD) * (ticket.pax || item.pax || 1), 0);
  }

  function itemSubtotal(item) {
    return itemServiceSubtotal(item) + itemTicketsSubtotal(item);
  }

  function transferOpen(now=Date.now()+(state.serverClockOffset||0)){const d=new Date(now-5*3600000),minute=d.getUTCHours()*60+d.getUTCMinutes();return minute>=360&&minute<=1200;}
  function configurePaymentMode(){const select=$('#paymentMode');if(!select)return;const prior=select.value,pe=isPeruvianAgency(),allowed=pe&&transferOpen(),online=paymentCurrency()==='USD'?'paypal':'mercadopago',signature=String(allowed)+'|'+online+'|'+currentLocale();if(select.dataset.paymentSignature===signature)return;select.dataset.paymentSignature=signature;select.innerHTML=(allowed?'<option value="transfer">'+(currentLocale()==='en'?'Coordinated transfer':'Transferencia coordinada')+'</option>':'')+'<option value="'+online+'">'+(currentLocale()==='en'?'Online payment':'Pago online')+'</option>';select.value=allowed&&prior==='transfer'?'transfer':online;select.dispatchEvent(new Event('agency:refresh'));select.onchange=()=>{state.pendingCode=null;renderCart();};if(prior!==select.value)state.pendingCode=null;}
  function refreshPaymentWindow(){const select=$('#paymentMode');if(!select||state.submitting)return;const before=select.value;configurePaymentMode();if(before!==select.value)renderCart();}

  function paymentCurrency(){return isPeruvianAgency()?state.currency:'USD';}
  function feeGross(){return MCTB2BPrice.total(state.cart.map(i=>cartQuote(i)),$('#paymentMode').value,paymentCurrency(),isPeruvianAgency());}
  function renderCart(){
 const wrap=$('#cartItems');let invalid=false;
 wrap.innerHTML=state.cart.length?state.cart.map((item,index)=>{let q,error;try{q=cartQuote(item);}catch(e){invalid=true;error=e.message;}
 return '<article class="cart-item"><strong>'+escapeHtml(item.serviceName)+'</strong><div class="cart-row"><span>Fecha / hora</span><span>'+escapeHtml(formatDate(item.travelDate))+' · '+escapeHtml(item.serviceTime)+'</span></div><div class="cart-row"><span>Pasajeros</span><span>'+item.pax+'</span></div><div class="cart-row"><span>Titular</span><span>'+escapeHtml([item.lead?.firstName,item.lead?.lastName].join(' '))+'</span></div>'+(q?q.lines.map(l=>'<div class="cart-row"><span>'+escapeHtml(l.name)+' · '+money(displayQuote(l.unit))+' × '+l.qty+'</span><strong>'+money(displayQuote(l.total))+'</strong></div>').join('')+'<div class="cart-row"><span>Subtotal</span><strong>'+money(displayQuote(q.total))+'</strong></div>':'<p class="ag-missing">'+escapeHtml(error)+'</p>')+'<button type="button" class="agency-button agency-button--ghost agency-button--small" data-remove="'+index+'">'+t('agency.remove','Quitar')+'</button></article>';}).join(''):'<p class="cart-empty">'+t('agency.emptyCart','Todavía no agregaste servicios.')+'</p>';
 $$('[data-remove]').forEach(b=>b.onclick=()=>removeItem(Number(b.dataset.remove)));
 let totals={net:0,fee:0,total:0,method:$('#paymentMode').value};if(!invalid)try{totals=feeGross()}catch(e){invalid=true;}
 const foreign=!isPeruvianAgency(),online=!foreign&&['mercadopago','paypal'].includes(totals.method);
 $('#subtotalAmount').textContent=money(displayQuote(foreign?totals.total:totals.net));$('#feeAmount').textContent=money(displayQuote(totals.fee));$('#paymentFeeRow').hidden=!online||totals.fee<=0;$('#grandTotal').textContent=money(displayQuote(totals.total));
 $('#generateOrderButton').disabled=!state.paymentConfig||state.submitting||invalid||!state.cart.length;
 $('#paymentCurrencyNote').textContent=state.paymentConfig&&paymentCurrency()==='USD'?'Tipo de cambio '+state.exchangeRate.toFixed(3)+' · '+(state.paymentConfig.date||''):'';$('#paymentCurrencyNote').hidden=!$('#paymentCurrencyNote').textContent;
 if($('#toolbarTotal'))$('#toolbarTotal').textContent=money(displayQuote(totals.total));
  }
  function removeItem(index) {
    if(state.submitting||!Number.isInteger(index)||index<0||index>=state.cart.length)return;
    state.pendingCode=null;
    state.cart.splice(index, 1);
    writeJSON(STORAGE.CART + ':' + state.session.agencyId, state.cart);
    renderCart();
  }

  function clearCart() {
    if(state.submitting)return;
    state.pendingCode=null;
    state.cart = [];
    writeJSON(STORAGE.CART + ':' + state.session.agencyId, state.cart);
    $('#orderBox').classList.remove('show');
    $('#orderBox').innerHTML = '';
    renderCart();
  }

  async function generateOrder() {
    if (!state.cart.length) { alert(t('agency.addOneService', 'Agrega al menos un servicio a tu orden.')); return; }
    if(!state.paymentConfig){alert('No se pudo cargar la configuración de pago. Actualiza el backend y recarga la página.');return;}
    const previousMethod=$('#paymentMode').value;refreshPaymentWindow();if(previousMethod!==$('#paymentMode').value){alert('El horario de transferencia terminó. Revisa el importe del pago online antes de generar la orden.');return;}
    let calculated;try{calculated=feeGross()}catch(e){alert(e.message);return;}
    const { total, fee, net, currency, method } = calculated;
    const order = {
      code: state.pendingCode || (state.pendingCode = makeCode()),
      createdAt: new Date().toISOString(),
      status: 'Pendiente',
      currency, displayCurrency:state.currency, paymentMethod:method,
      exchangeRate: state.exchangeRate,
      subtotal: net,
      fee: Number(fee.toFixed(2)),
      total: Number(total.toFixed(2)),

      paymentDueAt: new Date(Math.ceil((Date.now()+(state.serverClockOffset||0)+3*3600000)/300000)*300000).toISOString(),
      account: {agencyId:state.session.agencyId,email:state.session.email,companyName:state.session.companyName},
      items: state.cart
    };
    const button = $('#generateOrderButton'); if(button.disabled||state.submitting)return;state.submitting=true;button.disabled=true;
    let result; try { result = await sendToSheet('createOrder', order); } catch(e){ result={ok:false}; } finally{state.submitting=false;button.disabled=false;}
    if(!result?.ok){if(result?.code==='SESSION_EXPIRED'){location.href='./login.html';return;}alert(result?.message || 'No se pudo guardar la orden. Tus servicios siguen en la orden actual.');return;}
    if(result.order)Object.assign(order,result.order);
    state.pendingCode = null;
    state.orders.unshift({code:order.code,status:order.status});
    showOrderModal(order, result);
    $('#orderBox').classList.add('show');
    $('#orderBox').innerHTML = `
      <h3>${currentLocale()==='en'?'Last order generated':'Última orden generada'}</h3>
      <div class="order-code">${escapeHtml(order.code)}</div>
      <p class="ag-last-order-total">${money(order.total,order.currency)}</p>
      <button type="button" class="agency-button agency-button--primary" id="viewLastOrderButton">${currentLocale()==='en'?'View / print':'Ver / imprimir'}</button>
    `;
    $('#viewLastOrderButton')?.addEventListener('click', () => showOrderModal(order));
    state.cart = [];
    writeJSON(STORAGE.CART + ':' + state.session.agencyId, state.cart);
    renderCart();
    renderOrders();
  }

  function orderItemsRows(order) {
    const cur=order.currency,rate=order.exchangeRate;
    const conv=(p,c,u)=>cur==='PEN'?(c==='USD'&&u!=null?Number(u)*rate:Number(p||0)):(c==='USD'&&u!=null?Number(u):Number(p||0)/rate);
    const line=(name,unit,pax)=>`<div class="ag-order-line"><span>${escapeHtml(name)}<small>${money(unit,cur)} × ${pax}</small></span><strong>${money(unit*pax,cur)}</strong></div>`;
    return order.items.map(item=>`<article class="ag-order-service"><h3>${escapeHtml(item.serviceName)}</h3><p>${formatDate(item.travelDate)} · ${escapeHtml(item.serviceTime)} · ${item.pax} pax</p>${item.pricing?.lines?item.pricing.lines.map(l=>line(l.name,l.unit,l.qty)).join(''):line('Experiencia',conv(item.unitPricePEN,item.serviceCurrency,item.unitPriceUSD),item.pax)+(item.entryTickets||[]).map(x=>line(x.name,conv(x.pricePEN,x.currency,x.priceUSD),item.pax)).join('')}<details><summary>Datos de pasajeros y recojo</summary><p>${escapeHtml([item.lead?.firstName,item.lead?.lastName].filter(Boolean).join(' ')||'Datos pendientes')}</p><p><strong>Recojo:</strong> ${escapeHtml(item.pickupPoint||'Por coordinar')}</p><p><strong>Horario de recojo:</strong> ${escapeHtml(item.pickupDisplay||item.pickupWindow||'Por confirmar')}</p>${(item.passengers||[]).map(p=>'<p>'+escapeHtml([p.firstName,p.lastName].join(' '))+'</p>').join('')}</details></article>`).join('');
  }

  function orderHTML(order, result = null) {
    return `
      <div id="orderPrintArea" class="order-print-area">
        <div class="print-order-head">
          <div class="print-order-logo-row print-only">
            <img src="../assets/img/logos/Logo1.png" alt="My Cusco Trip" class="print-order-logo" onerror="this.style.display='none'">
          </div>
          <div class="print-order-title-row">
            <div>
              <p class="eyebrow">${t('agency.bookingOrder', 'Orden de reserva')}</p>
              <h2>${escapeHtml(order.code)}</h2>
              <p>${t('agency.agency', 'Agencia')}: <strong>${escapeHtml(order.account?.companyName || 'Agencia afiliada')}</strong></p>
            </div>
            <div class="print-order-status is-pendiente">
              <span>${escapeHtml(order.status)}</span>
              <small>${t('agency.due', 'Vence')}: ${formatDateTime(order.paymentDueAt)}</small>
            </div>
          </div>
        </div>

        <div class="ag-order-services">${orderItemsRows(order)}</div>
        <div class="order-totals">
          <div><span>${t('agency.subtotalLabel', 'Servicios + tickets de ingreso')}</span><strong>${money(order.items?.some(i=>i.pricing?.paypalIncluded===true||i.pricing?.version==='12.0')&&order.paymentMethod==='paypal'?order.total:order.subtotal,order.currency)}</strong></div>
          ${order.fee>0&&!(order.paymentMethod==='paypal'&&order.items?.some(i=>i.pricing?.paypalIncluded===true||i.pricing?.version==='12.0'))?`<div><span>Cargo de pago online</span><strong>${money(order.fee,order.currency)}</strong></div>`:''}
          <div class="grand"><span>${t('agency.totalLabel', 'Total a pagar')}</span><strong>${money(order.total,order.currency)}</strong></div>
        </div>
      </div>
      ${paymentMethodFor(order)==='transfer'?`<p class="ag-transfer-note">${result?.emailSent===true?'Te enviamos un correo con las cuentas bancarias y las instrucciones de pago. Revisa tu bandeja de entrada o spam y responde con el comprobante.':result?.emailSent===false?'La orden está guardada. No se pudo confirmar el envío de las instrucciones; contacta a agencias@mycuscotrip.com.':'Consulta el correo de tu orden para las instrucciones de transferencia. Si no lo recibiste, contacta a agencias@mycuscotrip.com.'}</p>`:''}
      <div class="dialog-actions order-modal-actions">
        <button type="button" class="agency-button agency-button--ghost" data-close-modal>${t('agency.close', 'Cerrar')}</button>
${paymentMethodFor(order)!=='transfer'&&new Date(order.paymentDueAt).getTime()>Date.now()? `<button type="button" class="agency-button paypal-button" id="payWithPayPalButton" data-order-code="${escapeHtml(order.code)}">${paymentButtonLabel(order)}</button>`:''}
        <button type="button" class="agency-button agency-button--primary" id="printOrderButton">${t('agency.printOrder', 'Imprimir orden')}</button>
      </div>
    `;
  }

  function showOrderModal(order, result = null) {
    $('#orderModalBody').innerHTML = orderHTML(order, result);
    $('#orderModal').classList.add('show');$('#orderModalBody').scrollTop=0;
    $('#printOrderButton')?.addEventListener('click', printOrder);
    $('#payWithPayPalButton')?.addEventListener('click', () => startPayPalPayment(order));
    $('#bankInstructions')?.addEventListener('click', async()=>{const r=await sendToSheet('paymentInstructions',{code:order.code});alert(r.ok?(r.instructions||'Contacta a reservas@mycuscotrip.com para coordinar el pago.')+'\\n'+(r.email||''):r.message);});
    $('#orderModalBody [data-close-modal]')?.addEventListener('click', closeModals);
  }



  async function startPayPalPayment(order) {
    const method = paymentMethodFor(order);
    if(method==='transfer'){const r=await sendToSheet('paymentInstructions',{code:order.code});alert(r.ok?(r.instructions||'Coordina el pago con reservas@mycuscotrip.com.')+'\n'+(r.email||''):r.message);return;}
    const button = $('#payWithPayPalButton');
    const loadingText = method === 'paypal' ? t('agency.connectPayPal', 'Conectando con PayPal...') : (currentLocale()==='en'?'Connecting…':'Conectando…');
    if (button) { button.disabled = true; button.textContent = loadingText; }
    try {
      const action = method === 'paypal' ? 'createPayPalOrder' : 'createMercadoPagoPreference';
      const result = await sendToSheet(action, {
        code: order.code,
        currency: order.currency,
        total: order.total,
        account: order.account,
        deviceId: method === 'mercadopago' ? getMercadoPagoDeviceId() : ''
      });
      const redirectUrl = method === 'paypal' ? result.approvalUrl : result.initPoint;
      if (!result.ok || !redirectUrl) {
        alert(result.message || (method === 'paypal' ? 'No se pudo crear el pago en PayPal.' : 'No se pudo crear el pago en Mercado Pago.'));
        return;
      }
      window.location.href = redirectUrl;
    } catch (error) {
      console.error(error);
      alert(method === 'paypal' ? 'No se pudo conectar con PayPal.' : 'No se pudo conectar con Mercado Pago.');
    } finally {
      if (button) { button.disabled = false; button.textContent = paymentButtonLabel(order); }
    }
  }

  function printOrder() {
    document.body.classList.add('printing-order');
    window.print();
    setTimeout(() => document.body.classList.remove('printing-order'), 600);
  }

  function formatDateTime(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    return d.toLocaleString(currentLocale() === 'en' ? 'en-US' : 'es-PE', { dateStyle: 'short', timeStyle: 'short' });
  }

  async function sendToSheet(action, payload) {
    if (!CONFIG.googleScriptUrl || CONFIG.googleScriptUrl.includes('PEGA_AQUI')) return { ok:false, message:'Falta configurar Google Apps Script.' };
    try {
      const response = await fetch(CONFIG.googleScriptUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action, payload, sessionToken:state.session?.sessionToken })
      });
      const text = await response.text();
      try { return JSON.parse(text); } catch { return { ok:false, message:'Respuesta no válida del servidor' }; }
    } catch (error) {
      console.warn('No se pudo enviar a Google Sheets', error);
      return { ok:false, message:error.message };
    }
  }

  function renderOrders() {
    // El listado de órdenes se muestra únicamente en ordenes.html.
    // En el index se mantiene oculto para no duplicar información debajo de las experiencias.
    const list = $('#ordersList');
    if (!list) return;
    list.hidden = true;
    list.innerHTML = '';
  }

  let itineraryRequest=0;
  function tourDetailsHTML(service){
 const en=currentLocale()==='en',label=(es,enText)=>en?enText:es;
 const row=(name,value)=>'<div class="ag-tour-detail-row"><span>'+name+'</span><strong>'+value+'</strong></div>',amount=p=>money(MCTB2BPrice.unit(p,isPeruvianAgency(),state.exchangeRate,paymentCurrency()).total),ul=list=>'<ul class="include-list">'+list.map(x=>'<li>'+escapeHtml(x)+'</li>').join('')+'</ul>';
 let rate=service.pricingMode==='general-ticket'?amount(service.peruvianPEN)+' '+label('Peruano','Peruvian')+' / '+amount(service.pricePEN)+' '+label('Extranjero','Foreign traveler'):money(servicePrice(service))+' '+escapeHtml(service.priceUnit||label('por persona','per traveler'));
 if(service.pricingMode==='private')rate=amount(service.groupPEN)+' '+label('por grupo de 1 a 6','per group of 1–6')+'<br>'+label('Desde el séptimo: ','From traveler seven: ')+amount(service.extraPEN)+' '+label('por pasajero adicional (máximo 15)','per additional traveler (maximum 15)');
 const schedule=service.rateSchedule?.length?ul(service.rateSchedule):escapeHtml(service.startLabel||service.schedules?.join(' · ')||'');
 return '<p class="experience-desc">'+escapeHtml(service.description||'')+'</p><div class="ag-tour-details">'+row(label('Frecuencia','Frequency'),escapeHtml(service.frequency||label('Por confirmar','To be confirmed')))+row(label('Horarios','Start times'),schedule)+row(label('Duración','Duration'),escapeHtml(service.durationLabel||''))+row(label('Tarifa','Rate'),rate)+'</div>'+(service.includedAdmissions?.length?'<h3>'+label(service.pricingMode==='general-ticket'?'Atractivos incluidos':'Ingresos y servicios incluidos',service.pricingMode==='general-ticket'?'Included attractions':'Included admissions and services')+'</h3>'+ul(service.includedAdmissions):'')+'<h3>'+label(service.pricingMode==='general-ticket'?'Observaciones':'Observaciones y entradas',service.pricingMode==='general-ticket'?'Notes':'Notes and tickets')+'</h3><p>'+escapeHtml(service.notIncluded||label('Consultar según experiencia.','Check experience details.'))+'</p>'+(service.entryTickets||[]).map(x=>row(escapeHtml(x.name),escapeHtml(ticketLabel(x))+' '+label('por pasajero','per traveler'))).join('');
 }

  async function openItinerary(id) {
    const service = findService(id);
    if (!service) return;
    const request=++itineraryRequest,lang=currentLocale()==='en',label=(es,en)=>lang?en:es;
    closeModals();
    $('#itineraryTitle').textContent=service.name;
    $('#itineraryBody').innerHTML=`
      <div class="ag-tour-tabs" role="tablist" aria-label="${label('Información de la experiencia','Experience information')}">
        <button type="button" id="agTabItinerary" role="tab" aria-selected="true" aria-controls="agPaneItinerary">${label('Itinerario','Itinerary')}</button>
        <button type="button" id="agTabDetails" role="tab" aria-selected="false" aria-controls="agPaneDetails" tabindex="-1">${label('Detalles y tarifas','Details and rates')}</button>
      </div>
      <section id="agPaneItinerary" role="tabpanel" aria-labelledby="agTabItinerary"><p class="dialog-help">${label('Cargando itinerario…','Loading itinerary…')}</p></section>
      <section id="agPaneDetails" role="tabpanel" aria-labelledby="agTabDetails" hidden>${tourDetailsHTML(service)}</section>
      <div class="dialog-actions ag-tour-reserve"><button type="button" class="agency-button agency-button--primary" data-reserve-from-itinerary="${escapeHtml(service.id)}">${t('agency.reserveThisExperience','Reservar esta experiencia')}</button></div>`;
    const tabs=Array.from($('#itineraryBody').querySelectorAll('[role=tab]'));
    function selectTab(tab,focus=false){tabs.forEach(x=>{const on=x===tab;x.setAttribute('aria-selected',String(on));x.tabIndex=on?0:-1;document.getElementById(x.getAttribute('aria-controls')).hidden=!on;});if(focus)tab.focus();}
    tabs.forEach((tab,i)=>{tab.onclick=()=>selectTab(tab);tab.onkeydown=e=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();selectTab(tabs[e.key==='Home'?0:e.key==='End'?1:1-i],true);}}});
    $('[data-reserve-from-itinerary]')?.addEventListener('click',()=>openReserveChecked(service.id));
    $('#itineraryModal').classList.add('show');
    $('#itineraryModal .modal').scrollTop=0;
    tabs[0].focus({preventScroll:true});
    const rawItem=service.agencyItinerary?null:await findItineraryItem(service);
    if(request!==itineraryRequest||!$('#itineraryModal').classList.contains('show'))return;
    const item=rawItem&&I18N?.localizeService?I18N.localizeService(rawItem):rawItem;
    const includes=(item?.includes&&lang&&!rawItem?.includes_en)?(service.includes||item.includes):(item?.includes||service.includes||[]);
    const itinerary=item?.itinerary||item?.timeline||service.itinerary||[];const agencySchedule=service.rateSchedule||[];
    const description=(item?.description&&lang&&!rawItem?.description_en)?(service.description||item.description):(item?.description||item?.shortDescription||service.description||'');
    const excludes=item?.excludes||item?.notIncluded||service.notIncluded||'';
    const excludeList=Array.isArray(excludes)?excludes:excludes?[excludes]:[];
    $('#agPaneItinerary').innerHTML=`<p class="experience-desc">${escapeHtml(description)}</p>${agencySchedule.length?'<h3>'+label('Horarios previstos','Planned schedule')+'</h3><ul class="include-list">'+agencySchedule.map(x=>'<li>'+escapeHtml(x)+'</li>').join('')+'</ul>':''}${Array.isArray(itinerary)&&itinerary.length?`<h3>${label('Itinerario','Itinerary')}</h3><div class="itinerary-list">${itinerary.map(itineraryStep).join('')}</div>`:''}${Array.isArray(includes)&&includes.length?`<h3>${label('Incluye','Includes')}</h3><ul class="include-list">${includes.map(x=>'<li>'+escapeHtml(x)+'</li>').join('')}</ul>`:''}${excludeList.length?`<h3>${label('No incluye','Not included')}</h3><ul class="include-list">${excludeList.map(x=>'<li>'+escapeHtml(x)+'</li>').join('')}</ul>`:''}`;
  }

  function itineraryStep(step, index) {
    if (typeof step === 'string') return `<div class="itinerary-step"><strong>${t('agency.step', 'Paso')} ${index + 1}</strong><p>${escapeHtml(step)}</p></div>`;
    return `<div class="itinerary-step"><strong>${escapeHtml(step.title || `${t('agency.step', 'Paso')} ${index + 1}`)}</strong><p>${escapeHtml(step.description || step.text || '')}</p></div>`;
  }

  async function findItineraryItem(service) {
    const sources = Array.from(new Set(['./assets/data/agencias-tours.json',...(Array.isArray(service.jsonSources)?service.jsonSources:[])]));
    let fallback=null;
    for (const source of sources) {
      try {
        const response = await fetch(source, { cache: 'no-store' });
        if (!response.ok) continue;
        const data = await response.json();
        const list = normalizeList(data);
        const item = list.find((x) => [x.id, x.slug, x.internalCode].includes(service.id) || [x.id, x.slug, x.internalCode].includes(service.slug));
        if (item) { if(!fallback)fallback=item; if((Array.isArray(item.itinerary)&&item.itinerary.length)||(Array.isArray(item.timeline)&&item.timeline.length))return item; }
      } catch (error) { /* continue */ }
    }
    return fallback;
  }

  function normalizeList(data) {
    if (Array.isArray(data)) return data;
    if (!data || typeof data !== 'object') return [];
    for (const key of ['services', 'tours', 'items', 'experiences', 'packages']) {
      if (Array.isArray(data[key])) return data[key];
    }
    return Object.values(data).flatMap((value) => Array.isArray(value) ? value : []);
  }

  function closeModals() { $$('.modal-backdrop').forEach((modal) => modal.classList.remove('show')); document.dispatchEvent(new Event('agency:close-controls')); }

  function logout() {
    localStorage.removeItem(STORAGE.SESSION);
    localStorage.removeItem(STORAGE.CART);
    window.location.href = './login.html';
  }

  function makeCode() {
    const d = new Date();
    const date = d.toISOString().slice(0, 10).replace(/-/g, '');
    return `${date}${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  }

  function formatDate(iso) {
    if (!iso) return '';
    const [y, m, d] = iso.slice(0, 10).split('-');
    return `${d}/${m}/${y}`;
  }

  init();
})();
