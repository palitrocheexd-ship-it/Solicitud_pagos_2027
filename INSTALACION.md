# Guía de instalación para un cliente nuevo

Cada empresa cliente tiene **su propia instalación**: su propio proyecto de Supabase (base de datos, archivos y usuarios) y su propio sitio en Vercel. Ningún dato se comparte entre clientes.

Tiempo estimado: 30–45 minutos.

## Lo que necesitas

| Servicio | Para qué | Plan sugerido |
|---|---|---|
| [Supabase](https://supabase.com) | Base de datos, inicio de sesión, archivos, funciones | Pro para producción (respaldos diarios y sin pausa por inactividad) |
| [Vercel](https://vercel.com) | Publicar la app web | Hobby o Pro |
| [Resend](https://resend.com) (opcional) | Avisos por correo | Gratis hasta 3,000 correos/mes; requiere verificar el dominio del cliente |
| Node 20+ y [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started) | Aplicar migraciones y desplegar funciones | — |

## 1. Base de datos (Supabase)

1. Crea un proyecto nuevo en Supabase (región cercana al cliente, p. ej. `us-east-1`). Guarda la contraseña de la base.
2. Desde la carpeta del repositorio:

   ```bash
   supabase login
   supabase link --project-ref <ID_DEL_PROYECTO>
   supabase db push                # aplica todas las migraciones de supabase/migrations en orden
   ```

   No ejecutes `supabase/ejemplos/catalogo_ejemplo.sql` en un cliente real: es sólo para demostraciones.

3. En el panel de Supabase → *Authentication → Providers → Email*: desactiva *Allow new users to sign up* (sólo el administrador crea cuentas), sube la longitud mínima de contraseña a 12 y activa *Leaked password protection*.

## 2. Funciones del servidor

```bash
supabase functions deploy admin-users --no-verify-jwt
supabase functions deploy setup --no-verify-jwt
supabase functions deploy send-email --no-verify-jwt
```

Las tres validan por su cuenta a quien las llama (token de sesión, código de instalación o secreto interno).

Define los secretos (Supabase → *Edge Functions → Secrets*, o por CLI):

| Secreto | Obligatorio | Valor |
|---|---|---|
| `SETUP_TOKEN` | Sí | Un código aleatorio de 16+ caracteres que sólo conoces tú; se usa una vez en la configuración inicial. Ej.: `openssl rand -hex 24` |
| `RESEND_API_KEY` | Para correo | Llave de Resend |
| `EMAIL_FROM` | Para correo | Remitente verificado, p. ej. `Pagos ACME <avisos@acme.com>` |

```bash
supabase secrets set SETUP_TOKEN=<código> RESEND_API_KEY=<llave> EMAIL_FROM="Pagos ACME <avisos@acme.com>"
```

## 3. Sitio web (Vercel)

1. Importa el repositorio en Vercel como proyecto nuevo (uno por cliente). `vercel.json` ya define el build, la carpeta `dist` y las cabeceras de seguridad.
2. Variables de entorno del proyecto:
   - `EXPO_PUBLIC_SUPABASE_URL` = `https://<ID_DEL_PROYECTO>.supabase.co`
   - `EXPO_PUBLIC_SUPABASE_KEY` = la llave *publishable* (Supabase → *Settings → API Keys*)
3. Deploy. Opcional: dominio propio del cliente (p. ej. `pagos.acme.com`) en *Settings → Domains*.

## 4. Configuración inicial (en la app)

1. Abre el sitio. La pantalla de inicio muestra **«Instalación nueva · Configurar instalación»**.
2. Captura el **código de instalación** (`SETUP_TOKEN`), el nombre de la empresa, el ejercicio fiscal vigente y los datos del primer administrador.
3. La app crea al administrador, inicia sesión y deshabilita la pantalla de instalación para siempre (no funciona si ya existe un administrador).

Después de esto, puedes borrar el secreto `SETUP_TOKEN` si quieres.

## 5. Puesta en marcha (lo hace el administrador del cliente)

En **Configuración**:

1. **Empresa**: IVA, aprobación por montos (umbral para segunda firma), avisos por correo y la dirección de la app.
2. **Áreas**: alta de departamentos.
3. **Cuentas**: alta de cuentas presupuestales y qué áreas pueden usar cada una.
4. **Presupuestos**: monto asignado por área para el ejercicio (y el siguiente, cuando toque; botón «Copiar montos del año anterior»).

En **Usuarios**: alta de Finanzas, administradores y colaboradores (cada colaborador con su área). Cada uno recibe una contraseña temporal que debe cambiar al entrar.

Para que la **aprobación por montos** funcione se necesitan al menos **dos administradores**: Finanzas (o un admin) preaprueba y otro administrador da la segunda firma.

## 6. Cambio de ejercicio fiscal

Al iniciar el año: *Configuración → Presupuestos* → asigna los montos del nuevo año → *Configuración → Empresa* → cambia el **ejercicio fiscal vigente**. Las solicitudes nuevas se cargan al ejercicio vigente; los años anteriores siguen consultándose en el dashboard con el selector de año.

## 7. Operación y soporte

- **Respaldos**: plan Pro de Supabase (diarios); para recuperación a un punto en el tiempo, activa PITR.
- **Bitácora**: *Usuarios → Bitácora de seguridad* registra altas, cambios de configuración, catálogos, presupuestos, aprobaciones, pagos y consultas de datos bancarios.
- **Actualizaciones**: al publicar una versión nueva, aplica las migraciones nuevas en cada cliente (`supabase db push`), despliega funciones si cambiaron y redeploya en Vercel.
- **Correo que no llega**: revisa en Supabase → *Edge Functions → send-email → Logs*; sin `RESEND_API_KEY`/`EMAIL_FROM` responde «Correo no configurado» y los avisos siguen llegando dentro de la app.
