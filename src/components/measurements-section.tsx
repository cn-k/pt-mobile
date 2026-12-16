import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { Button, Card, ErrorText, Field, Loading, Row, SectionTitle, Txt, useColors } from '@/components/ui';
import {
  errorMessage,
  type Measurement,
  type MeasurementInput,
  type Relationship,
  useCreateMeasurement,
  useDeleteMeasurement,
  useMeasurements,
} from '@/lib/api';
import { formatBirthDate, parseBirthDate } from '@/lib/profile';
import { parseNumber } from '@/lib/workout-format';

type ValueKey = 'weightKg' | 'bodyFatPct' | 'waistCm' | 'hipCm' | 'chestCm' | 'armCm' | 'thighCm';

const FIELDS: { key: ValueKey; label: string; unit: string }[] = [
  { key: 'weightKg', label: 'Kilo', unit: 'kg' },
  { key: 'bodyFatPct', label: 'Yağ oranı', unit: '%' },
  { key: 'waistCm', label: 'Bel', unit: 'cm' },
  { key: 'hipCm', label: 'Kalça', unit: 'cm' },
  { key: 'chestCm', label: 'Göğüs', unit: 'cm' },
  { key: 'armCm', label: 'Kol', unit: 'cm' },
  { key: 'thighCm', label: 'Bacak', unit: 'cm' },
];

const CHART_POINTS = 12;

function fmt(n: number, digits = 1): string {
  return n.toLocaleString('tr-TR', { maximumFractionDigits: digits });
}

function valueText(key: ValueKey, n: number): string {
  const f = FIELDS.find((x) => x.key === key)!;
  return f.unit === '%' ? `%${fmt(n)}` : `${fmt(n)} ${f.unit}`;
}

/**
 * Bağlantının öğrencisine ait vücut ölçümleri. Öğrenci kendi ölçümlerini her zaman görür;
 * hoca sadece bağlantı aktifken. İkisi de ölçüm ekleyebilir.
 */
export function MeasurementsSection({ rel, initiallyAdding = false }: { rel: Relationship; initiallyAdding?: boolean }) {
  const visible = rel.myRole === 'student' || rel.status === 'active';
  const list = useMeasurements(rel.id, visible);
  const [adding, setAdding] = useState(initiallyAdding);

  if (!visible) {
    return (
      <Card>
        <Txt muted>Öğrenciyle çalışma bittiği için ölçümleri artık görünmüyor.</Txt>
      </Card>
    );
  }
  if (list.isLoading) return <Loading />;
  const items = list.data ?? [];

  return (
    <>
      <ErrorText error={list.error} />
      {adding ? (
        <NewMeasurementCard relationshipId={rel.id} onDone={() => setAdding(false)} />
      ) : (
        <Button variant="secondary" icon="ruler" title="Ölçüm ekle" onPress={() => setAdding(true)} />
      )}
      {items.length === 0 ? (
        <Txt muted>Henüz ölçüm yok. Kilo, yağ oranı ve çevre ölçüleri tarihleriyle burada birikir.</Txt>
      ) : (
        <>
          <ProgressCard items={items} />
          <SectionTitle>Geçmiş</SectionTitle>
          {items.map((m) => (
            <MeasurementRow key={m.id} m={m} canDelete={m.recordedByMe || rel.myRole === 'student'} />
          ))}
        </>
      )}
    </>
  );
}

/** Son kilo, ilk ölçümden bu yana değişim ve son ölçümlerin küçük grafiği. */
function ProgressCard({ items }: { items: Measurement[] }) {
  const c = useColors();
  const weights = items.filter((m) => m.weightKg !== null).map((m) => ({ on: m.measuredOn, v: m.weightKg as number }));
  const latest = items[0];
  const otherKeys = FIELDS.filter((f) => f.key !== 'weightKg');

  if (weights.length === 0) {
    return (
      <Card>
        <Txt muted size={13}>
          Son ölçüm · {formatBirthDate(latest.measuredOn)}
        </Txt>
        <Txt>{summaryLine(latest)}</Txt>
      </Card>
    );
  }

  const newest = weights[0];
  const oldest = weights[weights.length - 1];
  const diff = newest.v - oldest.v;
  const chart = weights.slice(0, CHART_POINTS).reverse();
  const min = Math.min(...chart.map((p) => p.v));
  const max = Math.max(...chart.map((p) => p.v));
  const span = max - min || 1;

  return (
    <Card>
      <Row style={{ alignItems: 'flex-end' }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt muted size={13}>
            Kilo
          </Txt>
          <Txt bold size={26}>
            {valueText('weightKg', newest.v)}
          </Txt>
        </View>
        {weights.length > 1 ? (
          <View style={{ alignItems: 'flex-end', gap: 2 }}>
            <Txt bold color={diff === 0 ? c.muted : undefined}>
              {diff > 0 ? '+' : diff < 0 ? '−' : ''}
              {fmt(Math.abs(diff))} kg
            </Txt>
            <Txt muted size={12}>
              {formatBirthDate(oldest.on)} tarihinden bu yana
            </Txt>
          </View>
        ) : null}
      </Row>
      {chart.length > 1 ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'flex-end',
            gap: 4,
            height: 64,
          }}>
          {chart.map((p, i) => (
            <View
              key={`${p.on}-${i}`}
              style={{
                flex: 1,
                height: 12 + ((p.v - min) / span) * 52,
                borderRadius: 4,
                backgroundColor: i === chart.length - 1 ? c.primary : c.border,
              }}
            />
          ))}
        </View>
      ) : null}
      {otherKeys.some((f) => latest[f.key] !== null) ? (
        <Txt muted size={13}>
          Son ölçüm ({formatBirthDate(latest.measuredOn)}):{' '}
          {otherKeys
            .filter((f) => latest[f.key] !== null)
            .map((f) => `${f.label} ${valueText(f.key, latest[f.key] as number)}`)
            .join(' · ')}
        </Txt>
      ) : null}
    </Card>
  );
}

