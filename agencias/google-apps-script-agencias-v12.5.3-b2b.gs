
/**
 * My Cusco Trip - Portal de agencias / Google Sheets
 * Deploy as Web app. Execute as: Me. Access: Anyone.
 *
 * Acciones:
 * - registerAgency: guarda agencia como Pendiente y envía correo de verificación.
 * - verifyEmail: verifica correo mediante link enviado al cliente.
 * - loginAgency: permite acceso solo si correo verificado + estado Aprobado/Activo.
 * - createOrder: guarda orden de reserva.
 */
// Opcional: si este Apps Script fue creado desde Extensiones > Apps Script dentro de tu Google Sheet,
// puedes dejarlo vacío y usará automáticamente esa hoja.
// Si el script es independiente, pega aquí el ID real de Google Sheets.
const SPREADSHEET_ID = '106y_7HTjHpLknivNSeAj1Z6AEBhLvw5hsFqa1GgrGaE';
const SHEET_AGENCIES = 'Agencias';
const SHEET_ORDERS = 'Ordenes';
const SHEET_PAYMENTS = 'Pagos';
const BRAND_NAME = 'My Cusco Trip';
const SUPPORT_EMAIL = 'agencias@mycuscotrip.com';
const WEB_APP_URL = 'https://script.google.com/macros/s/AKfycbycmduYce7cpGoMSqR3iqubsC46DiIox7qaNJXFFW8abQpr0s1SYCnYfyA2w95_vGYQ/exec?authuser=0';

// PayPal: coloca estos valores en Propiedades del script, no directamente aquí.
// PAYPAL_MODE = sandbox o live
// PAYPAL_CLIENT_ID = client id de PayPal
// PAYPAL_CLIENT_SECRET = secret de PayPal
// PAYPAL_WEBHOOK_ID = id del webhook, solo si usas un backend que permita verificar headers
// Mercado Pago Checkout Pro:
// MERCADOPAGO_ACCESS_TOKEN = access token de Mercado Pago
const PORTAL_BASE_URL = 'https://mycuscotrip.com/agencias';
const APP_VERSION = 'agency-b2b-2026-12-02-v12.5.3';


const AGENCY_HEADERS = [
  // Identidad y estado
  'id','fechaRegistro','providerType','registrationType','estado','emailVerificado','verificationToken','fechaVerificacion',

  // Campos nuevos recomendados para proveedores/agencias
  'country','nationality','documentType','documentNumber',
  'legalName','taxIdType','taxIdNumber','tradeName',
  'representativeFirstName','representativeLastName',
  'phoneCode','phoneNumber','fullPhone','website','accessEmail',

  // Campos antiguos conservados para no romper login, perfil y órdenes existentes
  'pais','tipoFiscal','numeroFiscal','razonSocial','nombreComercial',
  'representanteNombres','representanteApellidos','tipoDocumento','numeroDocumento','celular','correo','web',

  // Seguridad
  'passwordSalt','passwordHash','b2bTermsVersion','b2bTermsAcceptedAt'
];

const ORDER_HEADERS = [
  'codigoOrden','fechaOrden','agenciaId','agenciaNombre','correoAgencia','estadoPago','moneda','tipoCambio',
  'subtotalNeto','montoComisionado','comisionPaypalBanco','fechaVencimientoPago',
  'paypalOrderId','paypalCaptureId','paypalStatus','fechaPagoPaypal',
  'mercadoPagoPreferenceId','mercadoPagoPaymentId','mercadoPagoStatus','mercadoPagoDeviceId','fechaPagoMercadoPago',
  'serviciosJson','titularJson','pasajerosJson','observaciones','fechaPagoManual','correoConfirmacionEnviado','metodoPago','monedaVisual','fechaTipoCambio','correoOrdenEnviado','correoVencimientoEnviado','recordatoriosReservaJson'
];

const PAYMENT_HEADERS = [
  'fechaRegistro','codigoOrden','agenciaId','agenciaNombre','correoAgencia','monto','moneda','mensaje','voucherNombre','voucherUrl','estado'
];

function doPost(e) {
  try {
    const body = parseBody_(e);
    const action = String(body.action || '').trim();
    if (!action && body.event_type) return paypalWebhook_(body);
    if (action === 'registerAgency') return registerAgency_(body.payload || body.agency || body);
    if (action === 'verifyEmailJson') return verifyEmailJson_(body.token || (body.payload && body.payload.token) || '');
    if (action === 'loginAgency') return loginAgency_(body.email, body.password);
    if(action === 'googleConfig') return json_({ok:true,clientId:PropertiesService.getScriptProperties().getProperty('AGENCY_GOOGLE_CLIENT_ID')||''});
    if(action === 'loginGoogle') return agencyGoogleLogin_(body.credential);
    const protectedActions=['createOrder','listOrders','getAgencyProfile','updateAgencyProfile','changePassword','registerPayment','createPayPalOrder','capturePayPalOrder','createMercadoPagoPreference','confirmMercadoPagoPayment','updateReservation','paymentInstructions','logoutAgency','agencyPaymentConfig','listPassengers','savePassenger','deletePassenger'];
    if(protectedActions.indexOf(action)>=0){
      const identity=agencySession_(body.sessionToken || body.payload?.account?.sessionToken);
      if(!identity)return json_({ok:false,message:'Sesión vencida. Inicia sesión nuevamente.',code:'SESSION_EXPIRED'});
      if(action==='agencyPaymentConfig')return json_({ok:true,...agencyFx_(),pricingVersion:MCTB2BPrice.version,checkoutVersion:'12.3',serverNow:Date.now(),transferAvailable:agencyTransferWindow_(Date.now()).available,peruvian:agencyIsPE_(identity.country)});
      if(action==='logoutAgency'){CacheService.getScriptCache().remove('agency-session:'+String(body.sessionToken));return json_({ok:true});}
      const payload=body.payload || body.order || body.payment || body.profile || body;
      payload.account=identity;payload.email=identity.email;payload.agencyId=identity.agencyId;
      body.payload=payload;body.email=identity.email;body.agencyId=identity.agencyId;
      if(['createPayPalOrder','capturePayPalOrder','createMercadoPagoPreference','confirmMercadoPagoPayment','registerPayment','updateReservation','paymentInstructions'].includes(action)){
        const target=findOrderByCode_(String(payload.code||payload.orderCode||payload.codigoOrden||''));
        if(!target||String(target.data.agenciaId)!==String(identity.agencyId))return json_({ok:false,message:'Orden no encontrada.'});
        if(action==='updateReservation')return agencyUpdateReservation_(target,payload);
        const method=String(target.data.metodoPago||'');const pe=agencyIsPE_(identity.country);
        if(action==='createPayPalOrder'&&(String(target.data.moneda)!=='USD'||method&&method!=='paypal'))return json_({ok:false,message:'Esta orden no admite PayPal.'});
        if(action==='createMercadoPagoPreference'&&(!pe||String(target.data.moneda)!=='PEN'||method&&method!=='mercadopago'))return json_({ok:false,message:'Esta orden no admite pago online en soles.'});
        if(['paymentInstructions','registerPayment'].includes(action)&&(!pe||method&&method!=='transfer'))return json_({ok:false,message:'Esta orden no admite transferencia.'});
        if(action==='paymentInstructions'){if(String(target.data.estadoPago).toLowerCase()!=='pendiente'||new Date(target.data.fechaVencimientoPago).getTime()<Date.now())return json_({ok:false,message:'Esta orden ya no está pendiente de pago. Consulta a reservas.'});return json_({ok:true,instructions:agencyBankText_(target.data.moneda),email:SUPPORT_EMAIL});}
        if(action==='capturePayPalOrder'&&!target.data.paypalOrderId)return json_({ok:false,message:'No hay orden PayPal vinculada.'});
      }
      if(['listPassengers','savePassenger','deletePassenger'].includes(action))return agencyPassengerBook_(action,identity,payload);
      if(action==='createOrder') return agencyCreateOrderSafe_(payload);
    }
    if (action === 'createOrder') return createOrder_(body.payload || body.order || body);
    if (action === 'listOrders') return listOrders_(body.email || body.correo || '', body.agencyId || '');
    if (action === 'getAgencyProfile') return getAgencyProfile_(body.email || body.correo || '', body.agencyId || '');
    if (action === 'updateAgencyProfile') return updateAgencyProfile_(body.payload || body.profile || body);
    if (action === 'changePassword') return changePassword_(body.payload || body);
    if (action === 'registerPayment') return registerPayment_(body.payload || body.payment || body);
    if (action === 'createPayPalOrder') return createPayPalOrder_(body.payload || body);
    if (action === 'capturePayPalOrder') return capturePayPalOrder_(body.payload || body);
    if (action === 'createMercadoPagoPreference') return createMercadoPagoPreference_(body.payload || body);
    if (action === 'confirmMercadoPagoPayment') return confirmMercadoPagoPayment_(body.payload || body);
    if (action === 'mercadoPagoWebhook') return mercadoPagoWebhook_(body);
    if (action === 'paypalWebhook') return paypalWebhook_(body);
    return json_({ ok:false, message:'Acción no reconocida: ' + action });
  } catch (err) {
    return json_({ ok:false, message: err && err.message ? err.message : String(err) });
  }
}

function doGet(e) {
  try {
    const action = e && e.parameter ? e.parameter.action : '';
    if(action==='admin'){try{b2bAdminRequire_();return HtmlService.createHtmlOutputFromFile('Admin-B2B').setTitle('My Cusco Trip | Central B2B').addMetaTag('viewport','width=device-width, initial-scale=1');}catch(err){return html_('<h2>Acceso restringido</h2><p>Ingresa mediante la implementación privada con tu cuenta administrativa.</p>');}}
    if (action === 'verifyEmail') return verifyEmail_(e.parameter.token || '');
    if (action === 'verifyEmailJson') return verifyEmailJson_(e.parameter.token || '');
    if (action === 'debugActions') return json_({
      ok:true,
      version:APP_VERSION,
      actions:[
        'registerAgency','verifyEmail','verifyEmailJson','loginAgency','createOrder','listOrders',
        'getAgencyProfile','updateAgencyProfile','changePassword','registerPayment',
        'createPayPalOrder','capturePayPalOrder','createMercadoPagoPreference','confirmMercadoPagoPayment','mercadoPagoWebhook','paypalWebhook'
      ],
      paypalConfigured: !!(
        PropertiesService.getScriptProperties().getProperty('PAYPAL_CLIENT_ID') &&
        PropertiesService.getScriptProperties().getProperty('PAYPAL_CLIENT_SECRET')
      ),
      mercadoPagoConfigured: !!PropertiesService.getScriptProperties().getProperty('MERCADOPAGO_ACCESS_TOKEN')
    });
    return html_('<h2>Endpoint activo</h2><p>Portal de agencias My Cusco Trip.</p><p><strong>Versión:</strong> ' + escapeHtml_(APP_VERSION) + '</p>');
  } catch (err) {
    return html_('<h2>No se pudo completar la solicitud</h2><p>' + escapeHtml_(err.message || String(err)) + '</p>');
  }
}

function registerAgency_(agency) {
  if(agency.termsAccepted!==true||agency.termsVersion!=='2026-12-02')return json_({ok:false,message:'Debes aceptar los términos B2B vigentes.'});
  validateConfig_();
  setupAgencySheets_();

  const sheet = getSheet_(SHEET_AGENCIES, AGENCY_HEADERS);

  const registrationTypeRaw = String(agency.registrationType || agency.tipoRegistro || 'company').trim().toLowerCase();
  const isCompany = registrationTypeRaw === 'company' || registrationTypeRaw === 'empresa';
  const registrationType = isCompany ? 'company' : 'natural';
  const providerType = String(agency.providerType || 'agency').trim().toLowerCase();

  const company = agency.company || {};
  const representative = agency.legalRepresentative || agency.representative || {};

  const email = String(
    agency.accessEmail || agency.correo || agency.email || company.email || ''
  ).trim().toLowerCase();
  if (!email) return json_({ ok:false, message:'Correo requerido.' });

  const firstName = String(
    representative.firstName || agency.representanteNombres || agency.firstName || ''
  ).trim();
  const lastName = String(
    representative.lastName || agency.representanteApellidos || agency.lastName || ''
  ).trim();

  const country = String(company.country || agency.country || agency.pais || '').trim();
  const nationality = String(representative.nationality || agency.nationality || country || '').trim();

  const documentType = String(
    representative.docType || agency.documentType || agency.tipoDocumento || ''
  ).trim();
  const documentNumber = String(
    representative.docNumber || agency.documentNumber || agency.numeroDocumento || ''
  ).trim().toUpperCase();

  const taxIdType = isCompany ? String(
    company.taxLabel || agency.taxIdType || agency.tipoFiscal || ''
  ).trim() : '';
  const taxIdNumber = isCompany ? String(
    company.taxId || agency.taxIdNumber || agency.numeroFiscal || ''
  ).trim().toUpperCase() : '';

  const legalName = isCompany
    ? String(company.legalName || agency.legalName || agency.razonSocial || '').trim()
    : [firstName, lastName].filter(Boolean).join(' ').trim();

  const tradeName = isCompany ? String(
    company.tradeName || agency.tradeName || agency.nombreComercial || ''
  ).trim() : '';

  const phoneCode = String(
    company.phoneCountry || agency.phoneCode || agency.codigoPais || ''
  ).trim();
  const phoneNumber = String(
    company.phoneNumber || agency.phoneNumber || agency.celular || company.phone || ''
  ).replace(/[^0-9]/g, '').trim();
  const fullPhone = normalizeFullPhone_(phoneCode, phoneNumber, company.phone || agency.fullPhone || agency.accessPhone || '');
  const website = String(company.website || agency.website || agency.web || '').trim();

  if (!firstName || !lastName) {
    return json_({ ok:false, message:'Ingresa nombres y apellidos del representante.' });
  }

  if (!documentType || !documentNumber) {
    return json_({ ok:false, message:'Ingresa tipo y número de documento de la persona registrada o representante.' });
  }

  if (registrationType === 'company') {
    if (!legalName || !taxIdNumber || !tradeName) {
      return json_({ ok:false, message:'Para empresa debes ingresar razón social, identificación fiscal y nombre comercial.' });
    }
  }

  if (!phoneNumber || phoneNumber.length < 6) {
    return json_({ ok:false, message:'Ingresa un número de WhatsApp válido.' });
  }

  const duplicate = findAgencyDuplicate_(sheet, {
    email: email,
    documentNumber: documentNumber,
    taxIdNumber: taxIdNumber
  });
  if (duplicate.found) return json_({ ok:false, message: duplicate.message });

  const password = String(agency.password || '');
  const passwordError = validatePassword_(password);
  if (passwordError) return json_({ ok:false, message: passwordError });

  const salt = Utilities.getUuid();
  const hash = sha256_(salt + ':' + password);
  const token = Utilities.getUuid() + '-' + Utilities.getUuid();
  const id = 'AG-' + Utilities.getUuid();

  appendObjectRow_(sheet, {
    id: id,
    fechaRegistro: new Date(),
    providerType: providerType,
    registrationType: registrationType,
    estado: 'Pendiente',
    emailVerificado: 'No',
    verificationToken: token,
    fechaVerificacion: '',

    country: country,
    nationality: nationality,
    documentType: documentType,
    documentNumber: documentNumber,
    legalName: legalName,
    taxIdType: taxIdType,
    taxIdNumber: taxIdNumber,
    tradeName: tradeName,
    representativeFirstName: firstName,
    representativeLastName: lastName,
    phoneCode: phoneCode,
    phoneNumber: phoneNumber,
    fullPhone: fullPhone,
    website: website,
    accessEmail: email,

    // Compatibilidad con las columnas antiguas usadas por login/perfil/órdenes.
    pais: country || nationality,
    tipoFiscal: taxIdType,
    numeroFiscal: taxIdNumber,
    razonSocial: legalName,
    nombreComercial: tradeName || legalName,
    representanteNombres: firstName,
    representanteApellidos: lastName,
    tipoDocumento: documentType,
    numeroDocumento: documentNumber,
    celular: fullPhone,
    correo: email,
    web: website,

    passwordSalt: salt,
    passwordHash: hash,
    b2bTermsVersion: '2026-12-02',
    b2bTermsAcceptedAt: new Date()
  });

  sendVerificationEmail_(email, tradeName || legalName || 'agencia', token);
  return json_({ ok:true, message:'Registro recibido. Te enviamos un correo para verificar tu email. Después de verificarlo, nuestro equipo revisará tu registro antes de habilitar el acceso.' });
}

