import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Alert } from '@/components/alert';
import { MeasurementCharts } from '@/components/measurement-charts';
import { FIELDS, GROUPS, KIND_OPTIONS, fmt, type FieldDef, type Kind, type ValueKey } from '@/components/measurement-form';
import { MeasurementOverview, toneColor } from '@/components/measurement-overview';
import { HealthConsentNotice, useHealthConsentMissing } from '@/components/relationship-parts';
import { Card, ErrorText, Loading, Row, SectionTitle, Segmented, Txt, useColors } from '@/components/ui';
import { WeightForm } from '@/components/weight-form';
import {
  errorMessage,
  type Measurement,
  type Relationship,
  useDeleteMeasurement,
  useMeasurements,
} from '@/lib/api';
import { ageOn } from '@/lib/bodyfat';
import { BMI_SCALE, WHTR_SCALE, bandOf, bodyFatScale, toSex, whrScale, type Band, type Sex } from '@/lib/body-metrics';
import { formatBirthDate } from '@/lib/profile';
import { heightFor } from '@/lib/height';
import { useSubjectProfile } from '@/lib/use-subject-profile';

/** Bir tipte gösterilen değerler; deri kıvrımında hesaplanan yağ oranı da yanında durur. */
function fieldsOf(kind: Kind): FieldDef[] {
  const own = GROUPS.find((g) => g.kind === kind)!.fields;
  return kind === 'skinfold' ? [...own, FIELDS.find((f) => f.key === 'bodyFatPct')!] : own;
}

/** Ölçümde bu tipe ait girilmiş bir değer var mı? */
function hasKind(m: Measurement, kind: Kind): boolean {
  return GROUPS.find((g) => g.kind === kind)!.fields.some((f) => m[f.key] != null);
}

function valueText(key: ValueKey, n: number): string {
  const f = FIELDS.find((x) => x.key === key)!;
  return f.unit === '%' ? `%${fmt(n)}` : `${fmt(n)} ${f.unit}`;
}

/**
 * Bağlantının öğrencisine ait vücut ölçümleri. Öğrenci kendi ölçümlerini her zaman görür;
 * hoca sadece bağlantı aktifken. Ekleme izni sunucudan gelir (şimdilik sadece hoca) ve ayrı sayfadadır
 * (`measurement-new`); öğrenci burada yalnızca kilosunu girer.
 */
export function MeasurementsSection({
  rel,
  kind,
  onKindChange,
}: {
  rel: Relationship;
  /** Geçmişte gösterilen tip. */
  kind: Kind;
  onKindChange: (kind: Kind) => void;
}) {
  const visible = rel.myRole === 'student' || rel.status === 'active';
  const list = useMeasurements(rel.id, visible);
  const canAdd = rel.canAddMeasurement ?? rel.myRole === 'trainer';
  // BMI, bel/kalça gibi hesaplanan değerler "değerlendirme" sayılır: hocaya hep, öğrenciye hoca izin verirse görünür.
  const showEval = rel.myRole === 'trainer' || rel.measurementEvalShared === true;
  const profile = useSubjectProfile(rel);
  const consentMissing = useHealthConsentMissing(rel);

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
      {items.length > 0 ? <MeasurementOverview items={items} rel={rel} /> : null}
      {items.length > 1 ? <MeasurementCharts items={items} rel={rel} showEval={showEval} /> : null}
      <Segmented<Kind> options={KIND_OPTIONS} value={kind} onChange={onKindChange} />
      {consentMissing ? (
        <HealthConsentNotice rel={rel} />
      ) : !canAdd && rel.myRole === 'student' && kind === 'general' ? (
        <Card>
          <Txt bold>Kilonu gir</Txt>
          <WeightForm />
        </Card>
      ) : null}
      {items.length === 0 ? (
        <Txt muted>
          Henüz ölçüm yok. {canAdd ? 'Kilo, yağ oranı ve çevre ölçüleri' : 'Kilon ve hocanın girdiği ölçümler'} tarihleriyle burada
          birikir.
        </Txt>
      ) : shown.length === 0 ? (
        <Txt muted>Bu tipte henüz ölçüm yok.</Txt>
      ) : (
        <>
          <SectionTitle>Geçmiş</SectionTitle>
          {shown.map((m, i) => (
            <MeasurementRow
              // Sekme değişince açık/kapalı durumu sıfırlansın.
              key={`${kind}-${m.id}`}
              m={m}
              kind={kind}
              older={shown.slice(i + 1)}
              latest={i === 0}
              height={heightFor(items, m, profile)}
              sex={toSex(profile?.gender)}
              adult={profile?.birthDate ? ageOn(profile.birthDate, m.measuredOn) >= 18 : false}
              showEval={showEval}
              canDelete={m.recordedByMe || rel.myRole === 'student'}
            />
          ))}
        </>
      )}
    </>
  );
}

