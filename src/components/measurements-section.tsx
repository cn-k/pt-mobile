import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { Button, Card, ErrorText, Field, Loading, Row, SectionTitle, Segmented, Txt, useColors } from '@/components/ui';
import {
  errorMessage,
  type Measurement,
  type MeasurementInput,
  type Relationship,
  useCounterpartProfile,
  useCreateMeasurement,
  useDeleteMeasurement,
  useMe,
  useMeasurements,
} from '@/lib/api';
import { ageOn, skinfoldBodyFat } from '@/lib/bodyfat';
import { formatBirthDate, parseBirthDate } from '@/lib/profile';
import { parseNumber } from '@/lib/workout-format';

type ValueKey =
  | 'weightKg'
  | 'heightCm'
  | 'bodyFatPct'
  | 'musclePct'
  | 'waistCm'
  | 'hipCm'
  | 'neckCm'
  | 'chestCm'
  | 'armCm'
  | 'thighCm'
  | 'calfCm'
  | 'bicepsMm'
  | 'tricepsMm'
  | 'subscapularMm'
  | 'suprailiacMm';

type FieldDef = { key: ValueKey; label: string; unit: string };

type Kind = 'general' | 'circumference' | 'skinfold';

const GROUPS: { kind: Kind; title: string; hint?: string; fields: FieldDef[] }[] = [
  {
    kind: 'general',
    title: 'Genel',
    fields: [
      { key: 'weightKg', label: 'Kilo', unit: 'kg' },
      { key: 'heightCm', label: 'Boy', unit: 'cm' },
      { key: 'bodyFatPct', label: 'Yağ oranı', unit: '%' },
      { key: 'musclePct', label: 'Kas oranı', unit: '%' },
    ],
  },
  {
    kind: 'circumference',
    title: 'Çevre ölçüleri',
    fields: [
      { key: 'waistCm', label: 'Bel', unit: 'cm' },
      { key: 'hipCm', label: 'Kalça', unit: 'cm' },
      { key: 'neckCm', label: 'Boyun', unit: 'cm' },
      { key: 'chestCm', label: 'Göğüs', unit: 'cm' },
      { key: 'thighCm', label: 'Bacak', unit: 'cm' },
      { key: 'calfCm', label: 'Baldır', unit: 'cm' },
      { key: 'armCm', label: 'Kol (biceps)', unit: 'cm' },
    ],
  },
  {
    kind: 'skinfold',
    title: 'Deri kıvrımı (NASM 4 bölge)',
    hint: 'Dört bölge de girilince yağ oranı hesaplanır.',
    fields: [
      { key: 'bicepsMm', label: 'Biceps', unit: 'mm' },
      { key: 'tricepsMm', label: 'Triceps', unit: 'mm' },
      { key: 'subscapularMm', label: 'Kürek altı', unit: 'mm' },
      { key: 'suprailiacMm', label: 'Suprailiak', unit: 'mm' },
    ],
  },
];

const FIELDS = GROUPS.flatMap((g) => g.fields);

const KIND_OPTIONS: { key: Kind; label: string }[] = [
  { key: 'general', label: 'Genel' },
  { key: 'circumference', label: 'Çevre' },
  { key: 'skinfold', label: 'Deri kıvrımı' },
];

/** Bir tipte gösterilen değerler; deri kıvrımında hesaplanan yağ oranı da yanında durur. */
function fieldsOf(kind: Kind): FieldDef[] {
  const own = GROUPS.find((g) => g.kind === kind)!.fields;
  return kind === 'skinfold' ? [...own, FIELDS.find((f) => f.key === 'bodyFatPct')!] : own;
}

/** Ölçümde bu tipe ait girilmiş bir değer var mı? */
function hasKind(m: Measurement, kind: Kind): boolean {
  return GROUPS.find((g) => g.kind === kind)!.fields.some((f) => m[f.key] != null);
}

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
 * hoca sadece bağlantı aktifken. Ekleme izni sunucudan gelir (şimdilik sadece hoca).
 */