function verifyEmail_(token) {
  validateConfig_();
  token = String(token || '').trim();
  if (!token) return html_('<h2>Token inválido</h2><p>El enlace de verificación no es válido.</p>');

  const sheet = getSheet_(SHEET_AGENCIES, AGENCY_HEADERS);
  const values = sheet.getDataRange().getValues();
  const headers = values[0].map(String);
  const tokenIndex = headers.indexOf('verificationToken');
  const verifiedIndex = headers.indexOf('emailVerificado');
  const dateIndex = headers.indexOf('fechaVerificacion');
  const nameIndex = headers.indexOf('nombreComercial');
  if (tokenIndex < 0) return html_('<h2>Error de configuración</h2><p>No existe la columna verificationToken.</p>');

  for (let i = 1; i < values.length; i++) {
    if (String(values[i][tokenIndex] || '') === token) {
      sheet.getRange(i + 1, verifiedIndex + 1).setValue('Sí');
      sheet.getRange(i + 1, dateIndex + 1).setValue(new Date());
      const name = values[i][nameIndex] || 'tu agencia';
      return html_(
        '<h2>Correo verificado correctamente</h2>' +
        '<p>Gracias. El correo de <strong>' + escapeHtml_(name) + '</strong> fue verificado.</p>' +
        '<p>Tu correo ya fue verificado. El acceso queda sujeto a aprobación.</p>'
      );
    }
  }
  return html_('<h2>Enlace no encontrado</h2><p>El enlace de verificación no existe o ya no está disponible.</p>');
}


function verifyEmailJson_(token) {
  validateConfig_();
  token = String(token || '').trim();
  if (!token) return json_({ ok:false, message:'El enlace de verificación no es válido.' });

  const sheet = getSheet_(SHEET_AGENCIES, AGENCY_HEADERS);
  const values = sheet.getDataRange().getValues();
  const headers = values[0].map(String);
  const tokenIndex = headers.indexOf('verificationToken');
  const verifiedIndex = headers.indexOf('emailVerificado');
  const dateIndex = headers.indexOf('fechaVerificacion');
  const nameIndex = headers.indexOf('nombreComercial');

  if (tokenIndex < 0 || verifiedIndex < 0 || dateIndex < 0) {
    return json_({ ok:false, message:'Error de configuración: faltan columnas de verificación.' });
  }

  for (let i = 1; i < values.length; i++) {
    if (String(values[i][tokenIndex] || '') === token) {
      sheet.getRange(i + 1, verifiedIndex + 1).setValue('Sí');
      sheet.getRange(i + 1, dateIndex + 1).setValue(new Date());
      const name = values[i][nameIndex] || 'tu agencia';
      return json_({
        ok:true,
        message:'Correo verificado correctamente. El acceso queda sujeto a aprobación.',
        agencyName:String(name || '')
      });
    }
  }

  return json_({ ok:false, message:'El enlace de verificación no existe o ya no está disponible.' });
}

function loginAgency_(email, password) {
  validateConfig_();
  email = String(email || '').trim().toLowerCase();
  password = String(password || '');
  const sheet = getSheet_(SHEET_AGENCIES, AGENCY_HEADERS);
  const found = findRowByEmail_(sheet, email);
  if (found.row < 1) return json_({ ok:false, message:'No encontramos una agencia registrada con ese correo.' });

  const data = found.data;
  const verified = String(data.emailVerificado || '').trim().toLowerCase();
  if (verified !== 'sí' && verified !== 'si' && verified !== 'yes') {
    return json_({ ok:false, message:'Primero debes verificar tu correo. Revisa tu bandeja de entrada o spam.' });
  }

  const estado = String(data.estado || '').trim().toLowerCase();
  if (estado !== 'aprobado' && estado !== 'activo') {
    return json_({ ok:false, message:'Tu acceso aún no está aprobado. Después de la validación de datos activaremos tu cuenta.' });
  }

  const expected = String(data.passwordHash || '');
  const salt = String(data.passwordSalt || '');
  const incoming = sha256_(salt + ':' + password);
  if (!expected || incoming !== expected) return json_({ ok:false, message:'Correo o contraseña incorrectos.' });

  return json_({ ok:true, sessionToken:agencyIssueSession_(data), agency:{
    id:data.id,
    estado:data.estado,
    correo:data.correo,
    razonSocial:data.razonSocial,
    nombreComercial:data.nombreComercial,
    representanteNombres:data.representanteNombres,
    pais:data.pais
  }});
}

function createOrder_(order) {
  validateConfig_();
  const sheet = getSheet_(SHEET_ORDERS, ORDER_HEADERS);
  const account = order.account || {};
  const items = order.items || [];
  const firstLead = items[0]?.lead || {};
  const passengers = items.flatMap(function(item){ return item.passengers || []; });
  appendObjectRow_(sheet, {
    codigoOrden: order.code || '',
    fechaOrden: new Date(),
    agenciaId: account.agencyId || '',
    agenciaNombre: account.companyName || '',
    correoAgencia: account.email || '',
    estadoPago: order.status || 'Pendiente',
    moneda: order.currency || '',
    tipoCambio: order.exchangeRate || '',
    subtotalNeto: order.subtotal || '',
    montoComisionado: order.total || '',
    comisionPaypalBanco: order.fee || '',
    fechaVencimientoPago: order.paymentDueAt || '',
    metodoPago:order.paymentMethod||'',monedaVisual:order.displayCurrency||order.currency,fechaTipoCambio:order.fxDate||'',
    paypalOrderId: order.paypalOrderId || '',
    paypalCaptureId: order.paypalCaptureId || '',
    paypalStatus: order.paypalStatus || '',
    fechaPagoPaypal: order.fechaPagoPaypal || '',
    mercadoPagoPreferenceId: order.mercadoPagoPreferenceId || '',
    mercadoPagoPaymentId: order.mercadoPagoPaymentId || '',
    mercadoPagoStatus: order.mercadoPagoStatus || '',
    fechaPagoMercadoPago: order.fechaPagoMercadoPago || '',
    serviciosJson: JSON.stringify(items),
    titularJson: JSON.stringify(firstLead),
    pasajerosJson: JSON.stringify(passengers),
    observaciones: order.observations || ''
  });
  let emailSent=false;
  if(account.email){try{sendOrderEmail_(order);emailSent=order.paymentMethod!=='transfer'||!!agencyBankText_(order.currency);const saved=findOrderByCode_(order.code);if(saved)setCellByHeader_(saved.sheet,saved.row,saved.headers,'correoOrdenEnviado',new Date());}catch(e){console.error('Correo de orden pendiente: '+order.code);}}
  return json_({ ok:true, emailSent:emailSent,message:'Orden guardada', code: order.code || '',order:{code:order.code,currency:order.currency,exchangeRate:order.exchangeRate,subtotal:order.subtotal,total:order.total,fee:order.fee,paymentMethod:order.paymentMethod,paymentDueAt:order.paymentDueAt,items:agencyClientItems_(order.items)} });
}

