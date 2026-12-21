# Manual de desarrollador

Documentación técnica para mantener y extender la plataforma de Control de Pagos y Presupuesto. **Este documento es interno: no se publica dentro de la app.** La instalación de un cliente nuevo está en [`INSTALACION.md`](../INSTALACION.md).

## 1. Arquitectura

```
Navegador ──HTTPS──▶ Vercel (sitio estático: Expo web)
                         │  supabase-js con el token del usuario
                         ▼
                     Supabase
                     ├─ Auth            (correo + contraseña, JWT)
                     ├─ Postgres        (RLS, triggers, funciones RPC)  ◀── fuente de verdad
                     ├─ Storage         (bucket privado `documents`)
                     ├─ Realtime        (tabla notifications)
                     └─ Edge Functions  (admin-users, setup, send-email)
                                              └─ Resend (correo)
```

Principio rector: **la base de datos es la fuente de verdad**. El frontend valida para dar buena experiencia, pero toda regla de negocio (presupuesto, permisos, transiciones de estatus, formatos) se repite en Postgres. Ningún cliente, ni siquiera llamando la API directamente, puede saltarse una regla.

Modelo de despliegue: **una instalación por cliente** (un proyecto de Supabase + un proyecto de Vercel), todas desde el mismo repositorio.

## 2. Stack

| Capa | Tecnología |
|---|---|
| Lenguaje | TypeScript estricto |
| UI | Expo SDK 54, React Native 0.81, React 19, react-native-web (salida web `single`) |
| Navegación | Expo Router 6 (rutas por archivo en `src/app`, `Stack.Protected`, typed routes) |
| Datos | TanStack Query 5 + `@supabase/supabase-js` 2 |
| Validación | Zod 3 (`src/lib/validation.ts`) |
| Sesión | AsyncStorage (localStorage en web) |
| Backend | Supabase: Postgres, Auth, Storage, Realtime, Edge Functions (Deno) |
| Correo | Resend vía Edge Function |
| Hosting | Vercel (estático, cabeceras de seguridad en `vercel.json`) |

## 3. Estructura del repositorio

```
src/
  app/                       Rutas (Expo Router)
    _layout.tsx              Providers, guardas de sesión (login / instalacion / (app))
    login.tsx                Inicio de sesión (sólo correo), bloqueo por intentos
    instalacion.tsx          Configuración inicial (Edge Function setup)
    (app)/_layout.tsx        Barra superior, menú por rol, avisos en tiempo real, cambio de contraseña forzado
    (app)/solicitudes/       index (mis solicitudes), nueva, [id] (detalle y acciones)
    (app)/bandeja.tsx        Bandeja de Finanzas + exportación
    (app)/presupuesto/       Dashboard (index) y desglose por área ([departamento])
    (app)/configuracion.tsx  Empresa, áreas, cuentas y presupuestos (admin)
    (app)/usuarios.tsx       Usuarios y bitácora (admin)
    (app)/ayuda.tsx          Manual de usuario y manual del cliente
    (app)/notificaciones.tsx, cuenta.tsx
  features/                  Acceso a datos por dominio (hooks de TanStack Query)
    auth/  requests/  budget/  catalog/  settings/  reports/  users/  notifications/
  components/                UI reutilizable (ui.tsx, Markdown.tsx, RequestList, DateField…)
  content/manuals.ts         GENERADO desde docs/ (no editar a mano)
  lib/                       Cliente Supabase, validación, reglas bancarias, archivos, CSV, formato
  types/database.ts          Tipos generados desde el esquema de Supabase
supabase/
  migrations/                Migraciones SQL en orden (001 … 012)
  functions/                 admin-users · setup · send-email
  ejemplos/                  Catálogo de ejemplo (sólo demos)
  tests/                     Script de la prueba extensiva
docs/                        Manuales (este, usuario y cliente)
scripts/sync-manuals.mjs     Copia los manuales de usuario y cliente a src/content/manuals.ts
```

## 4. Base de datos

### Tablas

| Tabla | Contenido | Escriben |
|---|---|---|
| `organization_settings` | Una fila: nombre, ejercicio vigente, IVA, umbral de segunda firma, correo, URL, `setup_completed` | Admin (RLS) |
| `departments` | Áreas, `active` | Admin |
| `budget_items` | Cuentas presupuestales (`code`, `name`, `active`) | Admin |
| `department_budget_items` | Qué área usa qué cuenta (cascade al borrar área o cuenta) | Admin |
| `budgets` | Monto por área y `fiscal_year` (único por par) | Admin; trigger `guard_budget` |
| `profiles` | Usuario: nombre, correo, rol, área, `active`, `must_change_password` | Edge Function `admin-users` |
| `payment_requests` | Solicitudes; `total` es columna generada | Insert del colaborador; cambios sólo por RPC |
| `request_events` | Línea de tiempo de cada solicitud | Triggers |
| `notifications` | Avisos por usuario (Realtime) | Triggers |
| `audit_log` | Bitácora de seguridad | Triggers y funciones |
| `system_config` | `functions_url`, `email_hook_secret` (sólo service role) | Edge Function `setup` |

