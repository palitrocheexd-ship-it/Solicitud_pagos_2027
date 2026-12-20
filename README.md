# Plataforma de Solicitudes de Pago y Control Presupuestal 2027

Aplicación web que reemplaza el Excel "Solicitud de pagos" + correo electrónico. El colaborador registra su solicitud en un formulario validado, Finanzas la recibe con aviso en tiempo real, la aprueba, paga y sube el comprobante, y el gasto se refleja automáticamente en el dashboard presupuestal 2027 por departamento.

- **Aplicación publicada:** https://solicitud-pagos-2027.vercel.app
- **Frontend:** Expo (React Native) con salida web, TypeScript estricto, Expo Router, TanStack Query.
- **Backend:** Supabase (Postgres, Auth, Storage, Realtime). Proyecto `solicitudes-pago-2027` (`kviomilmiwzvosbglmod`, us-east-1).

> **Nota sobre el stack.** El caso pide Next.js; se eligió Expo (React Native web), que permite reutilizar el mismo código en una app móvil más adelante. Toda la lógica de negocio vive en la base de datos, así que cambiar de frontend no requiere tocar reglas.

## Qué pide el caso y dónde se cumple

| Requisito del caso | Cómo se cumple |
|---|---|
| **1. Acceso por usuario**: inicio de sesión con usuario y contraseña; la cuenta queda asociada a un departamento | Supabase Auth con correo y contraseña. El administrador crea cada cuenta con rol y departamento; el colaborador no puede elegirlo ni cambiarlo. |
| **2. Flujo digital y notificaciones**: formulario web, aviso a Finanzas, pago y comprobante para el solicitante | Formulario validado → aviso en tiempo real a Finanzas → aprobar / rechazar → pago con referencia y comprobante adjunto → aviso y descarga para el solicitante. |
| **3. Dashboard presupuesto 2027**: el pago se refleja solo, Asignado vs. Ejercido vs. Disponible por departamento | Al confirmar el pago la solicitud cuenta como ejercido. Dashboard global y por departamento, desglose por partida y lista de solicitudes que afectan cada presupuesto. |
| Dolores del Excel (validación, datos bancarios, trazabilidad, control por área) | Ver [Cómo resuelve los dolores del Excel](#cómo-resuelve-los-dolores-del-excel). |
| TypeScript y Next.js | TypeScript estricto. En lugar de Next.js se usó Expo (ver nota arriba). |
| Base de datos en la nube (Supabase recomendado) | Supabase. |
| App publicada + repositorio público + accesos por perfil | https://solicitud-pagos-2027.vercel.app, este repositorio y accesos enviados por privado. |
| Código limpio y que escale con el volumen | Ver [Escalabilidad](#seguridad) y la estructura por dominio. |
| README: cómo se implementó, cómo funciona, cómo ejecutarlo y probarlo, qué se priorizó | Secciones *Arquitectura y decisiones*, *Cómo funciona*, *Ejecutar localmente*, *Probar* y *Qué prioricé*. |

## Cómo funciona

| Perfil | Qué puede hacer |
|---|---|
| **Colaborador** (`solicitante`) | Ve sólo sus solicitudes y el presupuesto de su departamento. Registra solicitudes, adjunta la factura, cancela mientras esté "enviada", descarga el comprobante cuando se paga. |
| **Finanzas** (`finanzas`) | Bandeja con todas las solicitudes (con el nombre y departamento de quien solicitó y búsqueda por solicitante), aprueba / rechaza (con motivo), registra el pago con referencia + comprobante, ve el dashboard de todos los departamentos. |
| **Administrador** (`admin`) | Todo lo de Finanzas, más la pantalla **Usuarios**: alta de usuarios, rol, departamento, desactivar / reactivar, restablecer contraseña y **bitácora de seguridad**. |

**¿Quién solicitó el pago?** Cada solicitud guarda `requester_id` (lo asigna la base con el usuario de la sesión; no se puede falsificar desde el cliente). Se muestra en la bandeja ("Solicitó: nombre · departamento"), en una tarjeta "Solicitante" en el detalle (nombre, correo, departamento, fecha) y en la línea de tiempo junto con quién aprobó y quién pagó.

**Ciclo de una solicitud**

```
enviada ──aprobar──▶ aprobada ──pagar (referencia + comprobante)──▶ pagada  → cuenta como "Ejercido"
   │                     │
   ├──rechazar(motivo)───┴──▶ rechazada
   └──cancelar (solicitante)──▶ cancelada
```

Cada cambio queda en la bitácora (`request_events`) y genera un aviso (`notifications`) que llega por Realtime: Finanzas recibe "Nueva solicitud #N" y el solicitante "Tu solicitud #N fue aprobada / pagada / rechazada".

**Partidas por área:** cada departamento sólo ve y puede usar sus partidas autorizadas (tabla `department_budget_items`; p. ej. TI no ve *Mantenimiento y reparaciones*). La base rechaza cualquier partida fuera de su área aunque se intente por API.

**Formatos de captura:** la fecha de factura usa el selector de fecha del navegador (no admite texto); importes sólo aceptan números con 2 decimales; folio y RFC sólo caracteres válidos; titular y banco sin dígitos. La base vuelve a validar todo.

**Dashboard presupuestal:** KPIs globales, solicitudes por estatus (número y monto), tarjeta por departamento con *Ver desglose*, desglose por partida (ejercido y en trámite, con % del presupuesto) y la lista de cada solicitud que afecta el presupuesto (solicitante, proveedor, partida, monto, estatus, fecha de pago). Finanzas ve todos los departamentos; un colaborador ve el desglose de su propio departamento (sin datos bancarios) y sólo puede abrir sus propias solicitudes.

**Presupuesto 2027:** `Disponible = Asignado − Ejercido (pagado) − En trámite (enviadas o aprobadas)`, es decir, lo que todavía se puede solicitar. La base rechaza cualquier solicitud que lo exceda; cuando llega a cero, el dashboard y el formulario lo marcan en rojo como *presupuesto agotado*. Rechazar o cancelar una solicitud libera su monto.

## Cómo resuelve los dolores del Excel

| Dolor | Solución |
|---|---|
| Facturas "PENDIENTE", fechas omitidas, sumas manuales | Folio y fecha obligatorios (constraint en BD rechaza "PENDIENTE"); fecha no futura; **total calculado por la base** (`subtotal + IVA`, columna generada) con IVA 16% automático opcional. |
| Datos bancarios en texto libre | Campos estructurados: método (transferencia/tarjeta), titular, banco, CLABE con **dígito verificador** (misma regla en cliente y en Postgres) o tarjeta con **Luhn**. El banco se autocompleta desde la CLABE. |
| Sin trazabilidad ni comprobantes | Estatus visibles, línea de tiempo con fecha y responsable, factura y comprobante en un bucket privado con URLs firmadas de 5 minutos. |
| Sin control presupuestal por área | El departamento se toma del perfil del usuario (no se puede elegir), cada solicitud se liga a una partida, y el dashboard muestra Asignado vs. Ejercido vs. Disponible en tiempo real. |

## Arquitectura y decisiones

**La base de datos es la fuente de verdad, no el cliente.** El frontend valida para dar buena experiencia, pero cada regla se repite en Postgres:

- **RLS en todas las tablas.** Un colaborador sólo puede leer sus solicitudes; Finanzas lee todas. Nadie puede hacer `UPDATE` directo a `payment_requests`: no hay política de update.
- **Transiciones por RPC** (`approve_request`, `reject_request`, `mark_request_paid`, `cancel_request`, `attach_invoice`), funciones `security definer` que validan rol y estatus de origen. Por eso el linter de Supabase marca un *warning* por cada una: es intencional, cada función revisa permisos internamente.
- **Trigger `before insert`** fuerza `requester_id = auth.uid()`, departamento del perfil, estatus `enviada`, y rechaza si el monto excede el disponible del departamento.
- **Helpers en un schema `private`** no expuesto por la API.
- **Storage privado** con rutas `requests/{id}/factura-*` (sólo el solicitante, mientras está enviada) y `requests/{id}/comprobante-*` (sólo Finanzas, sobre solicitudes aprobadas).
- **Rol y departamento** no se pueden auto-asignar: el trigger de alta crea el perfil como `solicitante` sin departamento, y sólo un admin lo asigna.

## Usuarios e inicio de sesión

- **Inicio de sesión** con correo y contraseña (Supabase Auth). No hay registro público: sólo el administrador crea cuentas.
- **Alta de usuarios** desde *Usuarios*: nombre, correo, rol y departamento. El sistema genera una **contraseña temporal** que se muestra una sola vez; al entrar, el usuario **debe cambiarla** antes de usar la app (la base bloquea operaciones mientras tanto).
- **Mi cuenta**: datos del perfil, último acceso y cambio de contraseña.
- La gestión corre en la Edge Function `admin-users` (`supabase/functions/admin-users`), la única pieza que usa la *service role*, y sólo en el servidor. Valida en cada llamada que quien la invoca sea un administrador activo.

> **Nota:** durante las pruebas existió un "modo dios" (entrar como otro usuario sin contraseña). Se **retiró por completo** (migración `009_remove_god_mode`, Edge Function y app); no existe ninguna forma de suplantar usuarios. La bitácora conserva los eventos `god_mode.impersonate` de las pruebas.

## Seguridad

| Capa | Medida |
|---|---|
| Autenticación | Contraseñas de 12+ caracteres con mayúsculas, minúsculas, número y símbolo (validado en el servidor). Cambio obligatorio de contraseñas temporales. Mensaje genérico ante credenciales inválidas. Bloqueo progresivo del formulario tras 5 intentos fallidos (además de los límites por IP de Supabase Auth). |
| Sesión | La sesión de Supabase (access token de 1 h + refresh token rotativo) se guarda en `localStorage` del navegador, no en cookies: la app es una SPA estática sin servidor propio que pueda emitir cookies `HttpOnly`. El riesgo principal de `localStorage` (robo por XSS) se mitiga con la CSP estricta (`script-src 'self'`). "Salir" revoca el refresh token en Supabase. Al recargar, la app espera a leer la sesión antes de decidir la ruta, así que conserva la página actual. Cierre automático tras 15 min de inactividad. Una cuenta desactivada queda bloqueada en Auth (*ban*) y su sesión abierta se cierra al detectarse. |
| Autorización | RLS en todas las tablas; cuentas inactivas pierden permisos aunque conserven un token. Transiciones de estatus sólo por funciones que validan rol. Rol y departamento no se pueden auto-asignar. |
| Datos bancarios | CLABE y tarjeta **no son legibles por columna**: las listas y el detalle muestran sólo los últimos 4 dígitos. El número completo se obtiene con `reveal_bank_details` (sólo el solicitante o Finanzas) y **cada consulta queda en la bitácora**. |
| Auditoría | `audit_log` registra altas, cambios de rol/departamento, desactivaciones, restablecimientos y cambios de contraseña, consultas de datos bancarios y aprobaciones / rechazos / pagos. Sólo el administrador la lee. |
| Archivos | Bucket privado, tipos y tamaño limitados (PDF/XML/PNG/JPG, 10 MB), URLs firmadas de 5 minutos. |
| Web | Cabeceras en `vercel.json`: CSP restrictiva, HSTS, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`. |

**Pendiente en el panel de Supabase** (no se puede configurar por API desde aquí): activar *Leaked password protection* y subir la longitud mínima de contraseña a 12 en *Authentication → Providers → Email*, y opcionalmente CAPTCHA en el login.

**Escalabilidad.** Listas paginadas por rango (20 por página, "Cargar más"), índices compuestos para los filtros reales (`requester_id, created_at`, `status, created_at`, `department_id, fiscal_year, status`), índices en todas las llaves foráneas, políticas RLS con `(select auth.uid())` para que Postgres las evalúe una vez por consulta, y el resumen presupuestal se agrega en SQL (una sola función) en lugar de traer filas al cliente.

**Qué prioricé (y qué dejé fuera)**

1. *Integridad del dinero y del presupuesto* → reglas en BD, RLS y validación de CLABE.
2. *Flujo completo de punta a punta* → solicitud, aviso, aprobación, pago con comprobante, reflejo en dashboard.
3. *Trazabilidad* → bitácora y avisos en tiempo real.

Fuera de alcance por tiempo, como siguientes pasos:
- Avisos por correo (Edge Function + Resend disparada por el insert en `notifications`).
- Pantalla de administración de departamentos y presupuestos (hoy se hace en el panel de Supabase).
- Segundo factor (MFA/TOTP de Supabase Auth) obligatorio para Finanzas y administradores.
- Lectura automática del XML CFDI para prellenar folio, RFC y montos.
- Catálogo de proveedores con sus cuentas guardadas.
- Enmascarar la tarjeta completa al solicitante y cifrar datos bancarios en reposo (pgsodium/Vault).
- Pruebas E2E (Playwright) y pruebas de RLS con pgTAP.

## Estructura

```
src/
  app/                     # Rutas (Expo Router)
    _layout.tsx            # Providers + rutas protegidas por sesión
    login.tsx
    (app)/_layout.tsx      # Barra superior, navegación por rol, avisos en tiempo real
    (app)/solicitudes/     # Mis solicitudes · nueva · detalle [id]
    (app)/bandeja.tsx      # Bandeja de Finanzas
    (app)/presupuesto/     # Dashboard 2027 (index) y desglose por departamento ([departamento])
    (app)/notificaciones.tsx
    (app)/usuarios.tsx     # Administración de usuarios + bitácora (sólo admin)
    (app)/cuenta.tsx       # Mi cuenta y cambio de contraseña
  features/                # Acceso a datos por dominio (hooks de TanStack Query)
    auth/ requests/ budget/ notifications/
  components/              # UI reutilizable
  lib/                     # Cliente Supabase, validación (zod), reglas bancarias, archivos, formato
  types/database.ts        # Tipos generados desde el esquema de Supabase
supabase/
  migrations/              # Esquema, lógica, RLS, storage, usuarios y auditoría (lo aplicado en el proyecto)
  functions/admin-users/   # Edge Function: gestión de usuarios y cambio de contraseña
  seed.sql                 # Departamentos, partidas y presupuesto 2027
  tests/                   # Script de la prueba extensiva (100+ solicitudes y presupuesto agotado)
```

## Ejecutar localmente

Requisitos: Node 20+.

```bash
npm install
npx expo install --fix        # alinea versiones con el SDK de Expo instalado
cp .env.example .env          # ya trae la URL y la llave pública del proyecto
npm run web                   # abre http://localhost:8081
```

Otros comandos: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build:web` (genera `dist/`).

### Usar tu propio proyecto Supabase

1. Crea un proyecto y aplica, en orden, los archivos de `supabase/migrations/` (SQL Editor o `supabase db push`).
2. Ejecuta `supabase/seed.sql`.
3. Despliega la función: `supabase functions deploy admin-users --no-verify-jwt` (la función valida el token por su cuenta).
4. Crea el primer administrador (instrucciones al final de `seed.sql`); el resto se da de alta desde la app.
5. Pon tu URL y llave *publishable* en `.env`.

## Publicar (Vercel)

1. Importa el repositorio en Vercel. `vercel.json` ya define el build (`npx expo export --platform web`), la carpeta `dist` y el rewrite para la SPA.
2. Agrega las variables `EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_KEY`.
3. Deploy.

## Probar

Accesos de prueba: se comparten por privado (un administrador, un usuario de Finanzas y tres colaboradores: TI, Operaciones y Comercial). El inicio de sesión sólo acepta correos con formato válido. Existe además una cuenta de administrador `admin1@demo-edan.mx` con contraseña débil **sólo para pruebas**: desactívala desde *Usuarios* antes de usar la plataforma con datos reales.

Datos actuales: la base tiene más de 100 solicitudes de prueba en todos los estatus, y **TI tiene el presupuesto agotado a propósito** (disponible $0.00) para mostrar el bloqueo. Para registrar una solicitud nueva usa Operaciones, Comercial o Administración.

1. Entra como **colaborador de Operaciones** → *Nueva solicitud*. Prueba a capturar "PENDIENTE" como factura o una CLABE con un dígito cambiado: el formulario lo rechaza. Registra una válida (ej. CLABE `012180014083060958`) y adjunta un PDF.
2. Entra como **Finanzas** → el aviso aparece en *Avisos* y en la *Bandeja* (filtro "Enviadas"). Abre la solicitud → *Aprobar*. Luego captura la referencia, adjunta el comprobante → *Confirmar pago*.
3. Revisa el **Dashboard**: Operaciones muestra el monto como ejercido. Entra como colaborador de TI: su disponible es $0.00 y la base rechaza cualquier monto.
4. Vuelve como **colaborador de Operaciones**: verás el aviso "fue pagada" y podrás descargar el comprobante. Un colaborador de **Comercial** no ve la solicitud de Operaciones.
5. Entra como **administrador** → *Usuarios* → crea un colaborador. Copia la contraseña temporal, inicia sesión con ella en otra ventana privada: la app exigirá cambiarla. Revisa la *Bitácora de seguridad* (alta, cambio de contraseña, consultas de CLABE).
6. Desactiva ese usuario: ya no podrá iniciar sesión.