function listOrders_(email, agencyId) {
  validateConfig_();
  const sheet = getSheet_(SHEET_ORDERS, ORDER_HEADERS);
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return json_({ ok:true, orders:[] });
  const headers = values[0].map(String);
  const emailIndex = headers.indexOf('correoAgencia');
  const agencyIndex = headers.indexOf('agenciaId');
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const normalizedAgency = String(agencyId || '').trim();
  const orders = [];
  for (let i = 1; i < values.length; i++) {
    const rowEmail = emailIndex >= 0 ? String(values[i][emailIndex] || '').replace(/^'/,'').trim().toLowerCase() : '';
    const rowAgency = agencyIndex >= 0 ? String(values[i][agencyIndex] || '').replace(/^'/,'').trim() : '';
    if ((normalizedEmail && rowEmail === normalizedEmail) || (normalizedAgency && rowAgency === normalizedAgency)) {
      const obj = {};
      headers.forEach(function(h, idx){ obj[h] = values[i][idx]; });
      const statusIndex = headers.indexOf('estadoPago');
      const dueIndex = headers.indexOf('fechaVencimientoPago');
      const rawStatus = String(obj.estadoPago || '').trim().toLowerCase();
      const dueTime = obj.fechaVencimientoPago ? new Date(obj.fechaVencimientoPago).getTime() : 0;
      if (statusIndex >= 0 && dueTime && dueTime < Date.now() && rawStatus === 'pendiente') {
        obj.estadoPago = 'Vencido';
      }
      if(agencyClientOrderVisible_(obj,Date.now())){obj.serviciosJson=JSON.stringify(agencyClientItems_(parseJsonSafe_(obj.serviciosJson,[])));orders.unshift(obj);}
    }
  }
  return json_({ ok:true, orders:orders });
}

function getAgencyProfile_(email, agencyId) {
  validateConfig_();
  const sheet = getSheet_(SHEET_AGENCIES, AGENCY_HEADERS);
  const found = findAgencyRow_(sheet, email, agencyId);
  if (found.row < 1) return json_({ ok:false, message:'No encontramos la agencia.' });
  const data = found.data;
  return json_({ ok:true, profile:{
    id:data.id,
    providerType:data.providerType || 'agency',
    registrationType:data.registrationType || '',
    estado:data.estado,
    country:data.country || data.pais,
    nationality:data.nationality || data.pais,
    documentType:data.documentType || data.tipoDocumento,
    documentNumber:data.documentNumber || data.numeroDocumento,
    legalName:data.legalName || data.razonSocial,
    taxIdType:data.taxIdType || data.tipoFiscal,
    taxIdNumber:data.taxIdNumber || data.numeroFiscal,
    tradeName:data.tradeName || data.nombreComercial,
    representativeFirstName:data.representativeFirstName || data.representanteNombres,
    representativeLastName:data.representativeLastName || data.representanteApellidos,
    phoneCode:data.phoneCode || '',
    phoneNumber:data.phoneNumber || '',
    fullPhone:data.fullPhone || data.celular,
    website:data.website || data.web,
    accessEmail:data.accessEmail || data.correo,

    // Compatibilidad antigua
    pais:data.pais,
    tipoFiscal:data.tipoFiscal,
    numeroFiscal:data.numeroFiscal,
    razonSocial:data.razonSocial,
    nombreComercial:data.nombreComercial,
    representanteNombres:data.representanteNombres,
    representanteApellidos:data.representanteApellidos,
    tipoDocumento:data.tipoDocumento,
    numeroDocumento:data.numeroDocumento,
    celular:data.celular,
    correo:data.correo,
    web:data.web
  }});
}

function updateAgencyProfile_(payload) {
  validateConfig_();
  setupAgencySheets_();
  const sheet = getSheet_(SHEET_AGENCIES, AGENCY_HEADERS);
  const account = payload.account || {};
  const found = findAgencyRow_(sheet, account.email || payload.email || '', account.agencyId || payload.agencyId || '');
  if (found.row < 1) return json_({ ok:false, message:'No encontramos la agencia.' });

  const data = found.data || {};
  const registrationType = String(data.registrationType || payload.registrationType || '').trim().toLowerCase();
  const isCompany = registrationType === 'company' || registrationType === 'empresa' || Boolean(data.taxIdNumber || data.numeroFiscal);
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(String);

  const phoneCode = String(payload.phoneCode || '').replace(/[^0-9+]/g, '').trim();
  const phoneNumber = String(payload.phoneNumber || '').replace(/[^0-9]/g, '').trim();
  const fullPhone = normalizeFullPhone_(phoneCode, phoneNumber, payload.fullPhone || payload.celular || '');
  const website = String(payload.website || payload.web || '').trim();

  if (phoneNumber && phoneNumber.length < 6) {
    return json_({ ok:false, message:'El número de WhatsApp debe tener al menos 6 dígitos.' });
  }

  // Campos comunes editables.
  setCellByHeader_(sheet, found.row, headers, 'phoneCode', phoneCode);
  setCellByHeader_(sheet, found.row, headers, 'phoneNumber', phoneNumber);
  setCellByHeader_(sheet, found.row, headers, 'fullPhone', fullPhone);
  setCellByHeader_(sheet, found.row, headers, 'website', website);
  setCellByHeader_(sheet, found.row, headers, 'celular', phoneForSheet_(fullPhone));
  setCellByHeader_(sheet, found.row, headers, 'web', website);

  if (isCompany) {
    // La empresa sí puede actualizar nombre comercial y datos del representante.
    const tradeName = String(payload.tradeName || '').trim();
    const representativeFirstName = String(payload.representativeFirstName || '').trim();
    const representativeLastName = String(payload.representativeLastName || '').trim();
    const representativeNationality = String(payload.representativeNationality || payload.nationality || '').trim();
    const documentType = String(payload.documentType || '').trim();
    const documentNumber = String(payload.documentNumber || '').trim().toUpperCase();

    if (!tradeName) return json_({ ok:false, message:'El nombre comercial no puede quedar vacío.' });
    if (!representativeFirstName || !representativeLastName) return json_({ ok:false, message:'Ingresa nombres y apellidos del representante.' });
    if (!documentType || !documentNumber) return json_({ ok:false, message:'Ingresa tipo y número de documento del representante.' });

    setCellByHeader_(sheet, found.row, headers, 'tradeName', tradeName);
    setCellByHeader_(sheet, found.row, headers, 'nombreComercial', tradeName);
    setCellByHeader_(sheet, found.row, headers, 'representativeFirstName', representativeFirstName);
    setCellByHeader_(sheet, found.row, headers, 'representativeLastName', representativeLastName);
    setCellByHeader_(sheet, found.row, headers, 'representanteNombres', representativeFirstName);
    setCellByHeader_(sheet, found.row, headers, 'representanteApellidos', representativeLastName);
    setCellByHeader_(sheet, found.row, headers, 'nationality', representativeNationality);
    setCellByHeader_(sheet, found.row, headers, 'documentType', documentType);
    setCellByHeader_(sheet, found.row, headers, 'documentNumber', documentNumber);
    setCellByHeader_(sheet, found.row, headers, 'tipoDocumento', documentType);
    setCellByHeader_(sheet, found.row, headers, 'numeroDocumento', documentNumber);
  }

  // No se actualizan aquí: correo de acceso, razón social/nombre fiscal, identificación fiscal,
  // ni identidad de persona natural. Esos cambios requieren validación manual.
  return json_({ ok:true, message:'Datos actualizados correctamente.' });
}

function changePassword_(payload) {
  validateConfig_();
  const sheet = getSheet_(SHEET_AGENCIES, AGENCY_HEADERS);
  const account = payload.account || {};
  const found = findAgencyRow_(sheet, account.email || payload.email || '', account.agencyId || payload.agencyId || '');
  if (found.row < 1) return json_({ ok:false, message:'No encontramos la agencia.' });
  const data = found.data;
  const currentPassword = String(payload.currentPassword || '');
  const newPassword = String(payload.newPassword || '');
  const incoming = sha256_(String(data.passwordSalt || '') + ':' + currentPassword);
  if (incoming !== String(data.passwordHash || '')) return json_({ ok:false, message:'La contraseña actual no es correcta.' });
  const passwordError = validatePassword_(newPassword);
  if (passwordError) return json_({ ok:false, message: passwordError });
  const salt = Utilities.getUuid();
  const hash = sha256_(salt + ':' + newPassword);
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(String);
  setCellByHeader_(sheet, found.row, headers, 'passwordSalt', salt);
  setCellByHeader_(sheet, found.row, headers, 'passwordHash', hash);
  return json_({ ok:true, message:'Contraseña actualizada correctamente.' });
}

function registerPayment_(payment) {
  validateConfig_();
  const sheet = getSheet_(SHEET_PAYMENTS, PAYMENT_HEADERS);
  const account = payment.account || {};
  const code = String(payment.code || '').trim();
  if (!code) return json_({ ok:false, message:'Código de orden requerido.' });
  let fileUrl = '';
  let fileName = '';
  if (payment.voucher && payment.voucher.base64) {
    fileName = String(payment.voucher.name || ('voucher-' + code + '.jpg')).replace(/[\\/:*?"<>|]/g, '-');
    const bytes = Utilities.base64Decode(String(payment.voucher.base64).split(',').pop());
    const blob = Utilities.newBlob(bytes, payment.voucher.mimeType || 'application/octet-stream', fileName);
    const file = DriveApp.createFile(blob);
    file.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.VIEW);
    fileUrl = file.getUrl();
  }
  appendObjectRow_(sheet, {
    fechaRegistro: new Date(),
    codigoOrden: code,
    agenciaId: account.agencyId || '',
    agenciaNombre: account.companyName || '',
    correoAgencia: account.email || '',
    monto: payment.amount || '',
    moneda: payment.currency || '',
    mensaje: payment.message || '',
    voucherNombre: fileName,
    voucherUrl: fileUrl,
    estado: 'Recibido'
  });
  sendPaymentEmail_(payment, fileUrl, fileName);
  return json_({ ok:true, message:'Comprobante recibido. Verificaremos el pago durante el horario de atención.' });
}



function paypalConfig_() {
  const props = PropertiesService.getScriptProperties();
  const mode = props.getProperty('PAYPAL_MODE') || 'sandbox';
  const clientId = props.getProperty('PAYPAL_CLIENT_ID') || '';
  const secret = props.getProperty('PAYPAL_CLIENT_SECRET') || '';
  const apiBase = mode === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com';
  if (!clientId || !secret) throw new Error('Faltan credenciales PayPal. Configura PAYPAL_CLIENT_ID y PAYPAL_CLIENT_SECRET en Propiedades del script.');
  return { mode: mode, clientId: clientId, secret: secret, apiBase: apiBase };
}

function paypalAccessToken_() {
  const cfg = paypalConfig_();
  const basic = Utilities.base64Encode(cfg.clientId + ':' + cfg.secret);
  const res = UrlFetchApp.fetch(cfg.apiBase + '/v1/oauth2/token', {
    method: 'post',
    headers: { Authorization: 'Basic ' + basic, Accept: 'application/json' },
    payload: 'grant_type=client_credentials',
    muteHttpExceptions: true
  });
  const data = JSON.parse(res.getContentText() || '{}');
  if (res.getResponseCode() >= 300 || !data.access_token) throw new Error('No se pudo obtener token PayPal: ' + res.getContentText());
  return { token: data.access_token, apiBase: cfg.apiBase };
}

function createPayPalOrder_(payload) {
  validateConfig_();
  const code = String(payload.code || '').replace(/[^A-Za-z0-9]/g, '');
  if (!code) return json_({ ok:false, message:'Código de orden requerido.' });
  const order = findOrderByCode_(code);
  if (!order) return json_({ ok:false, message:'No encontramos la orden en Google Sheets.' });
  const status = String(order.data.estadoPago || '').trim().toLowerCase();
  if (status === 'pagado') return json_({ ok:false, message:'Esta orden ya figura como pagada.' });
  if (status === 'vencido' || new Date(order.data.fechaVencimientoPago).getTime()<Date.now()) return json_({ok:false,message:'La orden está vencida. Consulta disponibilidad.'});
  const currency = String(order.data.moneda || payload.currency || 'USD').toUpperCase();
  if (currency !== 'USD') return json_({ ok:false, message:'PayPal debe procesarse en USD. Cambia la moneda visible a dólares y genera la orden nuevamente.' });
  const amount = Number(order.data.montoComisionado || payload.total || 0);
  if (!amount || amount <= 0) return json_({ ok:false, message:'El monto de la orden no es válido.' });

  const auth = paypalAccessToken_();
  const returnUrl = PORTAL_BASE_URL + '/paypal-retorno.html?code=' + encodeURIComponent(code);
  const cancelUrl = PORTAL_BASE_URL + '/ordenes.html?paypal=cancelado&orden=' + encodeURIComponent(code);
  const body = {
    intent: 'CAPTURE',
    purchase_units: [{
      reference_id: code,
      custom_id: code,
      invoice_id: code,
      amount: { currency_code: 'USD', value: amount.toFixed(2) },
      description: 'Orden de reserva My Cusco Trip ' + code
    }],
    application_context: {
      brand_name: BRAND_NAME,
      landing_page: 'BILLING',
      user_action: 'PAY_NOW',
      return_url: returnUrl,
      cancel_url: cancelUrl
    }
  };
  const res = UrlFetchApp.fetch(auth.apiBase + '/v2/checkout/orders', {
    method: 'post',
    contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + auth.token },
    payload: JSON.stringify(body),
    muteHttpExceptions: true
  });
  const data = JSON.parse(res.getContentText() || '{}');
  if (res.getResponseCode() >= 300 || !data.id) return json_({ ok:false, message:'PayPal no creó la orden: ' + res.getContentText() });
  const approval = (data.links || []).find(function(l){ return l.rel === 'payer-action'; }) ||
    (data.links || []).find(function(l){ return l.rel === 'approve'; }) ||
    (data.links || []).find(function(l){ return l.rel === 'approval_url'; }) ||
    (data.links || []).find(function(l){ return String(l.href || '').indexOf('/checkoutnow') >= 0; });
  const headers = order.headers;
  setCellByHeader_(order.sheet, order.row, headers, 'paypalOrderId', data.id);
  setCellByHeader_(order.sheet, order.row, headers, 'paypalStatus', data.status || 'CREATED');
  return json_({ ok:true, paypalOrderId:data.id, approvalUrl: approval ? approval.href : '', status:data.status || '' });
}

function capturePayPalOrder_(payload) {
  validateConfig_();
  const code = String(payload.code || '').replace(/[^A-Za-z0-9]/g, '');
  const paypalOrderId = String(payload.paypalOrderId || payload.orderID || '').trim();
  if (!code || !paypalOrderId) return json_({ ok:false, message:'Faltan datos para capturar el pago.' });
  const order = findOrderByCode_(code);
  if (!order) return json_({ ok:false, message:'No encontramos la orden en Google Sheets.' });
  const savedPayPalId = String(order.data.paypalOrderId || '').trim();
  if (!savedPayPalId || savedPayPalId !== paypalOrderId) return json_({ ok:false, message:'La orden PayPal no coincide con el código interno.' });
  const auth = paypalAccessToken_();
  const res = UrlFetchApp.fetch(auth.apiBase + '/v2/checkout/orders/' + encodeURIComponent(paypalOrderId) + '/capture', {
    method: 'post',
    contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + auth.token },
    payload: '{}',
    muteHttpExceptions: true
  });
  const data = JSON.parse(res.getContentText() || '{}');
  if (res.getResponseCode() >= 300) return json_({ ok:false, message:'PayPal no pudo capturar el pago: ' + res.getContentText() });
  const capture = (((data.purchase_units || [])[0] || {}).payments || {}).captures || [];
  const captureId = capture[0] ? capture[0].id : '';
  const status = String(data.status || '').toUpperCase();
  if (status === 'COMPLETED' && capture[0] && String(capture[0].amount?.currency_code) === String(order.data.moneda) && Math.round(Number(capture[0].amount?.value)*100) === Math.round(Number(order.data.montoComisionado)*100)) {
    markOrderPaid_(code, paypalOrderId, captureId, status);
    sendPayPalPaidEmail_(order.data, paypalOrderId, captureId);
    return json_({ ok:true, message:'Pago confirmado correctamente. La orden fue marcada como Pagada.', status:status, captureId:captureId });
  }
  updateOrderPayPalStatus_(code, paypalOrderId, captureId, status);
  return json_({ ok:false, message:'El pago no quedó completado. Estado PayPal: ' + status, status:status });
}

function paypalWebhook_(event) {
  // Apps Script no expone los headers HTTP del webhook, por eso no se puede verificar la firma de PayPal aquí.
  // No uses esta función para marcar pagos como pagados en producción. Se deja solo como registro informativo.
  const code = event && event.resource ? (event.resource.custom_id || event.resource.invoice_id || event.resource.supplementary_data?.related_ids?.order_id || '') : '';
  return json_({ ok:true, message:'Webhook recibido. Para seguridad, verifica webhooks en Vercel/Cloud Run/Supabase Edge Function antes de actualizar pagos.', code:code });
}

function findOrderByCode_(code) {
  const sheet = getSheet_(SHEET_ORDERS, ORDER_HEADERS);
  const values = sheet.getDataRange().getValues();
  const headers = values[0].map(String);
  const codeIndex = headers.indexOf('codigoOrden');
  if (codeIndex < 0) return null;
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][codeIndex] || '').replace(/[^A-Za-z0-9]/g, '') === code) {
      const data = {};
      headers.forEach(function(h, idx){ data[h] = values[i][idx]; });
      return { sheet:sheet, row:i + 1, headers:headers, data:data };
    }
  }
  return null;
}

function markOrderPaid_(code, paypalOrderId, captureId, status) {
  const order = findOrderByCode_(code);
  if (!order) return;
  setCellByHeader_(order.sheet, order.row, order.headers, 'estadoPago', 'Pagado');
  setCellByHeader_(order.sheet, order.row, order.headers, 'paypalOrderId', paypalOrderId);
  setCellByHeader_(order.sheet, order.row, order.headers, 'paypalCaptureId', captureId);
  setCellByHeader_(order.sheet, order.row, order.headers, 'paypalStatus', status || 'COMPLETED');
  setCellByHeader_(order.sheet, order.row, order.headers, 'fechaPagoPaypal', new Date());
}

function updateOrderPayPalStatus_(code, paypalOrderId, captureId, status) {
  const order = findOrderByCode_(code);
  if (!order) return;
  setCellByHeader_(order.sheet, order.row, order.headers, 'paypalOrderId', paypalOrderId);
  setCellByHeader_(order.sheet, order.row, order.headers, 'paypalCaptureId', captureId);
  setCellByHeader_(order.sheet, order.row, order.headers, 'paypalStatus', status || '');
}

function sendPayPalPaidEmail_(orderData, paypalOrderId, captureId) { agencySendPaid_(orderData); }

function sendPaymentEmail_(payment, fileUrl, fileName) {
  const account = payment.account || {};
  const subject = 'Comprobante de pago ' + (payment.code || '') + ' - ' + (account.companyName || 'Agencia');
  const htmlBody = '<div style="font-family:Arial,sans-serif;color:#20352b;line-height:1.55;max-width:620px;margin:auto;padding:20px;background:#edf3ef">' +
    '<div style="background:#fff;border-radius:18px;padding:22px;border:1px solid #dce8df">' +
    '<h2 style="color:#062803;margin-top:0">Comprobante de pago recibido</h2>' +
    '<p><strong>Orden:</strong> ' + escapeHtml_(payment.code || '') + '</p>' +
    '<p><strong>Agencia:</strong> ' + escapeHtml_(account.companyName || '') + '</p>' +
    '<p><strong>Correo:</strong> ' + escapeHtml_(account.email || '') + '</p>' +
    '<p><strong>Monto declarado:</strong> ' + escapeHtml_(moneyEmail_(payment.amount || 0, payment.currency || 'PEN')) + '</p>' +
    '<p><strong>Mensaje:</strong> ' + escapeHtml_(payment.message || '') + '</p>' +
    (fileUrl ? '<p><strong>Voucher:</strong> <a href="' + fileUrl + '">' + escapeHtml_(fileName || 'Ver archivo') + '</a></p>' : '') +
    '</div></div>';
  agencyMail_ ({ to: SUPPORT_EMAIL, subject: subject, htmlBody: htmlBody, name: BRAND_NAME, replyTo: account.email || SUPPORT_EMAIL });
}


function mercadoPagoConfig_() {
  const props = PropertiesService.getScriptProperties();
  const accessToken = props.getProperty('MERCADOPAGO_ACCESS_TOKEN') || '';
  if (!accessToken) throw new Error('Falta MERCADOPAGO_ACCESS_TOKEN en Propiedades del script.');
  return { accessToken: accessToken, apiBase: 'https://api.mercadopago.com' };
}

function createMercadoPagoPreference_(payload) {
  validateConfig_();
  const code = String(payload.code || '').replace(/[^A-Za-z0-9]/g, '');
  const deviceId = String(payload.deviceId || payload.device_session_id || '').trim();
  if (!code) return json_({ ok:false, message:'Código de orden requerido.' });

  const order = findOrderByCode_(code);
  if (!order) return json_({ ok:false, message:'No encontramos la orden en Google Sheets.' });

  const status = String(order.data.estadoPago || '').trim().toLowerCase();
  if (status === 'pagado') return json_({ ok:false, message:'Esta orden ya figura como pagada.' });
  if (status === 'vencido' || new Date(order.data.fechaVencimientoPago).getTime()<Date.now()) return json_({ ok:false, message:'Esta orden está vencida. Genera una nueva orden o consulta disponibilidad.' });

  const currency = String(order.data.moneda || payload.currency || 'PEN').toUpperCase();
  if (currency !== 'PEN') return json_({ ok:false, message:'Mercado Pago debe procesarse en soles. Cambia la moneda visible a soles y genera la orden nuevamente.' });

  const amount = Number(order.data.montoComisionado || payload.total || 0);
  if (!amount || amount <= 0) return json_({ ok:false, message:'El monto de la orden no es válido.' });

  const cfg = mercadoPagoConfig_();
  const returnBase = PORTAL_BASE_URL + '/mercadopago-retorno.html?code=' + encodeURIComponent(code);
  const lead = parseJsonSafe_(order.data.titularJson, {});
  const services = parseJsonSafe_(order.data.serviciosJson, []);
  const cleanPhone = String(lead.phone || '').replace(/\D/g, '');
  const payer = {
    email: String(order.data.correoAgencia || payload.account?.email || '').trim()
  };

  if (lead.firstName) payer.name = String(lead.firstName).trim();
  if (lead.lastName) payer.surname = String(lead.lastName).trim();
  if (cleanPhone) payer.phone = { number: cleanPhone };
  if (lead.docType && lead.docNumber) {
    payer.identification = {
      type: String(lead.docType).trim(),
      number: String(lead.docNumber).replace(/\D/g, '').trim() || String(lead.docNumber).trim()
    };
  }

  const serviceDescription = Array.isArray(services) && services.length
    ? services.map(function(item){ return String(item.serviceName || item.serviceShortName || '').trim(); }).filter(Boolean).slice(0, 3).join(' / ')
    : 'Servicios turísticos My Cusco Trip';

  const preference = {
    items: [{
      id: code,
      title: 'Orden de reserva My Cusco Trip ' + code,
      description: serviceDescription || 'Servicios turísticos My Cusco Trip',
      quantity: 1,
      currency_id: 'PEN',
      unit_price: Number(amount.toFixed(2))
    }],
    external_reference: code,
    payer: payer,
    back_urls: {
      success: returnBase + '&result=success',
      failure: returnBase + '&result=failure',
      pending: returnBase + '&result=pending'
    },
    auto_return: 'approved',
    statement_descriptor: 'MYCUSCOTRIP',
    metadata: {
      codigo_orden: code,
      agencia_id: String(order.data.agenciaId || ''),
      agencia_nombre: String(order.data.agenciaNombre || ''),
      correo_agencia: String(order.data.correoAgencia || '')
    }
  };

  const headers = {
    Authorization: 'Bearer ' + cfg.accessToken,
    'Content-Type': 'application/json'
  };

  if (deviceId) {
    headers['X-meli-session-id'] = deviceId;
  }

  const res = UrlFetchApp.fetch(cfg.apiBase + '/checkout/preferences', {
    method: 'post',
    headers: headers,
    payload: JSON.stringify(preference),
    muteHttpExceptions: true
  });
  const data = JSON.parse(res.getContentText() || '{}');
  if (res.getResponseCode() >= 300 || !data.id) {
    return json_({ ok:false, message:'Mercado Pago no creó la preferencia: ' + res.getContentText() });
  }

  setCellByHeader_(order.sheet, order.row, order.headers, 'mercadoPagoPreferenceId', data.id);
  setCellByHeader_(order.sheet, order.row, order.headers, 'mercadoPagoStatus', 'preference_created');
  if (deviceId) setCellByHeader_(order.sheet, order.row, order.headers, 'mercadoPagoDeviceId', deviceId);

  return json_({
    ok:true,
    mercadoPagoPreferenceId:data.id,
    initPoint:data.init_point || data.sandbox_init_point || '',
    status:'preference_created'
  });
}

