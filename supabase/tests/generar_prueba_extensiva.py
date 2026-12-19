"""Genera el SQL de la prueba extensiva (~100 solicitudes) con reglas reales: cada insert se ejecuta con la identidad del usuario."""
import random, json
random.seed(2027)

def clabe(prefix3):
    body = prefix3 + ''.join(random.choice('0123456789') for _ in range(14))
    w = [3, 7, 1]; s = sum((int(d) * w[i % 3]) % 10 for i, d in enumerate(body))
    return body + str((10 - s % 10) % 10)

def card():
    body = '4' + ''.join(random.choice('0123456789') for _ in range(14))
    digits = [int(c) for c in body]; total = 0
    for i, d in enumerate(reversed(digits)):
        if i % 2 == 0: d *= 2; d = d - 9 if d > 9 else d
        total += d
    return body + str((10 - total % 10) % 10)

BANKS = [('012', 'BBVA México'), ('002', 'Banamex'), ('072', 'Banorte'), ('014', 'Santander'), ('036', 'Inbursa'), ('030', 'BanBajío')]
CATALOG = {
  '5100': [('Taller Galindo', 'Servicio y afinación camioneta de reparto'), ('Omar García Ruíz', 'Reparaciones y pintura de oficina'), ('Sidytec', 'Mantenimiento de cámaras de seguridad'), ('Jardinería Salinas', 'Jardinería y fumigación')],
  '5200': [('Papelería Centro', 'Papelería y consumibles'), ('Office Depot', 'Tóner y hojas'), ('Banbajío Fondeo 5954', 'Fondeo para compra de insumos')],
  '5300': [('Akuasul', 'Geles para ultrasonido'), ('Medical Supply MX', 'Guantes y material de curación'), ('IMUMR SC', 'Taller Doppler')],
  '5400': [('iMagic Colors', 'Insumos IT'), ('JRL Market', 'Micas y accesorios para celulares'), ('Dell México', 'Laptops para el área'), ('Cyberpuerta', 'Monitores y periféricos'), ('Microsoft', 'Licencias de software')],
  '5500': [('One Card', 'Fondeo para viáticos'), ('Logística Empresarial', 'Fondeo viáticos aplicacionista'), ('Aeroméxico', 'Vuelos para visita a cliente')],
  '5600': [('SONECOM A.C.', 'Congreso SONECOM 2027'), ('Asoc. Iberoamericana de Rehabilitación', 'Congreso COMEFYR'), ('Platzi', 'Cursos de capacitación')],
  '5700': [('Persianas Quantum', 'Compra e instalación de persianas'), ('Organizadores MX', 'Estantes para oficina'), ('Muebles Steelcase', 'Sillas ergonómicas')],
  '5800': [('Despacho Contable Ruiz', 'Honorarios contables'), ('Consultoría TI SA', 'Consultoría de infraestructura'), ('Notaría 45', 'Servicios notariales')],
  '5900': [('Imprenta Rápida', 'Tarjetas de presentación'), ('Meta Ads', 'Campaña publicitaria'), ('Lonas y Display', 'Material para stand')],
}
USERS = {
  'TI': ('ti@demo-edan.mx', ['5200', '5400', '5500', '5600', '5800'], 24),
  'Operaciones': ('operaciones@demo-edan.mx', ['5100', '5200', '5300', '5500', '5700'], 30),
  'Comercial': ('comercial@demo-edan.mx', ['5200', '5500', '5600', '5900'], 24),
  'Administración': ('admin1@demo-edan.mx', ['5100', '5200', '5600', '5700', '5800'], 20),
}