function summaryLine(m: Measurement): string {
  return FIELDS.filter((f) => m[f.key] !== null)
    .map((f) => `${f.label} ${valueText(f.key, m[f.key] as number)}`)
    .join(' · ');
}

function MeasurementRow({ m, canDelete }: { m: Measurement; canDelete: boolean }) {
  const c = useColors();
  const del = useDeleteMeasurement();

  function confirmDelete() {
    Alert.alert('Ölçümü sil', `${formatBirthDate(m.measuredOn)} tarihli ölçüm silinsin mi? Bu işlem geri alınamaz.`, [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: () =>
          del.mutate(m.id, {
            onError: (e) => Alert.alert('Hata', errorMessage(e)),
          }),
      },
    ]);
  }

  return (
    <Card>
      <Row>
        <Txt bold style={{ flex: 1 }}>
          {formatBirthDate(m.measuredOn)}
        </Txt>
        {canDelete ? (
          <Pressable onPress={confirmDelete} hitSlop={8} disabled={del.isPending}>
            <Txt size={13} color={c.danger}>
              Sil
            </Txt>
          </Pressable>
        ) : null}
      </Row>
      <Txt>{summaryLine(m)}</Txt>
      {m.note ? (
        <Txt muted size={13}>
          {m.note}
        </Txt>
      ) : null}
    </Card>
  );
}

function todayText(): string {
  const d = new Date();
  return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`;
}

function NewMeasurementCard({ relationshipId, onDone }: { relationshipId: string; onDone: () => void }) {
  const c = useColors();
  const create = useCreateMeasurement(relationshipId);
  const [date, setDate] = useState(todayText());
  const [values, setValues] = useState<Partial<Record<ValueKey, string>>>({});
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  function save() {
    const measuredOn = parseBirthDate(date);
    if (!measuredOn) return setError('Tarihi GG.AA.YYYY biçiminde girin.');
    const body: MeasurementInput = { measuredOn };
    for (const f of FIELDS) {
      const text = values[f.key] ?? '';
      if (!text.trim()) continue;
      const n = parseNumber(text);
      if (n === undefined || !Number.isFinite(n) || n <= 0) return setError(`${f.label} için geçerli bir sayı girin.`);
      body[f.key] = n;
    }
    if (FIELDS.every((f) => body[f.key] === undefined)) return setError('En az bir ölçüm girin.');
    if (note.trim()) body.note = note.trim();
    setError(null);
    create.mutate(body, {
      onSuccess: onDone,
      onError: (e) => setError(errorMessage(e)),
    });
  }

  return (
    <Card>
      <Txt bold>Yeni ölçüm</Txt>
      <Field label="Tarih (GG.AA.YYYY)" value={date} onChangeText={setDate} keyboardType="numbers-and-punctuation" />
      {[0, 2, 4, 6].map((i) => (
        <Row key={i} style={{ alignItems: 'flex-start' }}>
          {FIELDS.slice(i, i + 2).map((f) => (
            <View key={f.key} style={{ flex: 1 }}>
              <Field
                label={`${f.label} (${f.unit})`}
                value={values[f.key] ?? ''}
                onChangeText={(t) => setValues((v) => ({ ...v, [f.key]: t }))}
                keyboardType="decimal-pad"
              />
            </View>
          ))}
          {i === 6 ? <View style={{ flex: 1 }} /> : null}
        </Row>
      ))}
      <Field label="Not (isteğe bağlı)" value={note} onChangeText={setNote} maxLength={500} />
      {error ? <Txt color={c.danger}>{error}</Txt> : null}
      <Row>
        <View style={{ flex: 1 }}>
          <Button title="Vazgeç" variant="secondary" onPress={onDone} />
        </View>
        <View style={{ flex: 1 }}>
          <Button title="Kaydet" disabled={!Object.values(values).some((x) => x?.trim())} onPress={save} loading={create.isPending} />
        </View>
      </Row>
    </Card>
  );
}