function confirmMercadoPagoPayment_(payload) {
  validateConfig_();
  const code = String(payload.code || '').replace(/[^A-Za-z0-9]/g, '');
  const paymentId = String(payload.paymentId || payload.payment_id || payload.collection_id || '').trim();
  if (!code) return json_({ ok:false, message:'Código de orden requerido.' });
  if (!paymentId || paymentId === 'null' || paymentId === 'undefined') {
    return json_({ ok:false, message:'No encontramos el ID de pago de Mercado Pago para confirmar la orden.' });
  }

  const order = findOrderByCode_(code);
  if (!order) return json_({ ok:false, message:'No encontramos la orden en Google Sheets.' });

  const cfg = mercadoPagoConfig_();
  const res = UrlFetchApp.fetch(cfg.apiBase + '/v1/payments/' + encodeURIComponent(paymentId), {
    method: 'get',
    headers: { Authorization: 'Bearer ' + cfg.accessToken },
    muteHttpExceptions: true
  });
  const data = JSON.parse(res.getContentText() || '{}');
  if (res.getResponseCode() >= 300) {
    return json_({ ok:false, message:'Mercado Pago no pudo consultar el pago: ' + res.getContentText() });
  }

  const status = String(data.status || '').toLowerCase();
  const externalReference = String(data.external_reference || '').replace(/[^A-Za-z0-9]/g, '');
  if (externalReference !== code || String(data.currency_id) !== String(order.data.moneda) || Math.round(Number(data.transaction_amount)*100) !== Math.round(Number(order.data.montoComisionado)*100)) {
    return json_({ ok:false, message:'El pago de Mercado Pago no coincide con el código interno de la orden.' });
  }

  if (status === 'approved') {
    if(String(order.data.estadoPago).toLowerCase()==='pagado')return json_({ok:true,message:'Pago ya registrado.'});
    markOrderPaidMercadoPago_(code, paymentId, data.status || 'approved');
    sendMercadoPagoPaidEmail_(order.data, paymentId, data.status || 'approved');
    return json_({ ok:true, message:'Pago confirmado correctamente. La orden fue marcada como Pagada.', status:data.status || 'approved', paymentId:paymentId });
  }

  updateOrderMercadoPagoStatus_(code, paymentId, data.status || status);
  return json_({ ok:false, message:'El pago no quedó aprobado. Estado Mercado Pago: ' + (data.status || status), status:data.status || status });
}

function mercadoPagoWebhook_(event) {
  // Apps Script no es ideal para validar headers de webhooks. Se deja como registro informativo.
  return json_({ ok:true, message:'Webhook Mercado Pago recibido. Usa confirmMercadoPagoPayment para confirmar pagos desde el retorno.', topic:event && event.type ? event.type : '' });
}

function markOrderPaidMercadoPago_(code, paymentId, status) {
  const order = findOrderByCode_(code);
  if (!order) return;
  setCellByHeader_(order.sheet, order.row, order.headers, 'estadoPago', 'Pagado');
  setCellByHeader_(order.sheet, order.row, order.headers, 'mercadoPagoPaymentId', paymentId);
  setCellByHeader_(order.sheet, order.row, order.headers, 'mercadoPagoStatus', status || 'approved');
  setCellByHeader_(order.sheet, order.row, order.headers, 'fechaPagoMercadoPago', new Date());
}

function updateOrderMercadoPagoStatus_(code, paymentId, status) {
  const order = findOrderByCode_(code);
  if (!order) return;
  setCellByHeader_(order.sheet, order.row, order.headers, 'mercadoPagoPaymentId', paymentId);
  setCellByHeader_(order.sheet, order.row, order.headers, 'mercadoPagoStatus', status || '');
}

function sendMercadoPagoPaidEmail_(orderData, paymentId, status) { agencySendPaid_(orderData); }



function parseJsonSafe_(value, fallback) {
  try {
    if (value === null || value === undefined || value === '') return fallback;
    if (typeof value === 'object') return value;
    return JSON.parse(String(value));
  } catch (err) {
    return fallback;
  }
}

function setupAgencySheets_() {
  // Ejecuta esta función una vez desde el editor de Apps Script.
  // También se ejecuta automáticamente al registrar una agencia.
  getSheet_(SHEET_AGENCIES, AGENCY_HEADERS);
  getSheet_(SHEET_ORDERS, ORDER_HEADERS);
  getSheet_(SHEET_PAYMENTS, PAYMENT_HEADERS);
  return 'Hojas y columnas verificadas correctamente.';
}

function setupAgencySheets() {
 b2bAdminRequire_();
  // Alias visible en el selector de funciones de Apps Script.
  return setupAgencySheets_();
}

