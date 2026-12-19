import { maskDate, sanitizeAmount, sanitizeInvoice, sanitizePersonName, sanitizeRfc } from '../inputFormat';

describe('formatos de captura', () => {
  it('importe: sólo números y 2 decimales', () => {
    expect(sanitizeAmount('$1,234.567abc')).toBe('1234.56');
    expect(sanitizeAmount('12.3.4')).toBe('12.34');
    expect(sanitizeAmount('abc')).toBe('');
  });
  it('fecha: máscara AAAA-MM-DD', () => {
    expect(maskDate('20261210')).toBe('2026-12-10');
    expect(maskDate('2026/12/10 hola')).toBe('2026-12-10');
    expect(maskDate('dic 10')).toBe('10');
  });
  it('folio y RFC', () => {
    expect(sanitizeInvoice('a-12 34 #!')).toBe('A-1234');
    expect(sanitizeRfc('xaxx-010101 000')).toBe('XAXX010101000');
  });
  it('nombres sin dígitos', () => {
    expect(sanitizePersonName('José Pérez 123')).toBe('José Pérez ');
  });
});