reqs = []; n = 0
for dept, (email, items, count) in USERS.items():
    for _ in range(count):
        n += 1
        code = random.choice(items); supplier, concept = random.choice(CATALOG[code])
        sub = round(random.choice([random.uniform(300, 3000), random.uniform(3000, 15000), random.uniform(15000, 45000)]), 2)
        iva = round(sub * 0.16, 2) if random.random() < 0.85 else 0
        day = random.randint(1, 49)  # 1-nov-2026 .. 19-dic-2026
        import datetime
        date = (datetime.date(2026, 11, 1) + datetime.timedelta(days=day - 1)).isoformat()
        if random.random() < 0.85:
            pref, bank = random.choice(BANKS); method, cl, cd = 'transferencia', clabe(pref), None
        else:
            bank = random.choice(['BBVA México', 'Banorte']); method, cl, cd = 'tarjeta', None, card()
        r = random.random()
        fate = 'pagar' if r < 0.50 else 'rechazar' if r < 0.65 else 'aprobar' if r < 0.80 else 'cancelar' if r < 0.88 else 'enviada'
        reqs.append(dict(n=n, dept=dept, email=email, code=code, supplier=supplier, concept=concept, sub=sub, iva=iva,
                         date=date, method=method, clabe=cl, card=cd, bank=bank, fate=fate, inv=f'PX-{n:03d}'))

q = lambda v: 'null' if v is None else "'" + str(v).replace("'", "''") + "'"
def as_user(email): return (f"select set_config('request.jwt.claims', json_build_object('sub',(select id from profiles where email='{email}'),'role','authenticated')::text, false);\nset role authenticated;\n")

out = []
for dept, (email, _, _) in USERS.items():
    rows = [r for r in reqs if r['email'] == email]
    vals = ',\n'.join(
        f"((select id from budget_items where code='{r['code']}'),{q(r['inv'])},{q(r['date'])},{q(r['supplier'])},{q(r['concept'])},{r['sub']},{r['iva']},'{r['method']}',{q(r['supplier'])},{q(r['bank'])},{q(r['clabe'])},{q(r['card'])})"
        for r in rows)
    out.append(as_user(email) + "insert into payment_requests(budget_item_id,invoice_number,invoice_date,supplier_name,concept,subtotal,tax_amount,payment_method,beneficiary_name,bank_name,clabe,card_number) values\n" + vals + ";\nreset role;\n")
open('/home/claude/pruebas/01_insert.sql', 'w').write('\n'.join(out))

# Cancelaciones (por el propio solicitante)
c = []
for r in reqs:
    if r['fate'] == 'cancelar':
        c.append(as_user(r['email']) + f"select cancel_request((select id from payment_requests where invoice_number='{r['inv']}'));\nreset role;")
open('/home/claude/pruebas/02_cancel.sql', 'w').write('\n'.join(c))

# Finanzas (Laura) y admin1 alternan: aprobar / rechazar / pagar
REASONS = ['Factura no coincide con la cotización autorizada.', 'Falta orden de compra firmada.', 'Proveedor no dado de alta en el padrón.', 'Monto duplicado con solicitud previa.', 'Concepto fuera de política de gastos.']
f = []
for i, r in enumerate(reqs):
    actor = 'finanzas@demo-edan.mx' if i % 3 else 'admin1@demo-edan.mx'
    rid = f"(select id from payment_requests where invoice_number='{r['inv']}')"
    if r['fate'] == 'rechazar':
        f.append(as_user(actor) + f"select reject_request({rid}, {q(random.choice(REASONS))});\nreset role;")
    elif r['fate'] in ('aprobar', 'pagar'):
        stmt = f"select approve_request({rid});"
        if r['fate'] == 'pagar':
            stmt += f"\nselect mark_request_paid({rid}, 'SPEI {random.randint(10**9, 10**10-1)}', 'requests/'||{rid}||'/comprobante-prueba.pdf');"
        f.append(as_user(actor) + stmt + "\nreset role;")
open('/home/claude/pruebas/03_finanzas.sql', 'w').write('\n'.join(f))

from collections import Counter
print(len(reqs), Counter(r['fate'] for r in reqs), Counter(r['dept'] for r in reqs))
print('total solicitado', round(sum(r['sub'] + r['iva'] for r in reqs), 2))
for name in ['01_insert', '02_cancel', '03_finanzas']:
    import os; print(name, os.path.getsize(f'/home/claude/pruebas/{name}.sql'))
