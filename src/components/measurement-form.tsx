import { useNavigation, usePreventRemove } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Alert } from '@/components/alert';
import { Button, Card, Field, Row, Segmented, Txt, useColors } from '@/components/ui';
import {
  errorMessage,
  type MeasurementInput,
  type Relationship,
  useCounterpartProfile,
  useCreateMeasurement,
  useMe,
} from '@/lib/api';
import { ageOn, skinfoldBodyFat } from '@/lib/bodyfat';
import { parseBirthDate } from '@/lib/profile';
import { parseNumber } from '@/lib/workout-format';

export type ValueKey =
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

export type FieldDef = { key: ValueKey; label: string; unit: string };

export type Kind = 'general' | 'circumference' | 'skinfold';

export const GROUPS: { kind: Kind; title: string; hint?: string; fields: FieldDef[] }[] = [
  {
    kind: 'general',
    title: 'Genel',
    hint: 'Tartı ya da cihazdan okunan değerler.',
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
    hint: 'Mezura ile ölçülen değerler.',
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
    hint: 'Kumpasla ölçülen değerler. Dört bölge de girilince yağ oranı hesaplanır.',
    fields: [
      { key: 'bicepsMm', label: 'Biceps', unit: 'mm' },
      { key: 'tricepsMm', label: 'Triceps', unit: 'mm' },
      { key: 'subscapularMm', label: 'Kürek altı', unit: 'mm' },
      { key: 'suprailiacMm', label: 'Suprailiak', unit: 'mm' },
    ],
  },
];

export const FIELDS = GROUPS.flatMap((g) => g.fields);

export const KIND_OPTIONS: { key: Kind; label: string }[] = [
  { key: 'general', label: 'Genel' },
  { key: 'circumference', label: 'Çevre' },
  { key: 'skinfold', label: 'Deri kıvrımı' },
];

export function fmt(n: number, digits = 1): string {
  return n.toLocaleString('tr-TR', { maximumFractionDigits: digits });
}

function todayText(): string {
  const d = new Date();
  return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`;
}

/** Yeni ölçüm formu. Üstteki seçim yalnızca hangi alanların göründüğünü değiştirir; yazılanların hepsi tek kayda gider. */
export function MeasurementForm({
  rel,
  initialKind,
  knownHeight,
  onSaved,
}: {
  rel: Relationship;
  initialKind: Kind;
  /** Profildeki boy; varsa formda sorulmaz. */
  knownHeight: number | null;
  onSaved: () => void;
}) {
  const c = useColors();
  const navigation = useNavigation();
  const [kind, setKind] = useState<Kind>(initialKind);
  const create = useCreateMeasurement(rel.id);
  const [date, setDate] = useState(todayText());
  const [values, setValues] = useState<Partial<Record<ValueKey, string>>>({});
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const group = GROUPS.find((g) => g.kind === kind)!;
  // Boyun yeri profildir: profilde varsa sorulmaz, yoksa burada bir kez girilir ve profile yazılır.
  const withoutHeight = group.fields.filter((f) => f.key !== 'heightCm');
  const fields = kind !== 'skinfold' && knownHeight == null ? [...withoutHeight, FIELDS.find((f) => f.key === 'heightCm')!] : withoutHeight;
  const heightNote =
    knownHeight == null
      ? kind === 'skinfold'
        ? null
        : 'Boy profilde yok. Girersen öğrencinin profiline kaydedilir; BMI ve bel/boy oranı hesaplanır.'
      : kind === 'skinfold'
        ? null
        : `Boy ${fmt(knownHeight)} cm; öğrenci kendi profilinden değiştirir.`;
  // Başka tipte yazılanlar kaybolmasın: hepsi aynı kayda gider.
  const elsewhere = GROUPS.filter((g) => g.kind !== kind && g.fields.some((f) => values[f.key]?.trim()));

  const filled = Object.values(values).some((x) => x?.trim());
  const saved = create.isSuccess;

  usePreventRemove((filled || note.trim() !== '') && !saved, ({ data }) => {
    Alert.alert('Ölçüm kaydedilmedi', 'Çıkarsan yazdıkların silinir.', [
      { text: 'Kal', style: 'cancel' },
      { text: 'Çık', style: 'destructive', onPress: () => navigation.dispatch(data.action) },
    ]);
  });
  // Çıkış uyarısı `saved` ile kalktıktan sonra kapanmalı; kaydetme yanıtında doğrudan kapatmak uyarıyı açardı.
  useEffect(() => {
    if (saved) onSaved();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saved]);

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
    create.mutate(body, { onError: (e) => setError(errorMessage(e)) });
  }

  return (
    <>
      <Segmented<Kind> options={KIND_OPTIONS} value={kind} onChange={setKind} />
      <Card>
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
          {heightNote ? (
            <Txt muted size={12}>
              {heightNote}
            </Txt>
          ) : null}
          {fields
            .filter((_, i) => i % 2 === 0)
            .map((first) => {
              const i = fields.indexOf(first);
              const pair = fields.slice(i, i + 2);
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
        <Button title="Kaydet" disabled={!filled || saved} onPress={save} loading={create.isPending} />
      </Card>
    </>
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
  const folds = GROUPS.find((g) => g.kind === 'skinfold')!
    .fields.map((f) => parseNumber(values[f.key] ?? ''));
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
