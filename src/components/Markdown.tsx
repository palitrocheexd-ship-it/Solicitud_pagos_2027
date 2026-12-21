// Visor de markdown mínimo para los manuales de la app (sin dependencias).
// Soporta: # / ## / ### títulos, párrafos, listas con "-" y "1." (anidadas con 4 espacios), casillas "- [ ]",
// tablas con "|", bloques ``` y en línea **negritas** y `código`.
import { Fragment, useMemo, type ReactNode } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { useResponsive } from '@/lib/responsive';
import { colors, radius, space } from '@/theme';

type Block =
  | { kind: 'h'; level: 1 | 2 | 3; text: string }
  | { kind: 'p'; text: string }
  | { kind: 'li'; ordered: boolean; n: number; depth: number; text: string; checkbox: boolean }
  | { kind: 'table'; header: string[]; rows: string[][] }
  | { kind: 'code'; text: string };

const splitRow = (line: string) =>
  line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());

export function parseMarkdown(src: string): Block[] {
  const lines = src.replace(/\r\n/g, '\n').split('\n');
  const out: Block[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) out.push({ kind: 'p', text: para.join(' ') });
    para = [];
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? '';
    if (line.trim().startsWith('```')) {
      flush();
      const code: string[] = [];
      i++;
      while (i < lines.length && !(lines[i] ?? '').trim().startsWith('```')) code.push(lines[i++] ?? '');
      out.push({ kind: 'code', text: code.join('\n') });
      continue;
    }
    const h = /^(#{1,3})\s+(.*)$/.exec(line);
    if (h) {
      flush();
      out.push({ kind: 'h', level: h[1]!.length as 1 | 2 | 3, text: h[2]!.trim() });
      continue;
    }
    if (line.trim().startsWith('|')) {
      flush();
      const header = splitRow(line);
      const rows: string[][] = [];
      i++;
      if (i < lines.length && /^\s*\|?\s*:?-{2,}/.test(lines[i] ?? '')) i++;
      while (i < lines.length && (lines[i] ?? '').trim().startsWith('|')) rows.push(splitRow(lines[i++] ?? ''));
      i--;
      out.push({ kind: 'table', header, rows });
      continue;
    }
    const li = /^(\s*)(-|\d+\.)\s+(.*)$/.exec(line);
    if (li) {
      flush();
      const depth = Math.floor(li[1]!.length / 4);
      const ordered = li[2] !== '-';
      let text = li[3]!;
      const checkbox = /^\[[ xX]\]\s+/.test(text);
      if (checkbox) text = text.replace(/^\[[ xX]\]\s+/, '');
      out.push({ kind: 'li', ordered, n: ordered ? Number(li[2]!.slice(0, -1)) : 0, depth, text, checkbox });
      continue;
    }
    if (line.trim() === '') flush();
    else para.push(line.trim());
  }
  flush();
  return out;
}

/** **negritas** y `código` dentro de una línea. */
function Inline({ text, style }: { text: string; style?: object }) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).filter(Boolean);
  return (
    <Text style={style}>
      {parts.map((p, i) =>
        p.startsWith('**') ? (
          <Text key={i} style={styles.bold}>
            {p.slice(2, -2)}
          </Text>
        ) : p.startsWith('`') ? (
          <Text key={i} style={styles.inlineCode}>
            {p.slice(1, -1)}
          </Text>
        ) : (
          <Fragment key={i}>{p}</Fragment>
        ),
      )}
    </Text>
  );
}