function normalizeFullPhone_(phoneCode, phoneNumber, fallback) {
  const code = String(phoneCode || '').replace(/[^0-9]/g, '').trim();
  const number = String(phoneNumber || '').replace(/[^0-9]/g, '').trim();
  if (code && number) return "'" + '+' + code + ' ' + number;
  if (number) return "'" + number;
  const raw = String(fallback || '').replace(/^'+/, '').trim();
  return raw ? phoneForSheet_(raw) : '';
}

function cleanComparable_(value) {
  return String(value || '')
    .replace(/^'/, '')
    .replace(/[^A-Za-z0-9]/g, '')
    .trim()
    .toLowerCase();
}

function findAgencyDuplicate_(sheet, data) {
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return { found:false };
  const headers = values[0].map(String);

  const emailColumns = ['correo','accessEmail'];
  const docColumns = ['numeroDocumento','documentNumber'];
  const taxColumns = ['numeroFiscal','taxIdNumber'];

  const targetEmail = String(data.email || '').trim().toLowerCase();
  const targetDoc = cleanComparable_(data.documentNumber);
  const targetTax = cleanComparable_(data.taxIdNumber);

  for (let i = 1; i < values.length; i++) {
    for (const col of emailColumns) {
      const idx = headers.indexOf(col);
      if (idx >= 0 && targetEmail) {
        const rowEmail = String(values[i][idx] || '').replace(/^'/, '').trim().toLowerCase();
        if (rowEmail && rowEmail === targetEmail) {
          return { found:true, message:'Ya existe una agencia registrada con ese correo.' };
        }
      }
    }

    for (const col of docColumns) {
      const idx = headers.indexOf(col);
      if (idx >= 0 && targetDoc) {
        const rowDoc = cleanComparable_(values[i][idx]);
        if (rowDoc && rowDoc === targetDoc) {
          return { found:true, message:'Ya existe una agencia registrada con ese número de documento.' };
        }
      }
    }

    for (const col of taxColumns) {
      const idx = headers.indexOf(col);
      if (idx >= 0 && targetTax) {
        const rowTax = cleanComparable_(values[i][idx]);
        if (rowTax && rowTax === targetTax) {
          return { found:true, message:'Ya existe una agencia registrada con ese número fiscal.' };
        }
      }
    }
  }

  return { found:false };
}

function findAgencyRow_(sheet, email, agencyId) {
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return { row:-1, data:null };
  const headers = values[0].map(String);
  const emailIndex = headers.indexOf('correo');
  const agencyIndex = headers.indexOf('id');
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const normalizedAgency = String(agencyId || '').trim();
  for (let i=1; i<values.length; i++) {
    const rowEmail = emailIndex >= 0 ? String(values[i][emailIndex] || '').replace(/^'/,'').trim().toLowerCase() : '';
    const rowAgency = agencyIndex >= 0 ? String(values[i][agencyIndex] || '').replace(/^'/,'').trim() : '';
    if ((normalizedEmail && rowEmail === normalizedEmail) || (normalizedAgency && rowAgency === normalizedAgency)) {
      const data = {};
      headers.forEach(function(h, idx){ data[h] = values[i][idx]; });
      return { row:i+1, data:data };
    }
  }
  return { row:-1, data:null };
}

function sheetSafeValue_(headerName, value) {
  if (value === null || value === undefined) return '';
  const textHeaders = ['celular','numeroFiscal','numeroDocumento','correo','web','phoneCode','phoneNumber','fullPhone','taxIdNumber','documentNumber','accessEmail','website'];
  if (textHeaders.indexOf(headerName) >= 0) {
    const raw = String(value).trim();
    // Evita que Google Sheets interprete teléfonos con + como fórmulas y muestre #ERROR!.
    // Solo se antepone apóstrofe cuando el valor empieza con un carácter de fórmula.
    if (/^[+=@-]/.test(raw)) return "'" + raw;
    return raw;
  }
  return typeof value==='string'&&/^[=+@-]/.test(value)?"'"+value:value;
}

function setCellByHeader_(sheet, row, headers, headerName, value) {
  const idx = headers.indexOf(headerName);
  if (idx >= 0) {
    const range = sheet.getRange(row, idx + 1);
    if (['celular','numeroFiscal','numeroDocumento','correo','web','phoneCode','phoneNumber','fullPhone','taxIdNumber','documentNumber','accessEmail','website'].indexOf(headerName) >= 0) range.setNumberFormat('@');
    range.setValue(sheetSafeValue_(headerName, value));
  }
}

function sendOrderEmail_(order) {
  agencySendOrderMessage_(order.account.email,order.account.companyName,order.code,order.items,order.currency,order.total,order.paymentDueAt,false,order.paymentMethod);
}
function formatDateEmail_(iso) {
  if (!iso) return '';
  const parts = String(iso).slice(0,10).split('-');
  if (parts.length !== 3) return iso;
  return parts[2] + '/' + parts[1] + '/' + parts[0];
}
function formatDateTimeEmail_(iso) {
  if (!iso) return '';
  return Utilities.formatDate(new Date(iso), Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm');
}
function moneyEmail_(amount, currency) {
  const n = Number(amount || 0).toFixed(2);
  return currency === 'USD' ? 'USD ' + n : 'S/ ' + n;
}

function sendVerificationEmail_(email,agencyName,token){
 const url=PORTAL_BASE_URL+'/verificar.html?token='+encodeURIComponent(token);
 const body='<p>Estimada agencia '+escapeHtml_(agencyName)+',</p><p>Hemos recibido tu registro en el portal de agencias de My Cusco Trip. Confirma tu correo para que nuestro equipo pueda revisar y aprobar tu acceso.</p>'+agencyMailButton_(url,'Verificar correo')+'<p style="font-size:13px;color:#63776a">Si no solicitaste el registro, puedes ignorar este mensaje.</p>';
 agencyMail_({to:email,subject:'Registro de agencia | Verifica tu correo',body:'Confirma tu registro: '+url,htmlBody:agencyMailFrame_('Registro recibido',body),replyTo:SUPPORT_EMAIL});
}

function phoneForSheet_(value) {
  const clean = String(value || '').replace(/^'+/, '').replace(/^\+/, '').trim();
  return clean ? "'" + clean : '';
}

function validateConfig_() {
  getSpreadsheet_();
}

function validatePassword_(password) {
  if (!password || password.length < 8) return 'La contraseña debe tener mínimo 8 caracteres.';
  if (!/[A-Za-zÁÉÍÓÚáéíóúÑñ]/.test(password)) return 'La contraseña debe incluir al menos una letra.';
  if (!/\d/.test(password)) return 'La contraseña debe incluir al menos un número.';
  if (!/[^A-Za-zÁÉÍÓÚáéíóúÑñ0-9]/.test(password)) return 'La contraseña debe incluir al menos un carácter especial.';
  return '';
}

function parseBody_(e) {
  if (!e || !e.postData || !e.postData.contents) return {};
  return JSON.parse(e.postData.contents);
}

function getSpreadsheet_() {
  if (SPREADSHEET_ID && String(SPREADSHEET_ID).trim() !== '' && SPREADSHEET_ID !== 'PEGA_AQUI_EL_ID_DE_TU_GOOGLE_SHEET') {
    return SpreadsheetApp.openById(SPREADSHEET_ID);
  }
  const active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) return active;
  throw new Error('No se encontró la hoja de cálculo. Pega el ID real en SPREADSHEET_ID.');
}

function getSheet_(name, headers) {
  const ss = getSpreadsheet_();
  let sheet = ss.getSheetByName(name);
  if (!sheet) sheet = ss.insertSheet(name);
  ensureHeaders_(sheet, headers);
  return sheet;
}

function ensureHeaders_(sheet, requiredHeaders) {
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(requiredHeaders);
    return;
  }
  const current = sheet.getRange(1, 1, 1, Math.max(sheet.getLastColumn(), 1)).getValues()[0].map(String);
  const missing = requiredHeaders.filter(function(h){ return current.indexOf(h) === -1; });
  if (missing.length) {
    sheet.getRange(1, current.length + 1, 1, missing.length).setValues([missing]);
  }
}

function appendObjectRow_(sheet, obj) {
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(String);
  const row = headers.map(function(h){ return sheetSafeValue_(h, obj[h] !== undefined ? obj[h] : ''); });
  sheet.appendRow(row);
}

function findRowByEmail_(sheet, email) {
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return { row:-1, data:null };
  const headers = values[0].map(String);
  const emailIndex = headers.indexOf('correo');
  if (emailIndex < 0) return { row:-1, data:null };
  for (let i=1; i<values.length; i++) {
    if (String(values[i][emailIndex] || '').replace(/^'/,'').trim().toLowerCase() === email) {
      const data = {};
      headers.forEach(function(h, idx){ data[h] = values[i][idx]; });
      return { row:i+1, data:data };
    }
  }
  return { row:-1, data:null };
}

function sha256_(text) {
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, text, Utilities.Charset.UTF_8);
  return bytes.map(function(b){ const v=(b<0?b+256:b).toString(16); return v.length===1?'0'+v:v; }).join('');
}

function escapeHtml_(str) {
  return String(str || '').replace(/[&<>"']/g, function(c){ return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]; });
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function html_(content) {
  return HtmlService.createHtmlOutput('<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>My Cusco Trip</title></head><body style="font-family:Arial,sans-serif;background:#edf3ef;color:#20352b;padding:30px"><div style="max-width:620px;margin:auto;background:#fff;border-radius:18px;padding:26px;box-shadow:0 12px 34px rgba(10,58,38,.12)">' + content + '</div></body></html>');
}

// V9: migración coordinada. No agregar este archivo junto a V8: sustituirlo.
const AGENCY_PRICE_CATALOG = [{"id":"bienvenida-ancestral-cusco","name":"Bienvenida Ancestral Cusco","pricePEN":20,"currency":"PEN","schedules":["09:00","10:00","11:00","12:00","13:00","14:00","15:00","16:00"]},{"id":"city-tour-cusco","name":"City Tour Cusco y centros arqueológicos","pricePEN":20,"currency":"PEN","schedules":["09:00","10:00","13:00","14:00"],"entryTickets":[{"id":"boleto-turistico-parcial-city","name":"Boleto turístico parcial","pricePEN":70,"note":"Peruanos S/ 40; otras nacionalidades S/ 70.","name_en":"Partial tourist ticket","note_en":"Peruvian S/ 40; other nationalities S/ 70.","peruvianPEN":40},{"id":"coricancha","name":"Ingreso al Coricancha","pricePEN":15,"note":"Tarifa por adulto.","name_en":"Coricancha entrance","note_en":"Adult rate."}]},{"id":"valle-sagrado-full-day","name":"Valle Sagrado Full Day","pricePEN":40,"currency":"PEN","schedules":["08:00"],"entryTickets":[{"id":"boleto-turistico-parcial-c2","name":"Boleto turístico parcial · Circuito III","pricePEN":70,"note":"Peruanos S/ 40; otras nacionalidades S/ 70.","name_en":"Partial tourist ticket · Circuit III","note_en":"Peruvian S/ 40; other nationalities S/ 70.","peruvianPEN":40},{"id":"almuerzo-buffet","name":"Almuerzo buffet","name_en":"Buffet lunch","pricePEN":20,"kind":"service"}]},{"id":"valle-sagrado-conexion-machu-picchu","name":"Valle Sagrado conexión a Machu Picchu","pricePEN":40,"currency":"PEN","schedules":["08:00"],"entryTickets":[{"id":"boleto-turistico-parcial-c2","name":"Boleto turístico parcial · Circuito III","pricePEN":70,"note":"Peruanos S/ 40; otras nacionalidades S/ 70.","name_en":"Partial tourist ticket · Circuit III","note_en":"Peruvian S/ 40; other nationalities S/ 70.","peruvianPEN":40},{"id":"almuerzo-buffet","name":"Almuerzo buffet","name_en":"Buffet lunch","pricePEN":20,"kind":"service"}]},{"id":"valle-sagrado-vip-full-day","name":"Valle Sagrado VIP Full Day","pricePEN":40,"currency":"PEN","schedules":["07:00"],"entryTickets":[{"id":"boleto-turistico-parcial-c2","name":"Boleto turístico parcial · Circuito III","pricePEN":70,"note":"Peruanos S/ 40; otras nacionalidades S/ 70.","name_en":"Partial tourist ticket · Circuit III","note_en":"Peruvian S/ 40; other nationalities S/ 70.","peruvianPEN":40},{"id":"maras","name":"Ingreso a Salineras de Maras","pricePEN":20,"note":"Referencia extranjero; peruano S/ 15.","name_en":"Maras Salt Mines entrance","note_en":"Foreigner reference rate; Peruvian S/ 15.","peruvianPEN":15},{"id":"almuerzo-buffet","name":"Almuerzo buffet","name_en":"Buffet lunch","pricePEN":20,"kind":"service"}]},{"id":"valle-sagrado-vip-conexion","name":"Valle Sagrado VIP conexión a Machu Picchu","pricePEN":40,"currency":"PEN","schedules":["07:00"],"entryTickets":[{"id":"boleto-turistico-parcial-c2","name":"Boleto turístico parcial · Circuito III","pricePEN":70,"note":"Peruanos S/ 40; otras nacionalidades S/ 70.","name_en":"Partial tourist ticket · Circuit III","note_en":"Peruvian S/ 40; other nationalities S/ 70.","peruvianPEN":40},{"id":"maras","name":"Ingreso a Salineras de Maras","pricePEN":20,"note":"Referencia extranjero; peruano S/ 15.","name_en":"Maras Salt Mines entrance","note_en":"Foreigner reference rate; Peruvian S/ 15.","peruvianPEN":15},{"id":"almuerzo-buffet","name":"Almuerzo buffet","name_en":"Buffet lunch","pricePEN":20,"kind":"service"}]},{"id":"maras-moray","name":"Maras y Moray","pricePEN":40,"currency":"PEN","schedules":["08:30"],"entryTickets":[{"id":"maras","name":"Ingreso a Salineras de Maras","pricePEN":20,"note":"Referencia extranjero; peruano S/ 15.","name_en":"Maras Salt Mines entrance","note_en":"Foreigner reference rate; Peruvian S/ 15.","peruvianPEN":15},{"id":"moray-boleto","name":"Boleto turístico para Moray","pricePEN":70,"note":"Peruanos S/ 40; otras nacionalidades S/ 70.","name_en":"Tourist ticket for Moray","note_en":"Peruvian S/ 40; other nationalities S/ 70.","peruvianPEN":40}]},{"id":"valle-sur-cusco","name":"Valle Sur Cusco","pricePEN":40,"currency":"PEN","schedules":["09:00"],"entryTickets":[{"id":"valle-sur-ticket","name":"Boleto turístico Valle Sur","pricePEN":70,"note":"Peruanos S/ 40; otras nacionalidades S/ 70.","name_en":"South Valley tourist ticket","note_en":"Peruvian S/ 40; other nationalities S/ 70.","peruvianPEN":40},{"id":"andahuaylillas-capilla","name":"Capilla de Andahuaylillas","pricePEN":20,"name_en":"Andahuaylillas Chapel"}]},{"id":"montana-colores","name":"Montaña de Colores","pricePEN":60,"currency":"PEN","schedules":["04:30"],"entryTickets":[{"id":"ingreso-vinicunca","name":"Ingreso a Montaña de Colores","pricePEN":25,"note":"Referencia extranjero; peruano S/ 20.","name_en":"Rainbow Mountain entrance","note_en":"Foreigner reference rate; Peruvian S/ 20.","peruvianPEN":20}]},{"id":"laguna-humantay","name":"Laguna Humantay","pricePEN":65,"currency":"PEN","schedules":["04:30"],"entryTickets":[{"id":"ingreso-humantay","name":"Ingreso a Laguna Humantay","pricePEN":25,"note":"Referencia extranjero; peruano S/ 20.","name_en":"Humantay Lake entrance","note_en":"Foreigner reference rate; Peruvian S/ 20.","peruvianPEN":20}]},{"id":"siete-lagunas-ausangate","name":"Siete Lagunas de Ausangate","pricePEN":125,"currency":"PEN","schedules":["04:00"],"entryTickets":[{"id":"ingreso-siete-lagunas","name":"Ingreso a Siete Lagunas de Ausangate","name_en":"Seven Lakes of Ausangate entrance","pricePEN":25,"peruvianPEN":20}]},{"id":"guiado-machu-picchu-circuito-2","name":"Guiado en grupo Machu Picchu Circuito 2","pricePEN":35,"currency":"PEN","priceUnit":"por persona","schedules":["09:10","11:00"],"pricingMode":"guide-group-es","languageOnly":"Español"},{"id":"guiado-machu-picchu-privado","name":"Guiado privado Machu Picchu Circuito 1, 2 o 3","pricePEN":195,"currency":"PEN","priceUnit":"por grupo de 1 a 6","schedules":["A coordinar"],"pricingMode":"private","groupPEN":195,"groupCapacity":6,"extraPEN":35,"maxPax":15},{"id":"machu-picchu-full-day-extranjero","name":"Machu Picchu Full Day para extranjeros","pricePEN":795.8,"currency":"PEN","schedules":["04:00 Cusco / 06:40 tren"],"minLeadDays":4},{"id":"machu-picchu-overnight-extranjero","name":"Machu Picchu Overnight para extranjeros","pricePEN":899,"currency":"PEN","schedules":["04:00 Cusco / 06:40 tren","16:36 tren desde Ollantaytambo"],"minPax":2,"minLeadDays":4},{"id":"machu-picchu-full-day-peruano","name":"Machu Picchu Full Day para peruanos","pricePEN":200,"currency":"PEN","schedules":["A coordinar según tren local"],"minLeadDays":4,"peruOnly":true},{"id":"machu-picchu-overnight-peruano","name":"Machu Picchu Overnight para peruanos","pricePEN":265,"currency":"PEN","schedules":["A coordinar según tren local"],"minPax":2,"minLeadDays":4,"peruOnly":true},{"id":"boleto-turistico-general","name":"Boleto Turístico General Cusco","pricePEN":130,"peruvianPEN":70,"currency":"PEN","priceUnit":"por persona","schedules":["A coordinar"],"pricingMode":"general-ticket","noStartTime":true}];
const AGENCY_PRICE_CATALOG_V121 = [{"id":"bienvenida-ancestral-cusco","name":"Bienvenida Ancestral Cusco","pricePEN":20,"currency":"PEN","schedules":["09:00","10:00","11:00","12:00","13:00","14:00","15:00","16:00"]},{"id":"city-tour-cusco","name":"City Tour Cusco y centros arqueológicos","pricePEN":20,"currency":"PEN","schedules":["09:00","10:00","13:00","14:00"],"entryTickets":[{"id":"boleto-turistico-parcial-city","name":"Boleto turístico parcial","pricePEN":70,"note":"Peruanos S/ 40; otras nacionalidades S/ 70.","name_en":"Partial tourist ticket","note_en":"Peruvian S/ 40; other nationalities S/ 70.","peruvianPEN":40},{"id":"coricancha","name":"Ingreso al Coricancha","pricePEN":15,"note":"Tarifa por adulto.","name_en":"Coricancha entrance","note_en":"Adult rate."}]},{"id":"valle-sagrado-full-day","name":"Valle Sagrado Full Day","pricePEN":40,"currency":"PEN","schedules":["08:00"],"entryTickets":[{"id":"boleto-turistico-parcial-c2","name":"Boleto turístico parcial circuito 2","pricePEN":70,"note":"Peruanos S/ 40; otras nacionalidades S/ 70.","name_en":"Partial tourist ticket circuit 2","note_en":"Peruvian S/ 40; other nationalities S/ 70.","peruvianPEN":40},{"id":"almuerzo-buffet","name":"Almuerzo buffet","name_en":"Buffet lunch","pricePEN":20,"kind":"service"}]},{"id":"valle-sagrado-conexion-machu-picchu","name":"Valle Sagrado conexión a Machu Picchu","pricePEN":40,"currency":"PEN","schedules":["08:00"],"entryTickets":[{"id":"boleto-turistico-parcial-c2","name":"Boleto turístico parcial circuito 2","pricePEN":70,"note":"Peruanos S/ 40; otras nacionalidades S/ 70.","name_en":"Partial tourist ticket circuit 2","note_en":"Peruvian S/ 40; other nationalities S/ 70.","peruvianPEN":40},{"id":"almuerzo-buffet","name":"Almuerzo buffet","name_en":"Buffet lunch","pricePEN":20,"kind":"service"}]},{"id":"valle-sagrado-vip-full-day","name":"Valle Sagrado VIP Full Day","pricePEN":40,"currency":"PEN","schedules":["07:00"],"entryTickets":[{"id":"boleto-turistico-parcial-c2","name":"Boleto turístico parcial circuito 2","pricePEN":70,"note":"Peruanos S/ 40; otras nacionalidades S/ 70.","name_en":"Partial tourist ticket circuit 2","note_en":"Peruvian S/ 40; other nationalities S/ 70.","peruvianPEN":40},{"id":"maras","name":"Ingreso a Salineras de Maras","pricePEN":20,"note":"Referencia extranjero; peruano S/ 15.","name_en":"Maras Salt Mines entrance","note_en":"Foreigner reference rate; Peruvian S/ 15.","peruvianPEN":15},{"id":"almuerzo-buffet","name":"Almuerzo buffet","name_en":"Buffet lunch","pricePEN":20,"kind":"service"}]},{"id":"valle-sagrado-vip-conexion","name":"Valle Sagrado VIP conexión a Machu Picchu","pricePEN":40,"currency":"PEN","schedules":["07:00"],"entryTickets":[{"id":"boleto-turistico-parcial-c2","name":"Boleto turístico parcial circuito 2","pricePEN":70,"note":"Peruanos S/ 40; otras nacionalidades S/ 70.","name_en":"Partial tourist ticket circuit 2","note_en":"Peruvian S/ 40; other nationalities S/ 70.","peruvianPEN":40},{"id":"maras","name":"Ingreso a Salineras de Maras","pricePEN":20,"note":"Referencia extranjero; peruano S/ 15.","name_en":"Maras Salt Mines entrance","note_en":"Foreigner reference rate; Peruvian S/ 15.","peruvianPEN":15},{"id":"almuerzo-buffet","name":"Almuerzo buffet","name_en":"Buffet lunch","pricePEN":20,"kind":"service"}]},{"id":"maras-moray","name":"Maras y Moray","pricePEN":40,"currency":"PEN","schedules":["08:30"],"entryTickets":[{"id":"maras","name":"Ingreso a Salineras de Maras","pricePEN":20,"note":"Referencia extranjero; peruano S/ 15.","name_en":"Maras Salt Mines entrance","note_en":"Foreigner reference rate; Peruvian S/ 15.","peruvianPEN":15},{"id":"moray-boleto","name":"Boleto turístico para Moray","pricePEN":70,"note":"Peruanos S/ 40; otras nacionalidades S/ 70.","name_en":"Tourist ticket for Moray","note_en":"Peruvian S/ 40; other nationalities S/ 70.","peruvianPEN":40}]},{"id":"valle-sur-cusco","name":"Valle Sur Cusco","pricePEN":40,"currency":"PEN","schedules":["09:00"],"entryTickets":[{"id":"valle-sur-ticket","name":"Boleto turístico Valle Sur","pricePEN":70,"note":"Peruanos S/ 40; otras nacionalidades S/ 70.","name_en":"South Valley tourist ticket","note_en":"Peruvian S/ 40; other nationalities S/ 70.","peruvianPEN":40},{"id":"andahuaylillas-capilla","name":"Capilla de Andahuaylillas","pricePEN":20,"name_en":"Andahuaylillas Chapel"}]},{"id":"montana-colores","name":"Montaña de Colores","pricePEN":60,"currency":"PEN","schedules":["04:30"],"entryTickets":[{"id":"ingreso-vinicunca","name":"Ingreso a Montaña de Colores","pricePEN":25,"note":"Referencia extranjero; peruano S/ 20.","name_en":"Rainbow Mountain entrance","note_en":"Foreigner reference rate; Peruvian S/ 20.","peruvianPEN":20}]},{"id":"laguna-humantay","name":"Laguna Humantay","pricePEN":65,"currency":"PEN","schedules":["04:30"],"entryTickets":[{"id":"ingreso-humantay","name":"Ingreso a Laguna Humantay","pricePEN":25,"peruvianPEN":20,"note":"Referencia extranjero; peruano S/ 20.","name_en":"Humantay Lake entrance","note_en":"Foreigner reference rate; Peruvian S/ 20."}]},{"id":"siete-lagunas-ausangate","name":"Siete Lagunas de Ausangate","pricePEN":125,"currency":"PEN","schedules":["04:00"]},{"id":"guiado-machu-picchu-circuito-2","name":"Guiado Machu Picchu Circuito 2","pricePEN":35,"currency":"PEN","priceUnit":"por persona en español","schedules":["09:00","10:00","11:00"],"pricingMode":"guide2","groupPEN":195,"groupCapacity":6,"extraPEN":35},{"id":"guiado-machu-picchu-privado","name":"Guiado privado Machu Picchu Circuitos 1 o 3","pricePEN":195,"currency":"PEN","priceUnit":"por grupo","schedules":["A coordinar"],"pricingMode":"private","groupPEN":195,"groupCapacity":6,"maxPax":10},{"id":"machu-picchu-full-day-extranjero","name":"Machu Picchu Full Day para extranjeros","pricePEN":795.8,"currency":"PEN","schedules":["Según tren confirmado"],"minLeadDays":4},{"id":"machu-picchu-overnight-extranjero","name":"Machu Picchu Overnight para extranjeros","pricePEN":899,"currency":"PEN","schedules":["Según tren confirmado"],"minPax":2,"minLeadDays":4},{"id":"machu-picchu-full-day-peruano","name":"Machu Picchu Full Day para peruanos","pricePEN":200,"currency":"PEN","schedules":["Según tren confirmado"],"minLeadDays":4,"peruOnly":true},{"id":"machu-picchu-overnight-peruano","name":"Machu Picchu Overnight para peruanos","pricePEN":265,"currency":"PEN","schedules":["Según tren confirmado"],"minPax":2,"minLeadDays":4,"peruOnly":true},{"id":"boleto-turistico-general","name":"Boleto Turístico General Cusco","pricePEN":130,"peruvianPEN":70,"currency":"PEN","priceUnit":"por persona","schedules":["A coordinar"],"pricingMode":"general-ticket"}];
const AGENCY_EXCHANGE_RATE = 3.38;
function agencyIssueSession_(data){
  const token=Utilities.getUuid()+Utilities.getUuid();
  const identity={agencyId:String(data.id),email:String(data.correo||data.accessEmail).toLowerCase(),companyName:String(data.nombreComercial||data.tradeName||data.razonSocial||''),country:String(data.pais||data.country||'')};
  CacheService.getScriptCache().put('agency-session:'+token,JSON.stringify(identity),21600);return token;
}
function agencySession_(token){
  if(!token||!/^[a-f0-9-]{72}$/i.test(String(token)))return null;
  const raw=CacheService.getScriptCache().get('agency-session:'+token);if(!raw)return null;
  const id=JSON.parse(raw);const found=findRowByEmail_(getSheet_(SHEET_AGENCIES,AGENCY_HEADERS),id.email);
  if(found.row<1||String(found.data.id)!==id.agencyId||!['aprobado','activo'].includes(String(found.data.estado).toLowerCase())||!['sí','si','yes'].includes(String(found.data.emailVerificado).toLowerCase()))return null;
  id.country=String(found.data.country||found.data.pais||'');return id;
}
function agencyGoogleLogin_(credential){
  const clientId=PropertiesService.getScriptProperties().getProperty('AGENCY_GOOGLE_CLIENT_ID');
  if(!clientId||!credential||String(credential).length>10000)return json_({ok:false,message:'Acceso Google no configurado.'});
  const response=UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token='+encodeURIComponent(credential),{muteHttpExceptions:true});
  if(response.getResponseCode()!==200)return json_({ok:false,message:'No se pudo verificar Google.'});
  const g=JSON.parse(response.getContentText());
  if(g.aud!==clientId||!['accounts.google.com','https://accounts.google.com'].includes(g.iss)||String(g.email_verified)!=='true'||Number(g.exp)*1000<=Date.now()||!g.sub)return json_({ok:false,message:'Identidad Google no válida.'});
  const found=findRowByEmail_(getSheet_(SHEET_AGENCIES,AGENCY_HEADERS),String(g.email||'').toLowerCase());const d=found.data||{};
  if(found.row<1||!['aprobado','activo'].includes(String(d.estado).toLowerCase())||!['sí','si','yes'].includes(String(d.emailVerificado).toLowerCase()))return json_({ok:false,message:'Registra y verifica primero una agencia aprobada con ese correo.'});
  return json_({ok:true,sessionToken:agencyIssueSession_(d),agency:{id:d.id,correo:d.correo,nombreComercial:d.nombreComercial,razonSocial:d.razonSocial,representanteNombres:d.representanteNombres,pais:d.pais,estado:d.estado}});
}
function agencyCreateOrderSafe_(order){
  const lock=LockService.getScriptLock();lock.waitLock(20000);
  try{
    if(!/^[A-Z0-9]{8,30}$/.test(String(order.code))||!Array.isArray(order.items)||!order.items.length||order.items.length>50)throw Error('Orden inválida.');
    const existing=findOrderByCode_(order.code);if(existing){if(String(existing.data.agenciaId)===String(order.account.agencyId))return json_({ok:true,emailSent:!!existing.data.correoOrdenEnviado&&(existing.data.metodoPago!=='transfer'||!!agencyBankText_(existing.data.moneda)),code:order.code,order:{code:order.code,currency:existing.data.moneda,exchangeRate:Number(existing.data.tipoCambio),subtotal:Number(existing.data.subtotalNeto),total:Number(existing.data.montoComisionado),fee:Number(existing.data.comisionPaypalBanco),paymentMethod:existing.data.metodoPago,paymentDueAt:existing.data.fechaVencimientoPago,items:agencyClientItems_(parseJsonSafe_(existing.data.serviciosJson,[]))}});throw Error('Código de orden en uso.');}
    if(!['PEN','USD'].includes(order.currency))throw Error('Moneda inválida.');
    const pe=agencyIsPE_(order.account.country);const cur=String(order.currency);const method=String(order.paymentMethod||'');if(!(pe?(cur==='PEN'?['transfer','mercadopago']:cur==='USD'?['transfer','paypal']:[]):cur==='USD'?['paypal']:[]).includes(method))throw Error('Modalidad o moneda no permitida para la agencia.');if(method==='transfer'&&!agencyTransferWindow_(Date.now()).available)throw Error('Transferencia coordinada disponible de 06:00 a 20:00 (hora de Perú). Selecciona pago online.');if(method==='transfer'&&!agencyBankText_(cur))throw Error('La cuenta bancaria en esta moneda aún no está configurada. Contacta con agencias@mycuscotrip.com.');const fx=agencyFx_();const rate=fx.rate;if(Math.abs(Number(order.exchangeRate)-rate)>0.000001)throw Error('El tipo de cambio se actualizó. Recarga la página.');const conv=(p,u,c)=>cur==='PEN'?(c==='USD'&&u!=null?Number(u)*rate:Number(p||0)):(c==='USD'&&u!=null?Number(u):Number(p||0)/rate);
    const ids={},quotes=[],today=Utilities.formatDate(new Date(),'America/Lima','yyyy-MM-dd');
    order.items=order.items.map((i,index)=>{
      const s=AGENCY_PRICE_CATALOG.find(x=>x.id===i.serviceId),pax=Number(i.pax);
      if(!s||!Number.isInteger(pax)||pax<1||pax>50||!/^\d{4}-\d{2}-\d{2}$/.test(String(i.travelDate))||i.travelDate<MCTB2BPrice.earliest(today,s.minLeadDays||1)||!s.schedules.includes(i.serviceTime)||!i.id||ids[i.id])throw Error('Revisa fecha, horario y pasajeros.');
      ids[i.id]=true;const lead=agencyRequiredLead_(i.lead),passengers=agencyOptionalPassengers_(i.passengers,pax);if(!agencyValidBirth_(lead.birthDate)||passengers.length!==pax-1||passengers.some(p=>!['firstName','lastName','docType','docNumber','nationality'].every(k=>p[k])||!agencyValidBirth_(p.birthDate)))throw Error('Completa la fecha de nacimiento y datos de todos los pasajeros.');
      const tickets=(i.entryTickets||[]).map(t=>{const x=(s.entryTickets||[]).find(y=>y.id===t.id);if(!x)throw Error('Entrada inválida.');return {id:x.id,name:x.name,pricePEN:x.pricePEN,currency:'PEN',pax};});
      const pricing=MCTB2BPrice.quote(s,{pax,lead,passengers,entryTickets:tickets},pe,rate,true,cur);quotes.push(pricing);
      return {id:String(i.id),reservationCode:'R-'+order.code+'-'+String(index+1).padStart(2,'0'),reservationStatus:'Pendiente de pago',serviceId:s.id,serviceName:s.name,travelDate:i.travelDate,serviceTime:i.serviceTime,pax,unitPricePEN:s.pricePEN,serviceCurrency:'PEN',priceUnit:s.priceUnit,pricing,entryTickets:tickets,lead,passengers,pickupHotel:String(i.pickupHotel||'').slice(0,250),pickupAddress:String(i.pickupAddress||'').slice(0,350),pickupPoint:String(i.pickupPoint||'').slice(0,600),notes:String(i.notes||'').slice(0,500),pickupWindow:''};
    });
    const calculated=MCTB2BPrice.total(quotes,method,cur,pe),subtotal=calculated.net,total=calculated.total;
    if(Math.abs(Number(order.total)-total)>.02||!Number.isFinite(Number(order.total)))throw Error('Tarifas actualizadas. Recarga el catálogo antes de generar la orden.');
    order.subtotal=Number(subtotal.toFixed(2));order.total=total;order.fee=Number((total-subtotal).toFixed(2));order.exchangeRate=rate;order.status='Pendiente';order.paymentDueAt=agencyOrderDue_(Date.now(),method);return createOrder_({code:order.code,account:order.account,items:order.items,subtotal:order.subtotal,total:order.total,fee:order.fee,exchangeRate:rate,currency:cur,paymentMethod:method,displayCurrency:order.displayCurrency,fxDate:fx.date,status:'Pendiente',paymentDueAt:order.paymentDueAt});
  }finally{lock.releaseLock();}
}
function agencyValidBirth_(v){if(!/^\d{4}-\d{2}-\d{2}$/.test(v||''))return false;const d=new Date(v+'T00:00:00Z');return !isNaN(d)&&d.toISOString().slice(0,10)===v&&v>='1900-01-01'&&v<=Utilities.formatDate(new Date(),'America/Lima','yyyy-MM-dd');}
function agencyCleanLead_(p){p=p||{};const o={};['firstName','lastName','docType','docNumber','nationality','phone','language','birthDate','email','phoneCountry'].forEach(k=>o[k]=String(p[k]||'').trim().slice(0,150));if(o.language&&!['Español','Inglés'].includes(o.language))throw Error('Idioma inválido.');return o;}
function agencyCleanPassengers_(p,pax){return (Array.isArray(p)?p:[]).slice(0,pax-1).map(x=>{const a=agencyCleanLead_(x);return a;});}
function agencyUpdateReservation_(target,payload){
  const lock=LockService.getScriptLock();lock.waitLock(20000);try{
  target=findOrderByCode_(String(target.data.codigoOrden));const items=parseJsonSafe_(target.data.serviciosJson,[]);const i=items.find(x=>String(x.id)===String(payload.itemId));if(!i||i.travelDate<=Utilities.formatDate(new Date(),'America/Lima','yyyy-MM-dd')||!['pagado','pendiente'].includes(String(target.data.estadoPago).trim().toLowerCase())||(String(target.data.estadoPago).trim().toLowerCase()==='pendiente'&&new Date(target.data.fechaVencimientoPago).getTime()<Date.now()))throw Error('Reserva no editable.');
  const newLead=agencyRequiredLead_(payload.lead),newPassengers=agencyOptionalPassengers_(payload.passengers,i.pax);if(['12.0','12.1',MCTB2BPrice.version].includes(i.pricing?.version)){const historic=i.pricing.version!==MCTB2BPrice.version;const service=(historic?AGENCY_PRICE_CATALOG_V121:AGENCY_PRICE_CATALOG).find(s=>s.id===i.serviceId);if(!service)throw Error('Consulta al equipo de agencias para modificar esta reserva.');const revised=(historic?MCTB2BPriceV121:MCTB2BPrice).quote(service,{...i,lead:newLead,passengers:newPassengers},i.pricing.version==='12.0'?target.data.moneda==='PEN':!i.pricing.paypalIncluded,Number(target.data.tipoCambio),i.pricing.version==='12.0'?'legacy':true,target.data.moneda);if(JSON.stringify(revised.lines.map(l=>[l.id,l.qty,l.total]))!==JSON.stringify(i.pricing.lines.map(l=>[l.id,l.qty,l.total])))throw Error('El cambio modifica la tarifa de esta reserva. Contacta con agencias@mycuscotrip.com.');}i.lead=newLead;i.passengers=newPassengers;const oldPickup=[i.pickupHotel,i.pickupAddress].join('|');i.pickupHotel=String(payload.pickupHotel||'').slice(0,250);i.pickupAddress=String(payload.pickupAddress||'').slice(0,350);if(oldPickup!==[i.pickupHotel,i.pickupAddress].join('|'))i.pickupWindow='';i.pickupPoint=[i.pickupHotel,i.pickupAddress].filter(Boolean).join(' — ');i.notes=String(payload.notes||'').slice(0,500);
  setCellByHeader_(target.sheet,target.row,target.headers,'serviciosJson',JSON.stringify(items));setCellByHeader_(target.sheet,target.row,target.headers,'titularJson',JSON.stringify(items[0]?.lead||{}));setCellByHeader_(target.sheet,target.row,target.headers,'pasajerosJson',JSON.stringify(items.flatMap(x=>x.passengers||[])));return json_({ok:true});
  }finally{lock.releaseLock();}
}
function agencyBankText_(currency){return PropertiesService.getScriptProperties().getProperty('AGENCY_BANK_'+(currency==='USD'?'USD':'PEN'))||'';}

function agencyRequiredLead_(p){const o=agencyCleanLead_(p);if(!['firstName','lastName','docType','docNumber','nationality','phone','language'].every(k=>o[k])||o.phone.replace(/\D/g,'').length<7)throw Error('Completa los datos obligatorios del titular.');return o;}
function agencyOptionalPassengers_(p,pax){const list=agencyCleanPassengers_(p,pax);list.forEach(x=>{if([x.firstName,x.lastName,x.docNumber].some(Boolean)&&!['firstName','lastName','docType','docNumber','nationality'].every(k=>x[k]))throw Error('Completa los datos de cada pasajero ingresado.');});return list;}
function agencyMailButton_(url,label){return '<p style="text-align:center;margin:24px 0"><a href="'+escapeHtml_(url)+'" style="display:inline-block;background:#073322;color:#fff;border-radius:10px;padding:13px 24px;text-decoration:none;font-weight:bold">'+escapeHtml_(label)+'</a></p>';}
function agencyMailFrame_(title,body){
 const e=escapeHtml_;
 return '<div style="background:#f1f5f2;padding:16px 8px;font-family:Verdana,Arial,sans-serif;color:#333333;line-height:1.65;font-size:14px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;margin:auto;background:white;border:1px solid #dae6dd;border-radius:14px;font-family:Verdana,Arial,sans-serif;color:#333333"><tr><td align="center" style="background:#073322;padding:20px;border-radius:14px 14px 0 0"><img src="https://mycuscotrip.com/assets/img/logos/Logo1.png" alt="My Cusco Trip" width="170" style="display:block;width:170px;max-width:100%;height:auto;margin:auto"><div style="font-size:11px;color:#e8d9ad;letter-spacing:1px;margin-top:9px">PORTAL DE AGENCIAS</div></td></tr><tr><td style="padding:22px"><h2 style="font-size:21px;line-height:1.3;color:#073322;margin:0 0 18px;text-align:center">'+e(title)+'</h2>'+body+'</td></tr><tr><td align="center" style="padding:16px;background:#eef5ef;font-size:12px;color:#52685b;border-radius:0 0 14px 14px">My Cusco Trip · Atención a agencias<br><a style="color:#073322" href="mailto:'+SUPPORT_EMAIL+'">'+SUPPORT_EMAIL+'</a></td></tr></table></div>';
}
function agencyMailDate_(v){if(!v)return 'Fecha no registrada';const d=new Date(v);return isNaN(d.getTime())?'Fecha no registrada':Utilities.formatDate(d,'America/Lima','dd/MM/yyyy h:mm a')+' (hora de Perú)';}
function agencyMailTravelDate_(v){return /^\d{4}-\d{2}-\d{2}$/.test(String(v))?String(v).split('-').reverse().join('/'):String(v||'Por confirmar');}
function agencySendOrderMessage_(email,name,code,items,currency,total,due,paid,method,paidAt){
 const e=escapeHtml_,amount=e(moneyEmail_(total,currency)),bank=method==='transfer'?agencyBankText_(currency):'',allConfirmed=(items||[]).length>0&&(items||[]).every(i=>i.reservationStatus==='Confirmada');
 const title=paid?'Pago confirmado':'Orden de reserva';
 const top='<div style="text-align:center;margin-bottom:20px"><div style="font-size:12px;color:#63776a">CÓDIGO DE ORDEN</div><div style="border:1px dashed #a0b9a8;border-radius:10px;background:#f3f8f4;padding:10px;margin:6px auto;font-weight:bold;font-size:18px;overflow-wrap:anywhere">'+e(code)+'</div><div>Agencia: <strong>'+e(name)+'</strong></div><div style="display:inline-block;margin-top:10px;border-radius:9px;padding:9px 13px;background:'+(paid?'#e2f5e8;color:#19623a':'#fff2cc;color:#765200')+'"><strong>'+(paid?'Pago confirmado':'Pendiente de pago')+'</strong><br><span style="font-size:13px">'+(paid?'Confirmado: '+e(agencyMailDate_(paidAt)):'Vencimiento: '+e(agencyMailDate_(due)))+'</span></div></div>';
 const rows=(items||[]).map(i=>agencyMailServiceRows_(i,paid)).join('');
 let body=top+'<p>Estimada agencia '+e(name)+',</p><p>'+(paid?(allConfirmed?'Hemos confirmado tu pago y las reservas asociadas.':'Hemos validado tu pago. Las reservas están sujetas a confirmación operativa.'):'Se ha generado tu orden de servicios, pendiente de pago. Sigue las instrucciones que se indican a continuación. Los servicios están sujetos a disponibilidad.')+'</p><h3 style="font-size:16px;color:#073322">Detalles de la orden</h3>'+rows+'<table role="presentation" width="100%" style="background:#eaf4ed;border-radius:10px;padding:12px;font-weight:bold"><tr><td>'+(paid?'Total pagado':'Total de la orden')+'</td><td align="right">'+amount+'</td></tr></table>';
 if(!paid&&method==='transfer'){body+='<h3 style="font-size:16px;color:#073322;margin-top:22px">Instrucciones de pago</h3>'+(bank?'<p>Realiza la transferencia de <strong>'+amount+'</strong> a una de las cuentas indicadas:</p>'+agencyBankHTML_(bank)+'<p>Después del pago, responde a este correo adjuntando la constancia de transferencia. También puedes enviar la constancia desde tu aplicación bancaria a '+e(SUPPORT_EMAIL)+'. Indica el código <strong>'+e(code)+'</strong> en el mensaje o referencia de la transferencia.</p>':'<p>Contacta a '+e(SUPPORT_EMAIL)+' para solicitar los datos bancarios antes de realizar el pago.</p>');}
 else if(!paid)body+='<h3 style="font-size:16px;color:#073322">Instrucciones de pago</h3><p>Ingresa a Mis órdenes para realizar el pago online antes del vencimiento.</p>';
 body+=agencyMailButton_(PORTAL_BASE_URL+(paid?'/reservas.html':'/ordenes.html'),paid?'Consultar mis reservas':'Consultar mi orden');
 agencyMail_({to:email,subject:(paid?'Pago confirmado - ':'Orden generada - ')+code,body:title+' '+code+'. Total: '+moneyEmail_(total,currency)+'. '+(bank?'Cuentas: '+bank+'\nEnvía el comprobante a '+SUPPORT_EMAIL:'Consulta el portal de agencias.'),htmlBody:agencyMailFrame_(title,body),replyTo:SUPPORT_EMAIL});
}

function agencySendPaid_(d){const fresh=findOrderByCode_(String(d.codigoOrden));if(fresh)d=fresh.data;agencySendOrderMessage_(d.correoAgencia,d.agenciaNombre,d.codigoOrden,parseJsonSafe_(d.serviciosJson,[]),d.moneda,d.montoComisionado,d.fechaVencimientoPago,true,d.metodoPago,d.fechaPagoManual||d.fechaPagoMercadoPago||d.fechaPagoPaypal);}
// Ejecutar solo desde Apps Script, con el número de orden en Propiedades del script.
function agencyConfirmManualPayment(){
 b2bAdminRequire_();
 const props=PropertiesService.getScriptProperties();const code=props.getProperty('AGENCY_MANUAL_ORDER_CODE');if(!code)throw Error('Configura AGENCY_MANUAL_ORDER_CODE.');
 const lock=LockService.getScriptLock();lock.waitLock(20000);try{const t=findOrderByCode_(code);if(!t)throw Error('Orden no encontrada.');if(String(t.data.estadoPago).toLowerCase()!=='pagado'){setCellByHeader_(t.sheet,t.row,t.headers,'estadoPago','Pagado');setCellByHeader_(t.sheet,t.row,t.headers,'fechaPagoManual',new Date());}
 const items=parseJsonSafe_(t.data.serviciosJson,[]);items.forEach(i=>i.reservationStatus='Confirmada');setCellByHeader_(t.sheet,t.row,t.headers,'serviciosJson',JSON.stringify(items));t.data.serviciosJson=JSON.stringify(items);if(!t.data.correoConfirmacionEnviado){agencySendPaid_(t.data);setCellByHeader_(t.sheet,t.row,t.headers,'correoConfirmacionEnviado',new Date());}props.deleteProperty('AGENCY_MANUAL_ORDER_CODE');}finally{lock.releaseLock();}
}

// Recojo: editar exclusivamente desde Apps Script (no acción Web App).
// Configurar AGENCY_PICKUP_ORDER_CODE, AGENCY_PICKUP_ITEM_ID, AGENCY_PICKUP_WINDOW.
function agencySetPickupWindow(){
 b2bAdminRequire_();const p=PropertiesService.getScriptProperties();const code=p.getProperty('AGENCY_PICKUP_ORDER_CODE'),id=p.getProperty('AGENCY_PICKUP_ITEM_ID'),window=p.getProperty('AGENCY_PICKUP_WINDOW');if(!code||!id||!window)throw Error('Faltan propiedades de recojo');if(!/^([01]\\d|2[0-3]):[0-5]\\d - ([01]\\d|2[0-3]):[0-5]\\d$/.test(window))throw Error('Usa HH:mm - HH:mm');const lock=LockService.getScriptLock();lock.waitLock(20000);try{const t=findOrderByCode_(code);if(!t)throw Error('Orden no encontrada');const items=parseJsonSafe_(t.data.serviciosJson,[]);const i=items.find(x=>String(x.id)===id);if(!i)throw Error('Reserva no encontrada');i.pickupWindow=window;setCellByHeader_(t.sheet,t.row,t.headers,'serviciosJson',JSON.stringify(items));['AGENCY_PICKUP_ORDER_CODE','AGENCY_PICKUP_ITEM_ID','AGENCY_PICKUP_WINDOW'].forEach(k=>p.deleteProperty(k));}finally{lock.releaseLock();}}

// V10 — tipo de cambio oficial y reglas de cobro. No duplicar V9 en el mismo proyecto.
function agencyIsPE_(country){return ['PE','PERU','PERÚ'].includes(String(country||'').trim().toUpperCase());}
function agencyTotal_(net,method){if(net<=0)return 0;return method==='mercadopago'?Math.ceil((net+1)/(1-.03)*100-1e-8)/100:method==='paypal'?net:net;}
function agencyFx_(){
 const cache=CacheService.getScriptCache(),key='agency-fx-v12',cached=cache.get(key);if(cached)return JSON.parse(cached);
 const props=PropertiesService.getScriptProperties(),manual=Number(props.getProperty('AGENCY_FX_OVERRIDE')||0);
 if(manual>0){const out={rate:manual,date:Utilities.formatDate(new Date(),'America/Lima','yyyy-MM-dd'),source:'manual'};cache.put(key,JSON.stringify(out),300);return out;}
 const now=new Date(),end=Utilities.formatDate(now,'America/Lima','yyyy-MM-dd'),start=Utilities.formatDate(new Date(now.getTime()-10*86400000),'America/Lima','yyyy-MM-dd');
 const url='https://estadisticas.bcrp.gob.pe/estadisticas/series/api/PD04639PD-PD04640PD/json/'+start+'/'+end+'/esp';
 try{const response=UrlFetchApp.fetch(url,{muteHttpExceptions:true});if(response.getResponseCode()!==200)throw Error('BCRP no disponible');
 const periods=JSON.parse(response.getContentText()).periods||[];const last=periods.slice().reverse().find(x=>Number(x.values?.[0])>0&&Number(x.values?.[1])>0);if(!last)throw Error('Sin cotización');
 const buy=Number(last.values[0]),sell=Number(last.values[1]);const out={rate:Math.min(buy,sell),buy:buy,sell:sell,date:String(last.name),source:'BCRP-SBS'};cache.put(key,JSON.stringify(out),1800);return out;
 }catch(e){throw Error('Tipo de cambio no disponible. Intenta nuevamente o consulta a reservas.');}
}

// V10.2. Ejecutar una sola vez desde el editor con la cuenta operadora autorizada.
function agencyInstallManualPaymentTrigger(){
 b2bAdminRequire_();
 const ss=getSpreadsheet_();setupAgencySheets_();
 const existing=ScriptApp.getProjectTriggers().filter(t=>t.getHandlerFunction()==='agencyOnManualPaymentEdit'&&t.getTriggerSourceId()===ss.getId());
 if(!existing.length)ScriptApp.newTrigger('agencyOnManualPaymentEdit').forSpreadsheet(ss).onEdit().create();
 existing.slice(1).forEach(t=>ScriptApp.deleteTrigger(t));
 return 'Activador de confirmación manual instalado.';
}
// Solo cambios manuales directos en la columna estadoPago de la hoja Ordenes.
function agencyOnManualPaymentEdit(e){
 if(!e?.triggerUid)return;
 if(!e||!e.range||e.range.getNumRows()!==1||e.range.getNumColumns()!==1)return;
 const sh=e.range.getSheet();if(sh.getName()!==SHEET_ORDERS||e.range.getRow()<2||sh.getParent().getId()!==getSpreadsheet_().getId())return;
 const headers=sh.getRange(1,1,1,sh.getLastColumn()).getValues()[0].map(String);
 if(headers[e.range.getColumn()-1]!=='estadoPago'||String(e.value||'').trim().toLowerCase()!=='pagado')return;
 const lock=LockService.getScriptLock();lock.waitLock(20000);
 try{
  const row=e.range.getRow(),values=sh.getRange(row,1,1,headers.length).getValues()[0],d={};headers.forEach((h,i)=>d[h]=values[i]);
  if(String(d.estadoPago).trim().toLowerCase()!=='pagado'||String(d.metodoPago).trim().toLowerCase()!=='transfer'||!d.codigoOrden)return;
  const items=parseJsonSafe_(d.serviciosJson,[]);if(!Array.isArray(items)||!items.length)throw Error('Orden sin reservas. Revisar manualmente.');
  items.forEach(i=>i.reservationStatus='Confirmada');
  setCellByHeader_(sh,row,headers,'serviciosJson',JSON.stringify(items));d.serviciosJson=JSON.stringify(items);
  if(!d.fechaPagoManual)setCellByHeader_(sh,row,headers,'fechaPagoManual',new Date());
  if(!d.correoConfirmacionEnviado){agencySendPaid_(d);setCellByHeader_(sh,row,headers,'correoConfirmacionEnviado',new Date());}
 }finally{lock.releaseLock();}
}

// V10.3: all agency mail uses the authorized alias, never silently falls back.
function agencyMail_(message){
 const alias=SUPPORT_EMAIL;
 if(!GmailApp.getAliases().some(x=>String(x).toLowerCase()===alias))throw Error('El alias '+alias+' no está autorizado en la cuenta ejecutora.');
 const plain=message.body||'My Cusco Trip | Agencias. Consulta el contenido HTML del mensaje.';
 GmailApp.sendEmail(message.to,message.subject,plain,{from:alias,name:'My Cusco Trip | Agencias',replyTo:message.replyTo||alias,htmlBody:message.htmlBody||plain});
}
function agencyCheckMailAlias(){
 const aliases=GmailApp.getAliases();
 if(!aliases.some(x=>String(x).toLowerCase()===SUPPORT_EMAIL))throw Error('Configura Enviar correo como '+SUPPORT_EMAIL+' en Gmail de la cuenta que ejecuta el Web App.');
 return 'Alias autorizado: '+SUPPORT_EMAIL;
}
// Install only after checking alias and approving live notification delivery.
function agencyInstallNotificationTrigger(){
 b2bAdminRequire_();
 agencyCheckMailAlias();setupAgencySheets_();
 const p=PropertiesService.getScriptProperties();
 if(!p.getProperty('AGENCY_NOTIFICATIONS_START'))p.setProperty('AGENCY_NOTIFICATIONS_START',new Date().toISOString());
 const old=ScriptApp.getProjectTriggers().filter(t=>t.getHandlerFunction()==='agencyNotificationTick');
 if(!old.length)ScriptApp.newTrigger('agencyNotificationTick').timeBased().everyMinutes(5).create();
 old.slice(1).forEach(t=>ScriptApp.deleteTrigger(t));
 return 'Activador de avisos instalado (cada 5 minutos).';
}
function agencyNoticePlan_(d,now,start,today,tomorrow,hour){
 const status=String(d.estadoPago||'').trim().toLowerCase();
 const due=new Date(d.fechaVencimientoPago||'').getTime();
 const expires=['pendiente','vencido'].includes(status)&&Number.isFinite(due)&&due>=start&&due<=now&&!d.correoVencimientoEnviado;
 const ledger=parseJsonSafe_(d.recordatoriosReservaJson,{})||{};
 const items=parseJsonSafe_(d.serviciosJson,[]);
 const reminders=hour>=18&&status==='pagado'&&Array.isArray(items)?items.filter(i=>i.id&&i.reservationStatus==='Confirmada'&&String(i.travelDate).slice(0,10)===tomorrow&&!ledger[String(i.id)+':'+tomorrow]):[];
 return {expires,reminders,ledger};
}
function agencyNoticeHTML_(title,body){return agencyMailFrame_(title,body+agencyMailButton_(PORTAL_BASE_URL+'/reservas.html','Consultar mis reservas'));}

function agencyNotificationTick(e){
 if(!e?.triggerUid)b2bAdminRequire_();
 agencyNotificationWorker_();
}
function agencyNotificationWorker_(){
 const p=PropertiesService.getScriptProperties(),start=Date.parse(p.getProperty('AGENCY_NOTIFICATIONS_START')||'');
 if(!Number.isFinite(start))return;
 agencyCheckMailAlias();
 const lock=LockService.getScriptLock();if(!lock.tryLock(1000))return;
 try{
  const sh=getSheet_(SHEET_ORDERS,ORDER_HEADERS),values=sh.getDataRange().getValues(),headers=values[0].map(String);
  const now=new Date(),today=Utilities.formatDate(now,'America/Lima','yyyy-MM-dd'),tomorrow=Utilities.formatDate(new Date(now.getTime()+86400000),'America/Lima','yyyy-MM-dd'),hour=Number(Utilities.formatDate(now,'America/Lima','H'));
  let sent=0;
  for(let idx=1;idx<values.length&&sent<40;idx++){
   const d={};headers.forEach((h,i)=>d[h]=values[idx][i]);
   if(!d.codigoOrden||!d.correoAgencia)continue;
   // Re-read current status before acting, including recent payment updates.
   const fresh=sh.getRange(idx+1,1,1,headers.length).getValues()[0];headers.forEach((h,i)=>d[h]=fresh[i]);
   const plan=agencyNoticePlan_(d,now.getTime(),start,today,tomorrow,hour);
   try{
    if(plan.expires){
     if(String(d.estadoPago).trim().toLowerCase()==='pendiente')setCellByHeader_(sh,idx+1,headers,'estadoPago','Vencido');
     const title='Orden vencida - '+d.codigoOrden;
     agencyMail_({to:d.correoAgencia,subject:title,htmlBody:agencyNoticeHTML_(title,'<p>Estimada agencia '+escapeHtml_(d.agenciaNombre)+', el plazo de pago de tu orden ha vencido.</p><p>Si ya realizaste un pago, contacta con nuestro equipo para verificarlo. Si aún deseas reservar, consulta disponibilidad antes de realizar otro pago.</p>')});
     setCellByHeader_(sh,idx+1,headers,'correoVencimientoEnviado',new Date());sent++;
    }
    for(const i of plan.reminders){
     if(sent>=40)break;
     const key=String(i.id)+':'+tomorrow, title='Recordatorio de reserva - '+i.serviceName;
     const passenger=[i.lead?.firstName,i.lead?.lastName].filter(Boolean).join(' ')||'Titular por completar';
     const html='<p>Estimada agencia '+escapeHtml_(d.agenciaNombre)+', te recordamos la siguiente reserva confirmada para mañana.</p><p><strong>Pasajero titular:</strong> '+escapeHtml_(passenger)+'<br><strong>Tour:</strong> '+escapeHtml_(i.serviceName)+'<br><strong>Fecha:</strong> '+escapeHtml_(agencyMailTravelDate_(i.travelDate))+'<br><strong>Hora:</strong> '+escapeHtml_(agencyMailTime_(i.serviceTime))+'<br><strong>Pasajeros:</strong> '+escapeHtml_(i.pax)+'<br><strong>Recojo:</strong> '+escapeHtml_(i.pickupPoint||'Por coordinar')+'<br><strong>Horario de recojo:</strong> '+escapeHtml_(agencyPickupText_(i))+'</p><p>Por favor, comparte esta información con el turista y pídele que esté atento al recojo o a la comunicación de nuestro equipo.</p>';
     agencyMail_({to:d.correoAgencia,subject:title,htmlBody:agencyNoticeHTML_(title,html)});
     plan.ledger[key]=new Date().toISOString();setCellByHeader_(sh,idx+1,headers,'recordatoriosReservaJson',JSON.stringify(plan.ledger));sent++;
    }
   }catch(e){console.error('Aviso pendiente para orden '+d.codigoOrden+': '+e.message);}
  }
 }finally{lock.releaseLock();}
}

var MCTB2BPriceV121 = (function(){
 const version='12.1',round=x=>Math.round((Number(x)+Number.EPSILON)*100)/100,half=x=>Math.ceil(Number(x)*2-1e-8)/2,pe=v=>['PE','PERU','PERÚ'].includes(String(v||'').trim().toUpperCase()),english=v=>/^(ingl[eé]s|english)$/i.test(String(v||'').trim());
 function unit(p,domestic,rate,currency=domestic?'PEN':'USD'){const amount=Number(p);if(!Number.isFinite(amount)||amount<0||!Number.isFinite(rate)||rate<=0)throw Error('Tarifa o tipo de cambio inválido.');if(domestic){const v=currency==='USD'?Math.ceil(amount/rate*100-1e-8)/100:round(amount);return {base:v,total:v};}const base=half(amount/rate);return {base,total:half((base+.30)/(1-.054))};}
 function nationalities(i){return Array.from({length:Number(i.pax)},(_,n)=>String((n===0?i.lead:i.passengers?.[n-1])?.nationality||'').trim());}
 function needsFull(s,ids){return s.pricingMode==='general-ticket'||ids.some(id=>(s.entryTickets||[]).some(t=>t.id===id&&t.kind!=='service'));}
 function complete(p){return ['firstName','lastName','docType','docNumber','nationality'].every(k=>String(p?.[k]||'').trim());}
 function quote(s,i,domestic,rate,strict=true,currency=domestic?'PEN':'USD'){
 const pax=Number(i.pax),nats=nationalities(i);if(!Number.isInteger(pax)||pax<(s.minPax||1)||pax>(s.maxPax||50))throw Error('Cantidad de pasajeros no permitida.');
 if(s.peruOnly&&(!domestic||(strict&&nats.some(n=>!pe(n)))))throw Error('Esta tarifa requiere agencia de Perú y todos los turistas de nacionalidad peruana.');
 const ids=(i.entryTickets||[]).map(x=>String(x.id));if(new Set(ids).size!==ids.length)throw Error('Entrada duplicada.');
 if(strict===true&&needsFull(s,ids)&&Array.from({length:pax},(_,n)=>n===0?i.lead:i.passengers?.[n-1]).some(p=>!complete(p)))throw Error('Completa los datos de todos los pasajeros para incluir entradas.');
 const lines=[];function add(id,name,p,qty,kind){if(!qty)return;const u=unit(p,domestic,rate,currency);lines.push({id,name,kind,qty,unit:u.total,base:round(u.base*qty),total:round(u.total*qty)});}
 if(s.pricingMode==='general-ticket'){const count=nats.filter(pe).length;add('general-pe',s.name+' · Peruano',s.peruvianPEN,count,'service');add('general-foreign',s.name+' · Extranjero',s.pricePEN,pax-count,'service');}else if(s.pricingMode==='private'||(s.pricingMode==='guide2'&&english(i.lead?.language))){add('guide-group','Guiado · tarifa por grupo',s.groupPEN,1,'service');if(s.pricingMode==='guide2')add('guide-extra','Pasajeros adicionales',s.extraPEN,Math.max(0,pax-s.groupCapacity),'service');}else add('tour','Experiencia',s.pricePEN,pax,'service');
 ids.forEach(id=>{const t=(s.entryTickets||[]).find(x=>x.id===id);if(!t)throw Error('Entrada o adicional inválido.');if(t.peruvianPEN!=null){if(strict&&nats.some(n=>!n))throw Error('Indica la nacionalidad de todos los pasajeros para calcular las entradas.');const count=nats.filter(pe).length;add(id,t.name+' · Peruano',t.peruvianPEN,count,'extra');add(id,t.name+' · Extranjero',t.pricePEN,pax-count,'extra');}else add(id,t.name,t.pricePEN,pax,'extra');});
 return {version,currency,paypalIncluded:!domestic,lines,net:round(lines.reduce((v,l)=>v+l.base,0)),total:round(lines.reduce((v,l)=>v+l.total,0))};
 }
 function total(quotes,method,currency=quotes[0]?.currency||(method==='paypal'?'USD':'PEN'),domestic=true){const net=round(quotes.reduce((v,q)=>v+q.net,0)),base=round(quotes.reduce((v,q)=>v+q.total,0)),gross=method==='mercadopago'&&base>0?Math.ceil((base+1)/(1-.03)*100-1e-8)/100:method==='paypal'&&domestic&&base>0?Math.ceil((base+.30)/.946*100-1e-8)/100:base;return {net,total:gross,fee:round(gross-net),currency,method};}
 function earliest(today,days){const d=new Date(today+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10);}
 return {version,round,half,pe,english,unit,quote,total,earliest,nationalities,needsFull,complete};
})();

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



function agencyTransferWindow_(now){
 const peru=new Date(new Date(now).getTime()-5*3600000),minute=peru.getUTCHours()*60+peru.getUTCMinutes();
 return {available:minute>=360&&minute<=1200,close:Date.UTC(peru.getUTCFullYear(),peru.getUTCMonth(),peru.getUTCDate(),26)};
}
function agencyOrderDue_(now,method){
 const ms=new Date(now).getTime(),w=agencyTransferWindow_(ms),rounded=Math.ceil((ms+3*3600000)/300000)*300000;
 if(method==='transfer'&&!w.available)throw Error('Transferencia coordinada disponible de 06:00 a 20:00 (hora de Perú). Selecciona pago online.');
 return new Date(method==='transfer'?Math.min(rounded,w.close):rounded).toISOString();
}
function agencyClientOrderVisible_(o,now){
 const status=String(o.estadoPago||o.status||'').trim().toLowerCase(),created=new Date(o.fechaOrden||o.createdAt||'').getTime(),due=new Date(o.fechaVencimientoPago||o.paymentDueAt||'').getTime();
 return !(status==='vencido'&&Number.isFinite(created)&&now-created>=86400000&&Number.isFinite(due)&&due<=now);
}
function agencyBankRows_(raw){
 const s=String(raw||'').trim(),rx=/(?:^|[\s;,|])((?:n[úu]mero\s+de\s+cuenta|nro\.?\s*(?:de\s+)?cuenta|n[°º]\s*(?:de\s+)?cuenta|cuenta(?:\s+bancaria)?|titular|moneda|banco|cci))\s*:\s*/gi;
 const matches=Array.from(s.matchAll(rx));if(!matches.length)return [{label:'Datos bancarios',value:s}];
 const rows=[];if(matches[0].index>0&&s.slice(0,matches[0].index).trim())rows.push({label:'Datos bancarios',value:s.slice(0,matches[0].index).trim()});
 matches.forEach((m,i)=>{const key=m[1].toLowerCase(),label=key==='banco'?'Banco':key==='moneda'?'Moneda':key==='titular'?'Titular':key==='cci'?'CCI':'Número de cuenta',value=s.slice(m.index+m[0].length,i+1<matches.length?matches[i+1].index:s.length).trim().replace(/[\s;,|]+$/,'');if(value)rows.push({label,value});});return rows;
}
function agencyBankHTML_(raw){
 return '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #dbe7df;background:#f7faf7;border-radius:10px;font-size:14px">'+agencyBankRows_(raw).map(r=>'<tr><td style="padding:8px 12px;border-bottom:1px solid #e0e9e2;color:#52685b;vertical-align:top;width:38%">'+escapeHtml_(r.label)+'</td><td style="padding:8px 12px;border-bottom:1px solid #e0e9e2;font-weight:bold;vertical-align:top;overflow-wrap:anywhere;white-space:pre-line">'+escapeHtml_(r.value)+'</td></tr>').join('')+'</table>';
}


function agencyPickupEstimate_(i){
 const allowed=['bienvenida-ancestral-cusco','city-tour-cusco','valle-sagrado-full-day','valle-sagrado-conexion-machu-picchu','valle-sagrado-vip-full-day','valle-sagrado-vip-conexion','maras-moray','valle-sur-cusco','montana-colores','laguna-humantay','siete-lagunas-ausangate'];
 if(!i||!allowed.includes(String(i.serviceId)))return '';
 const m=String(i.serviceTime||'').trim().match(/^([01]\d|2[0-3]):([0-5]\d)$/);if(!m)return '';
 const minute=Number(m[1])*60+Number(m[2]);if(minute<30)return '';
 const fmt=n=>String(Math.floor(n/60)%12||12)+':'+String(n%60).padStart(2,'0')+' '+(n<720?'AM':'PM');
 return fmt(minute-30)+' a '+fmt(minute-5);
}
function agencyPickupText_(i){
 if(String(i?.pickupWindow||'').trim())return String(i.pickupWindow);
 const estimated=agencyPickupEstimate_(i);
 if(estimated)return estimated+' (estimado, por confirmar)';
 if(i?.serviceId==='boleto-turistico-general')return 'No aplica · entrega a coordinar';
 if(/^guiado-machu-picchu-/.test(String(i?.serviceId||'')))return 'No aplica · encuentro a coordinar';
 return 'Por confirmar';
}
function agencyClientItems_(items){return (Array.isArray(items)?items:[]).map(i=>({...i,pickupDisplay:agencyPickupText_(i)}));}
function agencyMailTime_(v){const m=String(v||'').trim().match(/^([01]\d|2[0-3]):([0-5]\d)$/);if(!m)return String(v||'Por confirmar');const h=Number(m[1]);return (h%12||12)+':'+m[2]+' '+(h<12?'AM':'PM');}
function agencyMailServiceRows_(i,paid){
 const e=escapeHtml_,lead=[i.lead?.firstName,i.lead?.lastName].filter(Boolean).join(' ')||'Datos pendientes';
 const fields=[['Fecha del tour',agencyMailTravelDate_(i.travelDate)],['Hora de inicio',agencyMailTime_(i.serviceTime)],['Cantidad de pasajeros',String(i.pax||1)],['Titular',lead]];
 if((i.entryTickets||[]).length)fields.push(['Entradas y adicionales',i.entryTickets.map(t=>t.name).join(', ')]);
 fields.push(['Recojo',i.pickupPoint||'Por coordinar'],['Horario de recojo',agencyPickupText_(i)]);
 if(paid)fields.push(['Estado de reserva',i.reservationStatus==='Confirmada'?'Confirmada':'Pendiente de confirmación operativa']);
 return '<div style="border:1px solid #dbe7df;border-radius:10px;padding:14px;margin:10px 0;font-family:Verdana,Arial,sans-serif;color:#333333"><div style="font-size:15px;font-weight:bold;color:#073322;margin:0 0 9px">'+e(i.serviceName)+'</div><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="font-family:Verdana,Arial,sans-serif;color:#333333;font-size:13px;line-height:1.6">'+fields.map(([k,v])=>'<tr><td style="width:43%;padding:3px 10px 3px 0;vertical-align:top;color:#414141;font-weight:bold">'+e(k)+'</td><td style="padding:3px 0;vertical-align:top;overflow-wrap:anywhere">'+e(v)+'</td></tr>').join('')+'</table></div>';
}


function agencyPassengerBook_(action,identity,payload){
 const headers=['id','agencyId','dataJson','updatedAt'],sheet=getSheet_('AgenciaPasajeros',headers),lock=LockService.getScriptLock();lock.waitLock(15000);
 try{
 const rows=sheet.getDataRange().getValues(),owned=rows.slice(1).map((r,i)=>({row:i+2,id:String(r[0]),agencyId:String(r[1]),data:parseJsonSafe_(r[2],{})})).filter(r=>r.agencyId===String(identity.agencyId));
 if(action==='listPassengers')return json_({ok:true,passengers:owned.map(r=>({...r.data,id:r.id}))});
 if(action==='deletePassenger'){const hit=owned.find(r=>r.id===String(payload.id));if(!hit)throw Error('Pasajero no encontrado.');sheet.deleteRow(hit.row);return json_({ok:true});}
 const p=payload.passenger||{},data={};['firstName','lastName','docType','docNumber','nationality','language','phoneCountry','phone','birthDate','email'].forEach(k=>{data[k]=String(p[k]||'').trim().slice(0,150)});
 if(!agencyValidBirth_(data.birthDate))throw Error('Fecha de nacimiento inválida.');if(data.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email))throw Error('Correo inválido.');if(!payload.authorized)throw Error('Confirma la autorización para conservar los datos.');
 if(!['firstName','lastName','docType','docNumber','nationality'].every(k=>data[k]))throw Error('Completa nombre, apellido, documento y nacionalidad.');
 const key=p=>String(p.docType).toLowerCase()+'|'+String(p.docNumber).replace(/\s/g,'').toUpperCase();
 const existing=payload.id?owned.find(r=>r.id===String(payload.id)):owned.find(r=>key(r.data)===key(data));
 if(payload.id&&!existing)throw Error('Pasajero no encontrado.');
 if(owned.some(r=>r.id!==existing?.id&&key(r.data)===key(data)))throw Error('Documento ya registrado.');
 const id=existing?.id||Utilities.getUuid(),values=[id,String(identity.agencyId),JSON.stringify(data),new Date()];
 if(existing)sheet.getRange(existing.row,1,1,4).setValues([values]);else sheet.appendRow(values);
 return json_({ok:true,passenger:{...data,id}});
 }finally{lock.releaseLock();}
}
