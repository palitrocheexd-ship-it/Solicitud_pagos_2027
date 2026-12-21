# Control de Pagos y Presupuesto

Plataforma web para que una empresa controle sus **solicitudes de pago a proveedores** y su **presupuesto por área**. Reemplaza el flujo de Excel + correo: el colaborador registra su solicitud en un formulario validado, Finanzas la aprueba y la paga con comprobante, y el gasto se refleja al instante en el dashboard presupuestal de su área.

Se instala **una vez por cliente** (su propia base de datos y su propio sitio) y la empresa la administra sola desde la app: áreas, cuentas, presupuestos por año, usuarios y reglas de aprobación. Guía paso a paso: **[INSTALACION.md](INSTALACION.md)**.

**Manuales**

- [Manual de usuario](docs/MANUAL_USUARIO.md): colaboradores, Finanzas y administradores. También dentro de la app, en **Ayuda**.
- [Manual del cliente](docs/MANUAL_CLIENTE.md): qué incluye el servicio, puesta en marcha, responsabilidades, seguridad y soporte. También en **Ayuda**.
- [Manual de desarrollador](docs/MANUAL_DESARROLLADOR.md): arquitectura, base de datos, funciones y flujo de cambios. Interno: no se publica en la app.

- **Demo:** https://solicitud-pagos-2027.vercel.app (empresa de ejemplo con datos de prueba)
- **Frontend:** Expo (React Native) con salida web, TypeScript estricto, Expo Router, TanStack Query. El mismo código puede publicarse como app de iOS/Android.
- **Backend:** Supabase (Postgres con RLS, Auth, Storage, Realtime, Edge Functions).

## Funciones

| Módulo | Qué hace |
|---|---|
| **Solicitudes** | Formulario con validación estricta (factura, fecha, RFC, CLABE con dígito verificador, tarjeta con Luhn, IVA configurable), factura adjunta, seguimiento con línea de tiempo. |
| **Bandeja de Finanzas** | Todas las solicitudes con quién las pidió, búsqueda por solicitante, aprobar / rechazar con motivo, registrar pago con referencia y comprobante, exportar a Excel. |
| **Aprobación por montos** | Opcional: arriba de un monto configurable, Finanzas preaprueba y un administrador **distinto** da la segunda firma antes del pago. Nadie aprueba ni paga sus propias solicitudes. |
| **Dashboard presupuestal** | Asignado vs. ejercido vs. en trámite vs. disponible por área, solicitudes por estatus, desglose por cuenta, detalle de cada solicitud, selector de ejercicio y exportación a Excel. |
| **Configuración** (admin) | Empresa (nombre, ejercicio vigente, IVA, umbral de segunda firma, correo), **áreas**, **cuentas presupuestales** y qué área usa cada una, **presupuestos por año** (con copia del año anterior). |
| **Usuarios y seguridad** (admin) | Alta con contraseña temporal y cambio obligatorio, roles, área, desactivar, restablecer contraseña, bitácora de seguridad. |
| **Avisos** | En la app en tiempo real y, si se configura un proveedor, también por correo. |
| **Instalación** | Pantalla de configuración inicial protegida con código de instalación; crea la empresa y el primer administrador. |

## Cómo funciona

| Perfil | Qué puede hacer |
|---|---|
| **Colaborador** (`solicitante`) | Ve sólo sus solicitudes y el presupuesto de su área. Registra solicitudes con las cuentas autorizadas para su área, adjunta la factura, cancela mientras esté "enviada", descarga el comprobante cuando se paga. |
| **Finanzas** (`finanzas`) | Bandeja con todas las solicitudes, aprueba / rechaza, registra pagos, ve el dashboard de todas las áreas y exporta reportes. |
| **Administrador** (`admin`) | Todo lo de Finanzas, más **Usuarios**, **Configuración** y la **segunda autorización** de montos grandes. |

**Ciclo de una solicitud**

```
enviada ──aprobar──▶ aprobada ──pagar (referencia + comprobante)──▶ pagada  → cuenta como "Ejercido"
   │   └─(monto > umbral)─▶ preaprobada ──2.ª firma (otro admin)──▶ aprobada
   ├──rechazar (motivo, desde enviada / preaprobada / aprobada)──▶ rechazada
   └──cancelar (solicitante)──▶ cancelada
```

Cada cambio queda en el seguimiento de la solicitud y en la bitácora, y genera avisos: Finanzas recibe "Nueva solicitud #N", los administradores "requiere tu autorización" y el solicitante "Tu solicitud #N fue aprobada / pagada / rechazada".

**Presupuesto:** `Disponible = Asignado − Ejercido (pagado) − En trámite (enviadas, preaprobadas o aprobadas)`. La base rechaza cualquier solicitud que lo exceda (bloqueando el presupuesto del área para que dos solicitudes simultáneas no lo rebasen) y no permite bajar un presupuesto por debajo de lo ya usado. Rechazar o cancelar libera el monto.

**Ejercicio fiscal:** las solicitudes se cargan al ejercicio vigente que define el administrador; los años anteriores se consultan en el dashboard.

## Cómo resuelve los dolores del Excel