Enums: `app_role` (`solicitante`, `finanzas`, `admin`), `request_status` (`enviada`, `preaprobada`, `aprobada`, `rechazada`, `pagada`, `cancelada`), `payment_method` (`transferencia`, `tarjeta`).

### Seguridad (RLS)

- RLS activo en todas las tablas. Helpers en el schema `private` (no expuesto por la API): `is_finance()`, `is_admin()`, `can_operate()`, `can_view_department()`, `my_department()`, `current_fiscal_year()`, `department_available()`, `log_audit()`.
- Un colaborador lee sólo sus solicitudes; Finanzas/admin leen todas. No existe política de `UPDATE` sobre `payment_requests`.
- CLABE y tarjeta no son legibles por columna (`grant select` por columnas); se exponen enmascaradas (`bank_account_last4`) y completas sólo con `reveal_bank_details()`, que registra la consulta.
- `system_config`: RLS sin políticas y sin permisos para `anon`/`authenticated`.

### Funciones RPC (security definer)

| Función | Quién | Qué hace |
|---|---|---|
| `approve_request(id)` → texto | Finanzas/admin | Enviada → Aprobada, o Preaprobada si supera el umbral; Preaprobada → Aprobada (admin distinto). Nunca quien registró la solicitud (013) |
| `reject_request(id, motivo)` | Finanzas/admin | Desde enviada, preaprobada o aprobada |
| `mark_request_paid(id, referencia, ruta)` | Finanzas/admin | Aprobada → Pagada con comprobante. Nunca quien registró la solicitud (013) |
| `cancel_request(id)` | Solicitante | Enviada → Cancelada |
| `attach_invoice(id, ruta)` | Solicitante | Adjunta factura mientras está enviada |
| `reveal_bank_details(id)` | Solicitante o Finanzas | Devuelve CLABE/tarjeta y registra en bitácora |
| `get_budget_summary(año?)` | Todos (filtrado) | Asignado, ejercido, en trámite por área |
| `get_budget_breakdown(año?, área?)` | Todos (filtrado) | Ejercido y en trámite por cuenta |
| `get_status_summary(año?, área?)` | Todos (filtrado) | Conteo y monto por estatus |
| `get_department_requests(área, año?, estatus?, límite, offset)` | Finanzas o su área | Solicitudes del área (sin datos bancarios) |
| `get_fiscal_years()` | Todos | Años con presupuesto + el vigente |
| `get_branding()` | Anónimo | Nombre de empresa y `setup_completed` (pantalla de login) |

Año `null` = ejercicio vigente de `organization_settings`.

### Triggers clave

- `before_request_insert`: fuerza `requester_id`, área del perfil, ejercicio vigente y estatus `enviada`; valida área activa, cuenta autorizada y activa, fecha y presupuesto. Bloquea la fila de `budgets` (`FOR UPDATE`) para evitar sobregiros por concurrencia.
- `after_request_change`: escribe `request_events` y `notifications` (incluye aviso a administradores al preaprobar).
- `audit_request_status`, `audit_catalog`: bitácora de estatus, configuración y catálogos.
- `guard_budget`: impide bajar un presupuesto por debajo de lo usado o borrarlo con solicitudes.
- `notify_by_email` (en `notifications`): llama a la función `send-email` con `pg_net` si el correo está activo; nunca bloquea el flujo.
- `handle_new_user` (en `auth.users`): crea el perfil como `solicitante` sin área.

### Storage

Bucket privado `documents`, rutas `requests/{id}/factura-*` (sube el solicitante mientras está enviada) y `requests/{id}/comprobante-*` (sube Finanzas sobre aprobadas). Tipos PDF/XML/PNG/JPG, máximo 10 MB, URLs firmadas de 5 minutos.

## 5. Edge Functions

| Función | JWT | Autenticación | Uso |
|---|---|---|---|
| `admin-users` | no | Valida el token del usuario y su rol | `change_password`, `list`, `create`, `update`, `reset_password` |
| `setup` | no | Secreto `SETUP_TOKEN` + que no exista admin | Configuración inicial (una vez); escribe `system_config` |
| `send-email` | no | Encabezado `x-hook-secret` = `system_config.email_hook_secret` | Envía un aviso por Resend |

Secretos: `SETUP_TOKEN`, `RESEND_API_KEY`, `EMAIL_FROM`. La *service role key* sólo existe dentro de las funciones.

## 6. Frontend