type DerivedItem = { label: string; value?: string; band?: Band };

/**
 * Hesaplanan değerler saklanmaz, ölçümden çıkarılır. Referans aralığı olanların yanında aralığın rengi ve adı gösterilir
 * (aralık cinsiyet ve yaşa bağlı; cinsiyet ya da yetişkinlik bilinmiyorsa yalnızca değer yazılır).
 */
function derivedItems(m: Measurement, kind: Kind, height: number | null, sex: Sex | null, adult: boolean): DerivedItem[] {
  const items: DerivedItem[] = [];
  if (kind === 'general' && m.weightKg != null && height) {
    const v = m.weightKg / (height / 100) ** 2;
    items.push({
      label: 'BMI',
      value: fmt(v),
      band: adult ? bandOf(BMI_SCALE, v) : undefined,
    });
  }
  if (kind === 'circumference' && m.waistCm != null && m.hipCm != null) {
    const v = m.waistCm / m.hipCm;
    items.push({ label: 'Bel/kalça', value: fmt(v, 2), band: sex ? bandOf(whrScale(sex), v) : undefined });
  }
  if (kind === 'circumference' && m.waistCm != null && height) {
    const v = m.waistCm / height;
    items.push({ label: 'Bel/boy', value: fmt(v, 2), band: bandOf(WHTR_SCALE, v) });
  }
  // Yağ oranının kendisi satırda yazılıdır; burada sadece aralığı gösterilir.
  if ((kind === 'general' || kind === 'skinfold') && m.bodyFatPct != null && sex) {
    items.push({ label: 'Yağ oranı', band: bandOf(bodyFatScale(sex), m.bodyFatPct) });
  }
  return items;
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
  height,
  sex,
  adult,
  showEval,
  canDelete,
}: {
  m: Measurement;
  kind: Kind;
  /** Bu tipteki daha eski ölçümler, yeniden eskiye. */
  older: Measurement[];
  latest: boolean;
  height: number | null;
  sex: Sex | null;
  adult: boolean;
  showEval: boolean;
  canDelete: boolean;
}) {
  const c = useColors();
  const del = useDeleteMeasurement();
  const mixed = KIND_OPTIONS.some((o) => o.key !== kind && hasKind(m, o.key));
  const derived = showEval ? derivedItems(m, kind, height, sex, adult) : [];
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
            {m.byStudent ? (
              <Txt muted size={13}>
                {' '}
                · {m.recordedByMe ? 'Sen girdin' : 'Öğrenci girdi'}
              </Txt>
            ) : null}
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
      {open
        ? derived.map((d) => (
            <Row key={d.label} style={{ gap: 6 }}>
              {d.band ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: toneColor(c, d.band.tone) }} /> : null}
              <Txt size={13} style={{ flex: 1 }}>
                {d.label}
                {d.value ? ` ${d.value}` : ''}
                {d.band ? ` · ${d.band.label}` : ''}
              </Txt>
            </Row>
          ))
        : null}
      {open && m.note ? (
        <Txt muted size={13}>
          {m.note}
        </Txt>
      ) : null}
      {open && collapsible ? <View style={{ alignSelf: 'flex-end' }}>{deleteLink}</View> : null}
    </Card>
  );
}
