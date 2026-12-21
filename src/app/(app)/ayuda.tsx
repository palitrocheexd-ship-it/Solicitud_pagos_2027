import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Markdown, sectionTitles } from '@/components/Markdown';
import { Icon } from '@/components/Icon';
import { Card, Chips, Title } from '@/components/ui';
import { MANUALS, type ManualKey } from '@/content/manuals';
import { useResponsive } from '@/lib/responsive';
import { colors, space } from '@/theme';

// Sólo manuales públicos (usuario y cliente). El manual de desarrollador no se incluye en la app.
const TABS: { value: ManualKey; label: string }[] = [
  { value: 'usuario', label: 'Manual de usuario' },
  { value: 'cliente', label: 'Manual del cliente' },
];

export default function HelpScreen() {
  const [tab, setTab] = useState<ManualKey>('usuario');
  const { isPhone } = useResponsive();
  const scroll = useRef<ScrollView>(null);
  const positions = useRef(new Map<string, number>());
  // Posición del contenido = inicio del contenedor + tarjeta + margen interno de la tarjeta.
  const offsets = useRef({ inner: 0, card: 0, body: 0 });
  const source = MANUALS[tab];
  const sections = sectionTitles(source);

  const changeTab = (t: ManualKey) => {
    positions.current.clear();
    setTab(t);
    scroll.current?.scrollTo({ y: 0, animated: false });
  };

  const goTo = (title: string) => {
    const y = positions.current.get(title);
    const o = offsets.current;
    if (y !== undefined) scroll.current?.scrollTo({ y: o.inner + o.card + o.body + y - space.md, animated: true });
  };

  return (
    <ScrollView ref={scroll} style={styles.screen} contentContainerStyle={[styles.content, isPhone && { padding: space.md }]}>
      <View style={styles.inner} onLayout={(e) => (offsets.current.inner = e.nativeEvent.layout.y)}>
        <Title icon="book" subtitle="Consulta cómo usar la plataforma y qué incluye el servicio.">
          Ayuda
        </Title>
        <View style={{ marginBottom: space.md }}>
          <Chips options={TABS} value={tab} onChange={changeTab} />
        </View>
        <Card>
          <View style={styles.indexHead}>
            <Icon name="menu" size={16} color={colors.primary} />
            <Text style={styles.indexLabel}>Contenido</Text>
          </View>
          <View style={styles.index}>
            {sections.map((s) => (
              <Text key={s} style={styles.indexItem} onPress={() => goTo(s)} accessibilityRole="link">
                {s}
              </Text>
            ))}
          </View>
        </Card>
        <View onLayout={(e) => (offsets.current.card = e.nativeEvent.layout.y)}>
          <Card>
            <View onLayout={(e) => (offsets.current.body = e.nativeEvent.layout.y)}>
              <Markdown key={tab} source={source} onHeading={(t, y) => positions.current.set(t, y)} />
            </View>
          </Card>
        </View>
        <Text style={styles.foot}>¿No encuentras lo que buscas? Consulta con el administrador de tu empresa.</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: space.lg, paddingBottom: space.xxl },
  inner: { width: '100%', maxWidth: 900, alignSelf: 'center' },
  indexHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginBottom: space.sm },
  indexLabel: { fontSize: 15, fontWeight: '700', color: colors.primary },
  index: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.lg, rowGap: space.xs },
  indexItem: { color: colors.primary, fontWeight: '600', fontSize: 14, paddingVertical: 4 },
  foot: { color: colors.subtle, fontSize: 12, textAlign: 'center', marginTop: space.md },
});