- **Guardas de ruta** (`src/app/_layout.tsx`): sin sesión sólo `login` e `instalacion`; con sesión el grupo `(app)`. Mientras se lee la sesión guardada no se redirige (conserva la URL al recargar).
- **AuthProvider**: sesión, perfil, roles derivados (`isFinance`, `isAdmin`), `signIn` sólo con correo, limpieza del caché al cambiar de usuario, cierre por desactivación.
- **Datos**: cada dominio en `src/features/<dominio>/api.ts` expone hooks de TanStack Query; las mutaciones invalidan las llaves afectadas (`requests`, `budget`, `catalog`, `settings`…).
- **UI**: componentes en `src/components/ui.tsx` (Screen, Title, Card, Field, Button, Chips, MultiChips, Toggle, StatusBadge…). Responsivo con `useResponsive()` (celular < 640 px, escritorio ≥ 1024 px). Evita `Link asChild` con estilos en arreglo sobre `Pressable` (falla en web); usa `Pressable` + `router.push`.
- **Errores**: `toUserMessage()` traduce errores de Postgres/Supabase a mensajes en español.
- **Exportación**: `src/lib/exportCsv.ts` (CSV con BOM, protección contra inyección de fórmulas) y `src/features/reports/export.ts`.
- **Manuales en la app**: `docs/MANUAL_USUARIO.md` y `docs/MANUAL_CLIENTE.md` se copian a `src/content/manuals.ts` con `node scripts/sync-manuals.mjs` (se ejecuta también en el build de Vercel) y se muestran con `src/components/Markdown.tsx`. **Nunca** agregues este manual de desarrollador a ese script.

## 7. Desarrollo local

```bash
npm install
cp .env.example .env          # URL y llave publishable de un proyecto de pruebas
npm run web                   # http://localhost:8081
```

Comandos: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build:web`, `node scripts/sync-manuals.mjs`.

Usa siempre un proyecto de Supabase de pruebas (la demo o uno propio), nunca el de un cliente.

## 8. Flujo de cambios

1. **Base de datos**: crea un archivo nuevo en `supabase/migrations/` con prefijo de fecha y número consecutivo (`AAAAMMDDHHMMSS_013_descripcion.sql`). Nunca edites una migración ya aplicada.
2. Escribe migraciones **compatibles hacia atrás**: la versión anterior de la app debe seguir funcionando mientras se publica la nueva.
3. Si cambias el tipo de retorno o los valores por omisión de una función, haz `drop function` y vuelve a crearla con sus `grant`.
4. Toda función nueva expuesta: `security definer`, `set search_path = ''`, revisión de rol al inicio, `revoke … from public, anon` y `grant … to authenticated`.
5. Regenera los tipos: `supabase gen types typescript --project-id <id> > src/types/database.ts`.
6. Prueba las reglas con SQL actuando como usuarios reales:

```sql
select set_config('request.jwt.claims',
  json_build_object('sub', (select id from profiles where email = 'ti@demo.mx'), 'role', 'authenticated')::text, true);
set local role authenticated;
-- … operaciones a probar …
reset role;
```

   Envuelve las pruebas en un bloque `do $$ … raise exception 'ROLLBACK' $$` para no dejar datos.

7. Revisa **Supabase → Advisors** (seguridad y rendimiento).
8. Actualiza los manuales afectados en `docs/` y ejecuta `node scripts/sync-manuals.mjs`.
9. Commit y push a `main`; despliega migraciones en cada cliente antes de que Vercel publique (ver `INSTALACION.md` y el manual de operación).

## 9. Convenciones

- Textos de la interfaz en español; código y nombres de base de datos en inglés.
- Montos `numeric(14,2)` en la base; en el cliente redondea a centavos al restar (`Math.round(x * 100) / 100`).
- Fechas de factura como `date`; se muestran en hora local para no recorrer el día.
- No guardes secretos en el repositorio: `.env`, `CREDENCIALES*.md` están en `.gitignore`.
- Cada acción sensible nueva debe registrarse en `audit_log` y tener su etiqueta en `AUDIT_LABEL` (`src/features/users/api.ts`).

## 10. Pruebas

- Unitarias: `src/lib/__tests__` (CLABE, Luhn, saneadores de entrada).
- Reglas de negocio: SQL con identidades reales (sección 8).
- Carga funcional: `supabase/tests/generar_prueba_extensiva.py` genera ~100 solicitudes en todos los estatus.
- Pendiente recomendado: E2E con Playwright y pruebas de RLS con pgTAP.

## 11. Hoja de ruta técnica

- MFA (TOTP) obligatorio para Finanzas y administradores.
- Lectura del XML CFDI y validación ante el SAT.
- Catálogo de proveedores con cuentas guardadas.
- Presupuesto por cuenta y por mes.
- Cifrado de datos bancarios en reposo (Vault) e importación masiva desde Excel.
- Exportación `.xlsx` nativa y app móvil (Expo para iOS/Android).
