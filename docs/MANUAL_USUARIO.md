# Manual de usuario

Guía para las personas que usan la plataforma de Control de Pagos y Presupuesto en la empresa: colaboradores, Finanzas y administradores.

## Perfiles

| Perfil | Qué hace |
|---|---|
| Colaborador | Registra solicitudes de pago con las cuentas de su área, adjunta la factura, da seguimiento y descarga el comprobante. Sólo ve lo suyo y el presupuesto de su área. |
| Finanzas | Revisa la bandeja, aprueba o rechaza, registra pagos con comprobante, consulta el dashboard de todas las áreas y exporta reportes. |
| Administrador | Todo lo de Finanzas, más la configuración de la empresa, áreas, cuentas, presupuestos, usuarios, la segunda firma de montos grandes y la bitácora. |

## Primeros pasos

1. Abre la dirección de la plataforma de tu empresa (te la da el administrador).
2. Escribe tu **correo** completo y la **contraseña temporal** que te entregaron.
3. La primera vez la plataforma te pide **cambiar la contraseña**. La nueva debe tener 12 caracteres o más, con mayúsculas, minúsculas, número y símbolo, y no puede contener tu usuario del correo.
4. Ya dentro, la barra superior muestra las secciones de tu perfil. En celular, el menú se abre con el botón ☰.

| Sección | Quién la ve | Para qué |
|---|---|---|
| Bandeja | Finanzas y administrador | Revisar y procesar solicitudes de todas las áreas |
| Mis solicitudes | Todos | Las solicitudes que tú registraste |
| Dashboard | Todos | Presupuesto del ejercicio |
| Usuarios | Administrador | Altas, roles, desactivación y bitácora |
| Configuración | Administrador | Empresa, áreas, cuentas y presupuestos |
| Ayuda | Todos | Este manual y el manual del cliente |
| Avisos | Todos | Notificaciones; el número indica las no leídas |
| Tu nombre | Todos | Mi cuenta: datos, último acceso y cambio de contraseña |

**Seguridad de la sesión**

- Tras 5 intentos fallidos el inicio de sesión se bloquea unos minutos.
- Después de 15 minutos sin actividad la sesión se cierra sola.
- Si olvidas la contraseña, pide al administrador que la restablezca: recibirás otra temporal.

## Ciclo de una solicitud

1. **Enviada**: el colaborador la registra. Aparta presupuesto (en trámite).
2. **Preaprobada**: sólo si el monto supera el umbral de la empresa; falta la segunda firma de otro administrador.
3. **Aprobada · por pagar**: Finanzas la aprobó.
4. **Pagada**: Finanzas registró el pago con referencia y comprobante. Cuenta como ejercido.
5. **Rechazada**: Finanzas la rechazó con un motivo. Libera el monto.
6. **Cancelada**: el colaborador la canceló mientras estaba Enviada. Libera el monto.

**Fórmulas del presupuesto**: Ejercido = pagos confirmados. En trámite = enviadas, preaprobadas y aprobadas sin pagar. Disponible = Asignado − Ejercido − En trámite.

## Colaborador

### Registrar una solicitud

1. Ve a **Mis solicitudes → + Nueva solicitud**.
2. Revisa la tarjeta **Disponible para solicitar**. Si está en rojo con «Presupuesto agotado», no podrás registrar nada hasta que se libere monto o se amplíe el presupuesto.
3. Llena los datos de la factura:
    - **No. de factura**: letras, números, guion y diagonal. No se acepta «PENDIENTE».
    - **Fecha de factura**: con el calendario; no puede ser futura.
    - **Proveedor** y, opcional, **RFC**.
    - **Concepto**: qué se compró o qué servicio se recibió.
