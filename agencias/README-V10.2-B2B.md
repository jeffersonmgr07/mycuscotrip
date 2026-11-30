# V10.2 — actualización de agencias
## Instalación
1. Respaldar la hoja y el código Apps Script actualmente desplegado.
2. Sustituir el código del backend de agencias por el archivo completo google-apps-script-agencias-v10.2-b2b.gs. No duplicar V9, V10 y V10.2 en el mismo proyecto. Mantener otras funciones ajenas al backend si existen.
3. Conservar las propiedades actuales (Google Client ID, PayPal, Mercado Pago, etc.). Configurar AGENCY_BANK_PEN con titular, cuenta y CCI reales de BCP e Interbank, en texto. AGENCY_BANK_USD no es necesario para transferencias PEN.
4. Guardar y ejecutar setupAgencySheets desde el editor. Verificar que la hoja Ordenes conserva sus registros y tiene correoOrdenEnviado, correoConfirmacionEnviado, fechaPagoManual y metodoPago.
5. Ejecutar agencyInstallManualPaymentTrigger una vez y conceder permisos. En Activadores comprobar que existe un activador de hoja de cálculo, Al editar, con función agencyOnManualPaymentEdit.
6. Implementar > Gestionar implementaciones > editar implementación existente > Nueva versión > Implementar. Conservar URL del Web App. Ejecutar como propietario, acceso cualquiera (el backend valida sesión).
## Transferencias
Las nuevas órdenes de transferencia no tienen botón de pago. Si el correo se envía y existen cuentas configuradas, se muestra un aviso de envío. Si falla el correo o faltan cuentas se pide contactar a reservas.
Verificar abono, importe y disponibilidad de todas las reservas antes de modificar la celda estadoPago a Pagado. Para órdenes con metodoPago=transfer, el activador asigna fechaPagoManual, confirma las reservas y envía el correo una sola vez según correoConfirmacionEnviado. El activador solo procesa edición manual de una celda, no cargas masivas, fórmulas ni actualizaciones de código. Si falla el envío, revisar ejecuciones de Apps Script y usar la función administrativa agencyConfirmManualPayment con AGENCY_MANUAL_ORDER_CODE tras verificar la orden. Las órdenes antiguas sin metodoPago pueden requerir este procedimiento administrativo; no se reclasifican automáticamente.
No se permite cambiar la modalidad de una orden ya generada: para evitar cobros duplicados y desajustes con referencias de pasarela, coordinar primero la cancelación/reemplazo de la orden con reservas. No generar una orden duplicada mientras exista una pendiente sin coordinar.
## Hoteles
Editar agencias/assets/data/pickup-hotels.json en GitHub. Cada elemento de hotels contiene name y address. Añadir registros separados por comas, mantener JSON válido, usar nombres y direcciones reales. El autocompletado permite buscar fragmentos, seleccionar y completar dirección editable; hoteles no registrados se escriben libremente. No se inventaron hoteles ni direcciones nuevas.
## Pruebas antes de usar con agencias reales
Verificar móvil login, selectores de países, fecha y filtro, tickets, transferencia y online. Usar una orden de prueba controlada para verificar correo, marcar Pagado en Ordenes y revisar Mis órdenes, Mis reservas, Mis pagos; verificar ausencia de correo repetido. No se ha ejecutado el backend real ni probado la interfaz en navegador real. Sintaxis verificada.