function Table({ header, rows }: { header: string[]; rows: string[][] }) {
  const { isPhone } = useResponsive();
  if (isPhone) {
    // Celular: cada fila como tarjeta "encabezado: valor".
    return (
      <View style={{ gap: space.sm, marginBottom: space.md }}>
        {rows.map((r, i) => (
          <View key={i} style={styles.tableCard}>
            {r.map((cell, j) => (
              <View key={j} style={{ marginBottom: 4 }}>
                <Text style={styles.tableCardLabel}>{header[j]}</Text>
                <Inline text={cell} style={styles.cell} />
              </View>
            ))}
          </View>
        ))}
      </View>
    );
  }
  return (
    <View style={styles.table}>
      <View style={[styles.tr, styles.thead]}>
        {header.map((c, j) => (
          <View key={j} style={styles.td}>
            <Inline text={c} style={[styles.cell, styles.bold]} />
          </View>
        ))}
      </View>
      {rows.map((r, i) => (
        <View key={i} style={[styles.tr, i > 0 && styles.trBorder]}>
          {header.map((_, j) => (
            <View key={j} style={styles.td}>
              <Inline text={r[j] ?? ''} style={styles.cell} />
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

export function Markdown({
  source,
  onHeading,
}: {
  source: string;
  /** Posición vertical de cada título ## (para el índice). */
  onHeading?: (title: string, y: number) => void;
}) {
  const blocks = useMemo(() => parseMarkdown(source), [source]);
  const nodes: ReactNode[] = blocks.map((b, i) => {
    switch (b.kind) {
      case 'h': {
        const style = b.level === 1 ? styles.h1 : b.level === 2 ? styles.h2 : styles.h3;
        const onLayout = b.level === 2 && onHeading ? (e: LayoutChangeEvent) => onHeading(b.text, e.nativeEvent.layout.y) : undefined;
        return (
          <Text key={i} style={style} accessibilityRole="header" onLayout={onLayout}>
            {b.text}
          </Text>
        );
      }
      case 'p':
        return <Inline key={i} text={b.text} style={styles.p} />;
      case 'li':
        return (
          <View key={i} style={[styles.li, { marginLeft: b.depth * 20 }]}>
            <Text style={styles.bullet}>{b.checkbox ? '☐' : b.ordered ? `${b.n}.` : '•'}</Text>
            <Inline text={b.text} style={styles.liText} />
          </View>
        );
      case 'table':
        return <Table key={i} header={b.header} rows={b.rows} />;
      case 'code':
        return (
          <View key={i} style={styles.codeBlock}>
            <Text style={styles.codeText}>{b.text}</Text>
          </View>
        );
    }
  });
  return <View>{nodes}</View>;
}

/** Títulos ## de un manual, en orden (para el índice). */
export const sectionTitles = (source: string) =>
  parseMarkdown(source)
    .filter((b): b is Extract<Block, { kind: 'h' }> => b.kind === 'h' && b.level === 2)
    .map((b) => b.text);

const styles = StyleSheet.create({
  h1: { fontSize: 26, fontWeight: '800', color: colors.ink, marginBottom: space.sm },
  h2: { fontSize: 20, fontWeight: '700', color: colors.ink, marginTop: space.xl, marginBottom: space.sm },
  h3: { fontSize: 16, fontWeight: '700', color: colors.primary, marginTop: space.lg, marginBottom: space.xs },
  p: { fontSize: 15, lineHeight: 22, color: colors.ink, marginBottom: space.md },
  bold: { fontWeight: '700' },
  inlineCode: { fontFamily: 'monospace', backgroundColor: '#EFEBE4', fontSize: 13 },
  li: { flexDirection: 'row', gap: space.sm, marginBottom: 6, paddingRight: space.sm },
  bullet: { width: 22, textAlign: 'right', color: colors.muted, fontSize: 15, lineHeight: 22 },
  liText: { flex: 1, fontSize: 15, lineHeight: 22, color: colors.ink },
  table: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, marginBottom: space.md, overflow: 'hidden' },
  tr: { flexDirection: 'row' },
  thead: { backgroundColor: '#F3F0EA' },
  trBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  td: { flex: 1, padding: space.sm, minWidth: 0 },
  cell: { fontSize: 14, lineHeight: 20, color: colors.ink },
  tableCard: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: space.md, backgroundColor: colors.surface },
  tableCardLabel: { fontSize: 11, fontWeight: '700', color: colors.muted, textTransform: 'uppercase' },
  codeBlock: { backgroundColor: '#1B1F24', borderRadius: radius.md, padding: space.md, marginBottom: space.md },
  codeText: { fontFamily: 'monospace', color: '#F4F2EE', fontSize: 13 },
});
