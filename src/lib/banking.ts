// Reglas bancarias puras (sin dependencias) compartidas por formulario y pruebas.

/** Dígito verificador de CLABE (pesos 3,7,1 módulo 10). Misma regla que public.is_valid_clabe. */
export function isValidClabe(value: string): boolean {
  if (!/^\d{18}$/.test(value)) return false;
  const weights = [3, 7, 1];
  let sum = 0;
  for (let i = 0; i < 17; i++) sum += (Number(value[i]) * weights[i % 3]!) % 10;
  return (10 - (sum % 10)) % 10 === Number(value[17]);
}

/** Algoritmo de Luhn. Misma regla que public.is_valid_card. */
export function isValidCard(value: string): boolean {
  if (!/^\d{15,16}$/.test(value)) return false;
  let sum = 0;
  for (let i = 0; i < value.length; i++) {
    let d = Number(value[value.length - 1 - i]);
    if (i % 2 === 1) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  return sum % 10 === 0;
}

/** Banco a partir de los 3 primeros dígitos de la CLABE (catálogo ABM, principales). */
const BANKS: Record<string, string> = {
  '002': 'Banamex',
  '012': 'BBVA México',
  '014': 'Santander',
  '021': 'HSBC',
  '030': 'BanBajío',
  '036': 'Inbursa',
  '042': 'Mifel',
  '044': 'Scotiabank',
  '058': 'Banregio',
  '062': 'Afirme',
  '072': 'Banorte',
  '127': 'Banco Azteca',
  '130': 'Compartamos',
  '137': 'BanCoppel',
  '138': 'Ualá',
  '638': 'Nu México',
  '646': 'STP',
  '722': 'Mercado Pago',
};
export const bankFromClabe = (clabe: string) => BANKS[clabe.slice(0, 3)];