export function MeasurementsSection({ rel, initiallyAdding = false }: { rel: Relationship; initiallyAdding?: boolean }) {
  const visible = rel.myRole === 'student' || rel.status === 'active';
  const list = useMeasurements(rel.id, visible);
  const [adding, setAdding] = useState(initiallyAdding);
  const [kind, setKind] = useState<Kind>('general');
  const canAdd = rel.canAddMeasurement ?? rel.myRole === 'trainer';

  if (!visible) {
    return (
      <Card>
        <Txt muted>Öğrenciyle çalışma bittiği için ölçümleri artık görünmüyor.</Txt>
      </Card>
    );
  }
  if (list.isLoading) return <Loading />;
  const items = list.data ?? [];
  const shown = items.filter((m) => hasKind(m, kind));

  return (
    <>
      <ErrorText error={list.error} />
      <Segmented<Kind> options={KIND_OPTIONS} value={kind} onChange={setKind} />
      {!canAdd ? null : adding ? (
        <NewMeasurementCard rel={rel} kind={kind} onDone={() => setAdding(false)} />
      ) : (
        <Button variant="secondary" icon="ruler" title="Ölçüm ekle" onPress={() => setAdding(true)} />
      )}
      {items.length === 0 ? (
        <Txt muted>
          Henüz ölçüm yok. {canAdd ? 'Kilo, yağ oranı ve çevre ölçüleri' : 'Hocanın girdiği ölçümler'} tarihleriyle burada
          birikir.
        </Txt>
      ) : shown.length === 0 ? (
        <Txt muted>Bu tipte henüz ölçüm yok.</Txt>
      ) : (
        <>
          {kind === 'general' ? <ProgressCard items={shown} /> : null}
          <SectionTitle>Geçmiş</SectionTitle>
          {shown.map((m, i) => (
            <MeasurementRow
              // Sekme değişince açık/kapalı durumu sıfırlansın.
              key={`${kind}-${m.id}`}
              m={m}
              kind={kind}
              older={shown.slice(i + 1)}
              latest={i === 0}
              // Boy her ölçümde girilmeyebilir: o tarihte bilinen son boy kullanılır.
              heightCm={items.slice(items.indexOf(m)).find((x) => x.heightCm != null)?.heightCm}
              canDelete={m.recordedByMe || rel.myRole === 'student'}
            />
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
  const otherKeys = fieldsOf('general').filter((f) => f.key !== 'weightKg');

  if (weights.length === 0) {
    return (
      <Card>
        <Txt muted size={13}>
          Son ölçüm · {formatBirthDate(latest.measuredOn)}
        </Txt>
        <Txt>{summaryLine(latest, 'general')}</Txt>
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
      {otherKeys.some((f) => latest[f.key] != null) ? (
        <Txt muted size={13}>
          Son ölçüm ({formatBirthDate(latest.measuredOn)}):{' '}
          {otherKeys
            .filter((f) => latest[f.key] != null)
            .map((f) => `${f.label} ${valueText(f.key, latest[f.key] as number)}`)
            .join(' · ')}
        </Txt>
      ) : null}
    </Card>
  );
}

/** BMI ve bel/kalça oranı saklanmaz, girilen değerlerden hesaplanır. */
function derivedLine(m: Measurement, kind: Kind, heightCm: number | null | undefined): string {
  if (kind === 'general' && m.weightKg != null && heightCm) return `BMI ${fmt(m.weightKg / (heightCm / 100) ** 2)}`;
  if (kind === 'circumference' && m.waistCm != null && m.hipCm != null) return `Bel/kalça ${fmt(m.waistCm / m.hipCm, 2)}`;
  return '';
}

function summaryLine(m: Measurement, kind: Kind): string {
  return fieldsOf(kind)
    .filter((f) => m[f.key] != null)
    .map((f) => `${f.label} ${valueText(f.key, m[f.key] as number)}`)
    .join(' · ');
}

/** Aynı değerin bir önceki ölçümüne göre farkı: "↓1,2"; önceki yoksa ya da değişmediyse boş. */
function change(m: Measurement, older: Measurement[], key: ValueKey): string {
  const before = older.find((x) => x[key] != null)?.[key];
  if (before == null) return '';
  const diff = Math.round(((m[key] as number) - before) * 10) / 10;
  return diff === 0 ? '' : `${diff > 0 ? '↑' : '↓'}${fmt(Math.abs(diff))}`;
}

/** Kapalı karttaki tek değer: çevrede bel, deri kıvrımında yağ oranı; yoksa girilmiş ilk değer. */
function headline(m: Measurement, kind: Kind): FieldDef | undefined {
  const preferred: ValueKey = kind === 'circumference' ? 'waistCm' : 'bodyFatPct';
  const entered = fieldsOf(kind).filter((f) => m[f.key] != null);
  return entered.find((f) => f.key === preferred) ?? entered[0];
}

function MeasurementRow({
  m,
  kind,
  older,
  latest,
  heightCm,
  canDelete,
}: {
  m: Measurement;
  kind: Kind;
  /** Bu tipteki daha eski ölçümler, yeniden eskiye. */
  older: Measurement[];
  latest: boolean;
  heightCm?: number | null;
  canDelete: boolean;
}) {
  const c = useColors();
  const del = useDeleteMeasurement();
  const mixed = KIND_OPTIONS.some((o) => o.key !== kind && hasKind(m, o.key));
  const derived = derivedLine(m, kind, heightCm);
  // Genel kısa olduğu için hep açık; diğerlerinde en son ölçüm açık gelir.
  const collapsible = kind !== 'general';
  const [open, setOpen] = useState(!collapsible || latest);
  const head = headline(m, kind);

  function confirmDelete() {
    Alert.alert('Ölçümü sil', `${formatBirthDate(m.measuredOn)} tarihli ölçüm silinsin mi?${mixed ? ' Aynı kayıttaki diğer tiplerin değerleri de silinir.' : ''} Bu işlem geri alınamaz.`, [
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

  const deleteLink = canDelete ? (
    <Pressable onPress={confirmDelete} hitSlop={8} disabled={del.isPending}>
      <Txt size={13} color={c.danger}>
        Sil
      </Txt>
    </Pressable>
  ) : null;

  return (
    <Card>
      <Pressable
        disabled={!collapsible}
        onPress={() => setOpen(!open)}
        accessibilityRole={collapsible ? 'button' : undefined}
        accessibilityState={collapsible ? { expanded: open } : undefined}>
        <Row>
          <Txt bold style={{ flex: 1 }}>
            {formatBirthDate(m.measuredOn)}
          </Txt>
          {!collapsible ? (
            deleteLink
          ) : (
            <>
              {!open && head ? (
                <Txt size={13}>
                  {head.label} {valueText(head.key, m[head.key] as number)} {change(m, older, head.key)}
                </Txt>
              ) : null}
              <Txt muted>{open ? '▴' : '▾'}</Txt>
            </>
          )}
        </Row>
      </Pressable>
      {!open ? null : collapsible ? (
        fieldsOf(kind)
          .filter((f) => m[f.key] != null)
          .map((f) => (
            <Row key={f.key}>
              <Txt style={{ flex: 1 }}>{f.label}</Txt>
              <Txt bold>{valueText(f.key, m[f.key] as number)}</Txt>
              <Txt muted size={13} style={{ width: 52, textAlign: 'right' }}>
                {change(m, older, f.key)}
              </Txt>
            </Row>
          ))
      ) : (
        <Txt>{summaryLine(m, kind)}</Txt>
      )}
      {open && derived ? <Txt size={13}>{derived}</Txt> : null}
      {open && m.note ? (
        <Txt muted size={13}>
          {m.note}
        </Txt>
      ) : null}
      {open && collapsible ? <View style={{ alignSelf: 'flex-end' }}>{deleteLink}</View> : null}
    </Card>
  );
}

function todayText(): string {
  const d = new Date();
  return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`;
}

function NewMeasurementCard({ rel, kind, onDone }: { rel: Relationship; kind: Kind; onDone: () => void }) {
  const c = useColors();
  const create = useCreateMeasurement(rel.id);
  const [date, setDate] = useState(todayText());
  const [values, setValues] = useState<Partial<Record<ValueKey, string>>>({});
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const group = GROUPS.find((g) => g.kind === kind)!;
  // Başka tipte yazılanlar kaybolmasın: hepsi aynı kayda gider.
  const elsewhere = GROUPS.filter((g) => g.kind !== kind && g.fields.some((f) => values[f.key]?.trim()));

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
      <View style={{ gap: 8 }}>
        <Txt bold size={14}>
          {group.title}
        </Txt>
        {group.hint ? (
          <Txt muted size={12}>
            {group.hint}
          </Txt>
        ) : null}
        {group.fields
          .filter((_, i) => i % 2 === 0)
          .map((first) => {
            const i = group.fields.indexOf(first);
            const pair = group.fields.slice(i, i + 2);
            return (
              <Row key={first.key} style={{ alignItems: 'flex-start' }}>
                {pair.map((f) => (
                  <View key={f.key} style={{ flex: 1 }}>
                    <Field
                      label={`${f.label} (${f.unit})`}
                      value={values[f.key] ?? ''}
                      onChangeText={(t) => setValues((v) => ({ ...v, [f.key]: t }))}
                      keyboardType="decimal-pad"
                    />
                  </View>
                ))}
                {pair.length === 1 ? <View style={{ flex: 1 }} /> : null}
              </Row>
            );
          })}
        {kind === 'skinfold' ? <BodyFatPreview rel={rel} date={date} values={values} /> : null}
      </View>
      {elsewhere.length > 0 ? (
        <Txt muted size={12}>
          {elsewhere.map((g) => g.title).join(' ve ')} için yazdıkların da bu kayıtla birlikte kaydedilir.
        </Txt>
      ) : null}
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

/** Dört bölge girilince yağ oranını kaydetmeden gösterir; hesaplanamıyorsa nedenini yazar. */
function BodyFatPreview({ rel, date, values }: { rel: Relationship; date: string; values: Partial<Record<ValueKey, string>> }) {
  const c = useColors();
  const isTrainer = rel.myRole === 'trainer';
  const counterpart = useCounterpartProfile(rel.id, isTrainer);
  const me = useMe();
  const profile = isTrainer ? counterpart.data : me.data;

  if (values.bodyFatPct?.trim()) {
    return <Txt size={13}>Genel bölümünde yağ oranını elle girdin; hesap yerine o değer kaydedilir.</Txt>;
  }
  const folds = fieldsOf('skinfold')
    .filter((f) => f.key !== 'bodyFatPct')
    .map((f) => parseNumber(values[f.key] ?? ''));
  if (folds.some((n) => n === undefined || !(n > 0)) || !profile) return null;

  const missing = [
    profile.gender === 'male' || profile.gender === 'female' ? null : 'cinsiyet (kadın ya da erkek)',
    profile.birthDate ? null : 'doğum tarihi',
  ].filter(Boolean);
  if (missing.length > 0) {
    return (
      <Txt size={13} color={c.warning}>
        Yağ oranı hesaplanamıyor: {isTrainer ? 'öğrencinin' : 'senin'} profilinde {missing.join(' ve ')} eksik.
      </Txt>
    );
  }
  const measuredOn = parseBirthDate(date);
  if (!measuredOn) return null;
  const total = folds.reduce((sum: number, n) => sum + n!, 0);
  const percent = skinfoldBodyFat(profile.gender!, ageOn(profile.birthDate!, measuredOn), total);
  return percent === null ? (
    <Txt size={13} color={c.warning}>
      Bu yaş ve değerlerle yağ oranı hesaplanamıyor.
    </Txt>
  ) : (
    <Txt bold>Hesaplanan yağ oranı: %{fmt(percent)}</Txt>
  );
}