| Dolor | Solución |
|---|---|
| Facturas "PENDIENTE", fechas omitidas, sumas manuales | Folio y fecha obligatorios (constraint en BD rechaza "PENDIENTE"); fecha no futura; **total calculado por la base** (`subtotal + IVA`, columna generada) con IVA 16% automático opcional. |
| Datos bancarios en texto libre | Campos estructurados: método (transferencia/tarjeta), titular, banco, CLABE con **dígito verificador** (misma regla en cliente y en Postgres) o tarjeta con **Luhn**. El banco se autocompleta desde la CLABE. |
| Sin trazabilidad ni comprobantes | Estatus visibles, línea de tiempo con fecha y responsable, factura y comprobante en un bucket privado con URLs firmadas de 5 minutos. |
| Sin control presupuestal por área | El departamento se toma del perfil del usuario (no se puede elegir), cada solicitud se liga a una cuenta presupuestal, y el dashboard muestra Asignado vs. Ejercido vs. Disponible en tiempo real. |

## Arquitectura y decisiones

**La base de datos es la fuente de verdad, no el cliente.** El frontend valida para dar buena experiencia, pero cada regla se repite en Postgres:

- **RLS en todas las tablas.** Un colaborador sólo puede leer sus solicitudes; Finanzas lee todas. Nadie puede hacer `UPDATE` directo a `payment_requests`: no hay política de update.
- **Transiciones por RPC** (`approve_request`, `reject_request`, `mark_request_paid`, `cancel_request`, `attach_invoice`), funciones `security definer` que validan rol y estatus de origen. `approve_request` y `mark_request_paid` además rechazan que alguien apruebe, dé la segunda firma o registre el pago de una solicitud que registró. Por eso el linter de Supabase marca un *warning* por cada una: es intencional, cada función revisa permisos internamente.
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

**Siguientes mejoras posibles**
- Segundo factor (MFA/TOTP) obligatorio para Finanzas y administradores.
- Lectura del XML CFDI para prellenar folio, RFC y montos, y validación ante el SAT.
- Catálogo de proveedores con sus cuentas guardadas.
- Presupuesto por cuenta y por mes (hoy es por área y año).
- Cifrado de datos bancarios en reposo (Vault) e importación masiva desde Excel.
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
    (app)/presupuesto/     # Dashboard por ejercicio (index) y desglose por área ([departamento])
    (app)/notificaciones.tsx
    (app)/usuarios.tsx     # Administración de usuarios + bitácora (sólo admin)
    (app)/configuracion.tsx # Empresa, áreas, cuentas y presupuestos por año (sólo admin)
    (app)/cuenta.tsx       # Mi cuenta y cambio de contraseña
    instalacion.tsx        # Configuración inicial de una instalación nueva
  features/                # Acceso a datos por dominio (hooks de TanStack Query)
    auth/ requests/ budget/ notifications/ settings/ catalog/ reports/ users/
  components/              # UI reutilizable
  lib/                     # Cliente Supabase, validación (zod), reglas bancarias, archivos, formato
  types/database.ts        # Tipos generados desde el esquema de Supabase
supabase/
  migrations/              # Esquema, lógica, RLS, storage, usuarios y auditoría (lo aplicado en el proyecto)
  functions/admin-users/   # Edge Function: gestión de usuarios y cambio de contraseña
  functions/setup/         # Edge Function: configuración inicial (una sola vez, con SETUP_TOKEN)
  functions/send-email/    # Edge Function: avisos por correo (Resend), la invoca la base de datos
  seed.sql                 # Vacío: una instalación nueva arranca sin datos
  ejemplos/                # Catálogo de ejemplo para demostraciones
  tests/                   # Script de la prueba extensiva (100+ solicitudes y presupuesto agotado)
```

## Ejecutar localmente

Requisitos: Node 20+.

```bash
npm install
npx expo install --fix        # alinea versiones con el SDK de Expo instalado
cp .env.example .env          # URL y llave pública del proyecto Supabase (la demo por omisión)
npm run web                   # abre http://localhost:8081
```

Otros comandos: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build:web` (genera `dist/`).

### Instalar para un cliente

Ver **[INSTALACION.md](INSTALACION.md)**: proyecto Supabase, migraciones, funciones y secretos, sitio en Vercel y configuración inicial desde la app.

## Publicar (Vercel)

1. Importa el repositorio en Vercel. `vercel.json` ya define el build (`npx expo export --platform web`), la carpeta `dist` y el rewrite para la SPA.
2. Agrega las variables `EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_KEY`.
3. Deploy.

## Demo

La demo (https://solicitud-pagos-2027.vercel.app) usa una empresa de ejemplo con más de 100 solicitudes en todos los estatus. El área **TI tiene el presupuesto agotado a propósito** para mostrar el bloqueo. Los accesos de prueba se comparten por privado. La cuenta `admin1@demo.mx` tiene una contraseña débil y existe **sólo en la demo**.

Recorrido sugerido:

1. **Administrador → Configuración**: revisa áreas, cuentas, presupuestos por año; activa la aprobación por montos con un umbral (p. ej. 100,000).
2. **Colaborador de Operaciones → Nueva solicitud**: sólo ve las cuentas de su área; "PENDIENTE" como factura o una CLABE con un dígito cambiado se rechazan. Registra una válida (ej. CLABE `012180014083060958`).
3. **Finanzas → Bandeja**: aprueba. Si el monto supera el umbral queda *Preaprobada* y otro administrador da la segunda firma. Luego registra el pago con referencia y comprobante.
4. **Dashboard**: el monto pasa a ejercido; prueba el selector de año y **Exportar a Excel**.
5. **Colaborador de TI**: disponible $0.00, la base rechaza cualquier monto.
6. **Usuarios**: alta con contraseña temporal, desactivación y bitácora (incluye cada cambio de configuración).
