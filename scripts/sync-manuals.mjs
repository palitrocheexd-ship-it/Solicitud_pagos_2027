// Copia los manuales que se muestran dentro de la app a src/content/manuals.ts.
// Sólo el manual de usuario y el del cliente: el manual de desarrollador NUNCA se incluye en la app.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC_MANUALS = {
  usuario: 'docs/MANUAL_USUARIO.md',
  cliente: 'docs/MANUAL_CLIENTE.md',
};

const entries = Object.entries(PUBLIC_MANUALS).map(([key, file]) => {
  const text = readFileSync(join(root, file), 'utf8');
  return `  ${key}: ${JSON.stringify(text)},`;
});

writeFileSync(
  join(root, 'src/content/manuals.ts'),
  `// GENERADO por scripts/sync-manuals.mjs desde docs/. No editar a mano.\nexport const MANUALS = {\n${entries.join('\n')}\n} as const;\n\nexport type ManualKey = keyof typeof MANUALS;\n`,
);
console.log('Manuales sincronizados:', Object.keys(PUBLIC_MANUALS).join(', '));
