import { bankFromClabe, isValidCard, isValidClabe } from '../banking';

describe('isValidClabe', () => {
  it('acepta CLABEs reales con dígito verificador correcto', () => {
    expect(isValidClabe('012180014083060958')).toBe(true);
    expect(isValidClabe('036060500608622721')).toBe(true);
    expect(isValidClabe('002180702004724362')).toBe(true);
  });
  it('rechaza longitud, letras y dígito verificador incorrecto', () => {
    expect(isValidClabe('01218001408306095')).toBe(false);
    expect(isValidClabe('01218001408306095X')).toBe(false);
    expect(isValidClabe('012180014083060959')).toBe(false);
  });
});

describe('isValidCard', () => {
  it('valida con Luhn', () => {
    expect(isValidCard('4111111111111111')).toBe(true);
    expect(isValidCard('4111111111111112')).toBe(false);
    expect(isValidCard('1234')).toBe(false);
  });
});

describe('bankFromClabe', () => {
  it('identifica el banco por prefijo', () => {
    expect(bankFromClabe('012180014083060958')).toBe('BBVA México');
    expect(bankFromClabe('999000000000000000')).toBeUndefined();
  });
});
