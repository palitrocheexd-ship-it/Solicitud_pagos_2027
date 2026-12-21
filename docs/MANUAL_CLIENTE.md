# Manual del cliente

Guía para la empresa que contrata la plataforma de Control de Pagos y Presupuesto: qué incluye el servicio, cómo se pone en marcha, qué le toca a cada parte y cómo se protege su información.

## Qué es el servicio

Una plataforma web para controlar las solicitudes de pago a proveedores y el presupuesto por área. Sustituye el flujo de hojas de cálculo y correos: el colaborador registra la solicitud, Finanzas la aprueba y la paga con comprobante, y el gasto se refleja al instante en el presupuesto de su área.

Se usa desde cualquier navegador moderno (Chrome, Edge, Safari o Firefox) en computadora, tableta o celular. No requiere instalar nada en los equipos de la empresa.

## Qué incluye

- Instalación **dedicada** para tu empresa: tu propia base de datos, tus propios usuarios y tu propio sitio web. Tu información no se comparte con otros clientes.
- Solicitudes de pago con validación de factura, RFC, CLABE y tarjeta, y factura adjunta.
- Flujo de aprobación de Finanzas, con segunda firma opcional para montos grandes.
- Registro de pagos con referencia y comprobante.
- Dashboard de presupuesto por área y por cuenta, con consulta de ejercicios anteriores.
- Configuración desde la app: áreas, cuentas presupuestales, presupuestos por año y usuarios.
- Avisos dentro de la plataforma y, si se activa, por correo.
- Exportación de reportes a Excel.
- Bitácora de seguridad con las acciones sensibles.
- Actualizaciones de la plataforma y soporte técnico según el acuerdo de servicio.

## Responsabilidades

| Tema | Tu empresa | El proveedor del servicio |
|---|---|---|
| Alojamiento, disponibilidad y actualizaciones | — | Sí |
| Respaldos de la base de datos | — | Sí |
| Configuración inicial | Proporciona áreas, cuentas, presupuestos y usuarios | Acompaña la carga y la capacitación |
| Alta y baja de usuarios | Sí, desde la app | Soporte si se requiere |
| Presupuestos y cambio de ejercicio | Sí, desde la app | Soporte si se requiere |
| Aprobaciones y pagos | Sí (Finanzas y administradores) | Nunca interviene en la operación |
| Pagos bancarios | Sí, en su banca; la plataforma sólo los registra | — |
| Contraseñas | Cada usuario cuida la suya | Nunca las conoce ni las solicita |

## Puesta en marcha

1. **Datos de arranque**: nombre de la empresa, ejercicio fiscal vigente, tasa de IVA, lista de áreas, lista de cuentas presupuestales con las áreas que pueden usar cada una, presupuesto anual por área y lista de usuarios (nombre, correo, rol y área).
2. **Dirección de la plataforma**: una dirección asignada por el proveedor o un subdominio propio (por ejemplo `pagos.tuempresa.com`); en ese caso tu área de sistemas agrega un registro DNS que se te indicará.
3. **Configuración inicial**: en una llamada, tu administrador crea su propia cuenta con su contraseña. El proveedor nunca la conoce.
4. **Carga de catálogos y usuarios**: tu administrador, con acompañamiento del proveedor.
5. **Capacitación**: una sesión para administradores y Finanzas, y una breve para colaboradores (el manual de usuario está dentro de la plataforma en **Ayuda**).
6. **Prueba**: una solicitud de bajo monto de punta a punta antes de operar en real.

Recomendación: nombra al menos **dos administradores**; son necesarios si activas la segunda firma por montos. Si alguien de Finanzas también registra solicitudes, debe haber otra persona de Finanzas o un administrador que las apruebe y las pague.

## Reglas que la plataforma garantiza

- Ninguna solicitud puede rebasar el presupuesto disponible de su área.
- Cada área sólo usa las cuentas que el administrador le autoriza.
- Sólo Finanzas o un administrador aprueban y registran pagos; un pago exige referencia y comprobante.
- Nadie aprueba ni paga sus propias solicitudes: si alguien de Finanzas o un administrador registra una, la aprueba y la paga otra persona.
- Con la segunda firma activa, la autorización final la da un administrador distinto a quien preaprobó.
- Cada cambio de estatus queda registrado con fecha y responsable.

## Seguridad y privacidad

- Acceso sólo con usuario y contraseña creados por tu administrador; no existe registro abierto.
- Contraseñas de 12 caracteres o más, cambio obligatorio de la contraseña temporal, bloqueo tras intentos fallidos y cierre de sesión por inactividad.
- Cada persona ve sólo lo que su perfil permite: un colaborador no ve las solicitudes de otras personas.
- Los datos bancarios se muestran enmascarados; ver el número completo queda registrado en la bitácora.
- Facturas y comprobantes se guardan en un almacenamiento privado con acceso controlado.
- La conexión es cifrada (HTTPS).
- La bitácora de seguridad registra altas, cambios de usuarios, contraseñas, consultas de datos bancarios, aprobaciones, pagos, rechazos y cambios de configuración.

## Operación anual

- **Cambio de ejercicio**: antes de iniciar el año, el administrador captura los presupuestos del año nuevo (o copia los del año anterior) y cambia el ejercicio vigente en Configuración → Empresa.
- **Rotación de personal**: desactiva de inmediato a quien deja la empresa; su historial se conserva.
- **Revisión periódica**: revisa la bitácora y los usuarios activos al menos una vez al mes.

## Soporte

| Tipo de solicitud | Ejemplos | Canal |
|---|---|---|
| Uso de la plataforma | Cómo registrar, aprobar o configurar | Manual de usuario en **Ayuda**; si persiste, soporte |
| Incidencia | Error, pantalla en blanco, correos que no llegan | Soporte: [correo de soporte] · [teléfono] |
| Cambio o mejora | Nuevo reporte, ajuste de flujo | Solicitud por correo; se cotiza aparte si no está incluida |

Horario de atención: [horario]. Al reportar una incidencia incluye: usuario, pantalla, folio de la solicitud (si aplica), hora aproximada y captura de pantalla.

## Tus datos

- La información es de tu empresa.
- En cualquier momento puedes exportar solicitudes y presupuestos a Excel desde la plataforma.
- Al terminar el servicio, el proveedor entrega una copia completa de la base de datos y de los archivos adjuntos y, tras el plazo acordado, elimina la instalación.