4. Elige la **cuenta presupuestal**. Sólo aparecen las autorizadas para tu área.
5. Adjunta la **factura** (PDF, XML o imagen, máximo 10 MB). También puedes adjuntarla después, mientras la solicitud esté Enviada.
6. Captura el **subtotal**. El IVA se calcula solo; desmarca la casilla si la factura trae otro impuesto y captúralo a mano.
7. Datos bancarios del beneficiario: **CLABE** de 18 dígitos (se valida y se sugiere el banco) o **tarjeta** de 16 dígitos, más **titular** y **banco**.
8. Pulsa **Enviar a Finanzas**. La solicitud recibe un folio (#) y Finanzas recibe un aviso.

### Seguimiento, cancelación y comprobante

- **Mis solicitudes** muestra todas tus solicitudes; filtra por estatus.
- En el detalle, **Seguimiento** muestra cada cambio con fecha y responsable.
- Recibes un aviso cuando tu solicitud es preaprobada, aprobada, pagada o rechazada (con el motivo).
- Mientras esté Enviada puedes pulsar **Cancelar solicitud**. Después de aprobada, pide a Finanzas que la rechace.
- Cuando esté Pagada, el detalle muestra la referencia y el botón **Ver comprobante de pago**.
- En **Dashboard** ves el presupuesto de tu área, el desglose por cuenta y las solicitudes del área (sólo abres las tuyas).

## Finanzas

### Revisar la bandeja

- **Bandeja** muestra por omisión las Enviadas. Cada fila indica folio, fecha, factura, quién solicitó y su área, proveedor, monto y estatus.
- Filtra por estatus o busca por nombre del solicitante.
- La CLABE o tarjeta aparece enmascarada. **Mostrar completo** revela el número y deja registro en la bitácora; úsalo sólo al pagar.

### Aprobar

1. Abre la solicitud y pulsa **Aprobar para pago**.
2. Si el monto no supera el umbral, queda **Aprobada · por pagar**.
3. Si lo supera, queda **Preaprobada** y los administradores reciben un aviso. Un administrador distinto a quien preaprobó pulsa **Dar segunda autorización**. El filtro **Por autorizar** muestra las pendientes de esa firma.

Nadie aprueba ni paga lo que registró: si tú registraste la solicitud, no verás **Aprobar para pago**, **Dar segunda autorización** ni el registro del pago; debe hacerlo otra persona de Finanzas o un administrador.

### Registrar el pago

1. Haz la transferencia o el cargo en tu banca.
2. En la solicitud aprobada, captura la **referencia o clave de rastreo**.
3. Pulsa **Adjuntar comprobante** y elige el archivo del pago.
4. Pulsa **Confirmar pago**. La solicitud pasa a Pagada, cuenta como ejercido y el solicitante recibe su comprobante.

### Rechazar

Desde Enviada, Preaprobada o Aprobada: pulsa **Rechazar**, escribe el motivo (mínimo 5 caracteres) y confirma. Un rechazo no se puede deshacer; el colaborador debe registrar una solicitud nueva.

### Dashboard y reportes

- El **Dashboard** muestra totales, conteo por estatus, una tarjeta por área (en rojo si está agotada) con **Ver desglose**, y el desglose por cuenta. El selector de año consulta otros ejercicios.
- **Bandeja → Exportar a Excel** descarga las solicitudes del filtro activo (incluye quién aprobó, quién pagó, referencia y motivo de rechazo).
- **Dashboard → Exportar a Excel** descarga el presupuesto por área y por cuenta del año elegido.

## Administrador

### Puesta en marcha (en este orden)

1. **Configuración → Empresa**: nombre, ejercicio fiscal vigente, IVA, aprobación por montos y avisos por correo.
2. **Configuración → Áreas**: alta de cada departamento.
3. **Configuración → Cuentas**: alta de cada cuenta presupuestal y qué áreas la pueden usar.
4. **Configuración → Presupuestos**: monto asignado a cada área en el ejercicio vigente.
5. **Usuarios**: alta de Finanzas, de un segundo administrador y de los colaboradores con su área.
6. Prueba con una solicitud de bajo monto: registrar, aprobar, pagar y revisar el dashboard.

### Configuración → Empresa

| Dato | Qué controla |
|---|---|
| Nombre de la empresa | Barra superior, inicio de sesión y correos |
| Ejercicio fiscal vigente | Año al que se cargan las solicitudes nuevas |
| IVA (%) | Tasa del cálculo automático |
| Segunda autorización y monto | Solicitudes con total mayor al monto necesitan la firma de otro administrador |
| Avisos por correo | Envía también por correo cada aviso |
| Dirección de la app | Liga «Ver solicitud» de los correos |

Para la segunda firma se necesitan al menos **dos administradores**.

### Áreas, cuentas y presupuestos

- **Áreas**: agregar, renombrar, desactivar (deja de registrar solicitudes y no se asigna a usuarios nuevos) o borrar (sólo si nunca tuvo usuarios, solicitudes ni presupuestos).
- **Cuentas**: clave, nombre, áreas autorizadas y activa/inactiva. Una cuenta inactiva no aparece al registrar. Sólo se borra si ninguna solicitud la usa.
- **Presupuestos**: elige el año, captura el monto de cada área y pulsa **Guardar**. No se puede bajar por debajo de lo pagado más lo que está en trámite. **Copiar montos del año anterior** llena un año vacío de golpe.

### Cambio de ejercicio fiscal (cada año)

1. **Presupuestos**: elige el año nuevo y captura o copia los montos.
2. **Empresa**: cambia el **ejercicio fiscal vigente** y guarda.
3. Las solicitudes aprobadas del año anterior se pueden pagar normalmente y cuentan en su año.

### Usuarios y bitácora

1. **Nuevo usuario**: nombre, correo, rol y área (obligatoria para colaboradores) → **Crear usuario**.
2. Copia la **contraseña temporal** (se muestra una sola vez) y entrégala por un canal privado.
3. **Editar** cambia nombre, rol o área. **Restablecer contraseña** genera otra temporal.
4. **Desactivar** bloquea el acceso de inmediato; sus solicitudes se conservan. **Reactivar** lo revierte.
5. **Bitácora de seguridad** muestra las últimas 100 acciones sensibles: usuarios, contraseñas, consultas de datos bancarios, aprobaciones, pagos, rechazos y cambios de configuración, con quién y cuándo.

## Solución de problemas

| Mensaje o síntoma | Qué hacer |
|---|---|
| Correo o contraseña incorrectos | Revisa los datos o pide al administrador restablecer la contraseña |
| Tu cuenta está desactivada | El administrador debe reactivarla |
| Sin área asignada | El administrador debe asignarte un área |
| No aparecen cuentas al registrar | El administrador debe asignar cuentas activas a tu área |
| Tu área no tiene presupuesto asignado | El administrador debe capturar el presupuesto del ejercicio vigente |
| El monto excede el presupuesto disponible | Pide ampliar el presupuesto o que se liberen solicitudes que ya no proceden |
| La segunda autorización debe darla otra persona | Otro administrador debe dar la segunda firma |
| No puedes aprobar una solicitud que registraste tú | Otra persona de Finanzas o un administrador debe aprobarla |
| No puedes registrar el pago de una solicitud que registraste tú | Otra persona de Finanzas o un administrador debe registrar el pago |
| No se puede borrar porque ya está en uso | Desactiva el área o la cuenta en lugar de borrarla |
| No se abre la factura o el comprobante | Permite ventanas emergentes en tu navegador |
| Pantalla en blanco o error inesperado | Recarga la página; si sigue, avisa a soporte |
