# Prueba extensiva (sólo entorno de pruebas)

`generar_prueba_extensiva.py` genera los SQL de la prueba de carga funcional:
98 solicitudes (PX-001…PX-098) registradas por los colaboradores reales de cada
área (TI, Operaciones, Comercial, Administración) y procesadas por Finanzas y por
el administrador: 44 pagadas, 28 aprobadas, 15 rechazadas, 6 canceladas, 5 enviadas.

Cada bloque se ejecuta con la identidad del usuario (`request.jwt.claims` +
`set role authenticated`), así que aplican RLS, triggers y las RPC de estatus.

Escenario de presupuesto agotado (TI, ejecutado aparte, folios PX-B01…PX-B06):
una solicitud de 300,000 pagada, otra exacta al remanente, intentos por 40,000,
0.01 y 116 bloqueados con "excede el presupuesto disponible", un rechazo que
libera el monto y una nueva solicitud que vuelve a ocuparlo. Final: TI libre = 0.

Los pagos de prueba apuntan a `comprobante-prueba.pdf`, que no existe en Storage:
"Ver comprobante" fallará en esas solicitudes.
