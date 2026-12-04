# Seguimiento judicial — piloto
## Decisiones
- PostgreSQL privado, identidad de Supabase Auth verificada en el servidor; sin credenciales de ClaveÚnica.
- Nexulex documenta eventos firmados: https://www.nexulex.com/es/docs/api . El piloto consume novedades de causas previamente vinculadas de una sola organización autorizada.
- Cron Vercel diario 11:00 UTC (07:00 u 08:00 Chile continental según horario). Fechas del calendario se comparan en America/Santiago.
- Las alertas son informativas, no certifican notificación ni calculan por sí mismas un plazo fatal. No hay presentación de escritos.
- No se almacenan cuerpos de webhooks. Solo ID de evento, causa, fecha y mensaje genérico.
## Activación en staging
1. Configurar DATABASE_URL/POSTGRES_URL con TLS y permisos para crear el esquema privado legal_tracking; verificar que no esté expuesto por PostgREST y revisar privilegios de roles. La implementación aplica filtros owner_id en servidor, no configura todavía RLS por usuario final.
2. Configurar SUPABASE_URL y SUPABASE_PUBLISHABLE_KEY (o SUPABASE_ANON_KEY legacy), jamás service_role. Crear cuenta piloto y configurar plantilla de correo OTP con el código Token (no solo enlace mágico); revisar límites y entrega de correo. Sesión solo en memoria de la vista.
3. LEGAL_TRACKING_ENABLED=true. Para cron, CRON_SECRET aleatorio de al menos 24 caracteres.
4. Para proveedor: obtener contrato y autorización para tratamiento y redistribución de datos; configurar NEXULEX_ORG_ID, LEGAL_TRACKING_OWNER_ID (UUID de usuario piloto), NEXULEX_WEBHOOK_SECRET (secreto aleatorio >=24 chars). Suscribir solo causa.movement.created y causa.stage_changed a /api/seguimiento/webhooks/nexulex. Validar evento de prueba y un movimiento real de una causa consentida.
5. Abrir /abogados, pestaña Gestión de causas; iniciar sesión, registrar causa y su ID externo, guardar una fecha previamente verificada. Confirmar que dos usuarios no pueden ver o modificar causas ajenas.
## Pruebas
npm run test:tracking — funciones puras: firma, manipulación, replay fuera de ventana, fechas y umbrales. npm run lint, npm test, npm run build y pruebas de integración de DB/Auth/proveedor pendientes. Verificar duplicados concurrentes, caída del proveedor, latencia y entrega de cron en staging.
## Siguiente fase
Autenticación con renovación segura, RBAC por organización y RLS verificada, gestión y eliminación de expedientes, recuperación de eventos omitidos, procesamiento de resoluciones con cola durable (Trigger.dev), verificación jurídica por abogado, notificaciones de correo opt-in (Resend) y auditoría/retención. No hay aún correo saliente, descarga documental, IA de resoluciones, ni garantía de cobertura de PJUD. No habilitar con datos reales antes de completar pruebas y autorización.
