import AsyncStorage from '@react-native-async-storage/async-storage';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { BarChart } from '@/components/bar-chart';
import { Icon } from '@/components/icon';
import { canSeeBodyData, usePageRelationship } from '@/components/relationship-parts';
import { Card, ErrorText, Field, IconButton, ListGroup, Loading, Row, Screen, Segmented, Txt, useColors } from '@/components/ui';
import { type ExerciseSeries, type ExerciseSessionPoint, type ProgressHistory, useProgressHistory } from '@/lib/api';
import { formatDayLong } from '@/lib/dates';
import {
  type Bucket,
  buckets,
  type ExerciseGroup,
  exerciseGroups,
  type Metric,
  METRICS,
  metricValue,
  type Period,
  previousBest,
  seriesKey,
  sessionsIn,
  setsText,
  withUnit,
} from '@/lib/progress';

/** Aynı anda seçilebilen en fazla egzersiz. */
const MAX_SERIES = 3;

/** Grafikte aynı anda görünen sütun sayısı; daha eskisi yana kaydırarak görülür. */
const VISIBLE_BARS = 5;

const PERIODS: { key: Period; label: string }[] = [
  { key: 'week', label: 'Haftalık' },
  { key: 'month', label: 'Aylık' },
];

/** null: henüz seçim yapılmadı; en sık yapılan egzersiz ve ona uyan ilk ölçü gösterilir. */
type Selection = { metric: string | null; ids: string[] | null; period: Period };

const DEFAULT: Selection = { metric: null, ids: null, period: 'week' };

/** Seçim telefonda, öğrenci başına hatırlanır. */
function useSelection(relationshipId: string) {
  const key = `progress-chart:${relationshipId}`;
  const [selection, setSelection] = useState(DEFAULT);
  useEffect(() => {
    AsyncStorage.getItem(key)
      .then((saved) => {
        if (saved) setSelection({ ...DEFAULT, ...JSON.parse(saved) });
      })
      .catch(() => {});
  }, [key]);
  const change = (patch: Partial<Selection>) => {
    const next = { ...selection, ...patch };
    setSelection(next);
    AsyncStorage.setItem(key, JSON.stringify(next)).catch(() => {});
  };
  return [selection, change] as const;
}

/** Antrenman gelişimi: tek grafik; neyin ve hangi hareketlerin çizileceği seçilir. */
export default function ProgressScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { rel } = usePageRelationship(id);
  const [selection, change] = useSelection(id);
  const visible = rel ? canSeeBodyData(rel) : false;
  const history = useProgressHistory(id, 'all', visible);
  const h = history.data;

  if (rel && !visible) {
    return (
      <Screen withTopInset={false}>
        <Txt muted>Öğrenciyle çalışma bittiği için antrenman verisi artık görünmüyor.</Txt>
      </Screen>
    );
  }

  return (
    <Screen withTopInset={false} refreshing={history.isRefetching} onRefresh={() => history.refetch()}>
      {history.isLoading ? <Loading /> : null}
      <ErrorText error={history.error} />
      {h && h.workouts.length === 0 ? (
        <Txt muted>Henüz gösterilecek antrenman yok. Set girilen dersler, ders bitince burada görünür.</Txt>
      ) : null}
      {h && h.workouts.length > 0 ? <Chart h={h} selection={selection} change={change} /> : null}
    </Screen>
  );
}

function Chart({ h, selection, change }: { h: ProgressHistory; selection: Selection; change: (p: Partial<Selection>) => void }) {
  const c = useColors();
  const [picked, setPicked] = useState<number | null>(null);
  const [showSets, setShowSets] = useState(false);
  const [picking, setPicking] = useState(false);

  const groups = exerciseGroups(h);
  const all = groups.flatMap((g) => g.exercises);
  // En sık yapılan, ölçülebilen egzersiz; kayıtlı seçim artık listede yoksa da buna dönülür.
  const fallback = h.exercises.find((e) => METRICS.some((m) => m.applies(e))) ?? h.exercises[0];
  const saved = selection.ids?.map((key) => all.find((e) => seriesKey(e) === key)).filter((e) => e !== undefined);
  const chosen = saved && (saved.length > 0 || selection.ids?.length === 0) ? saved.slice(0, MAX_SERIES) : [fallback];

  const metric = METRICS.find((m) => m.key === selection.metric) ?? METRICS.find((m) => chosen.some(m.applies)) ?? METRICS[0];
  // Ölçü yeni seçilenlerin hiçbirine uymuyorsa uyan ilk ölçüye geçilir (yalnızca plank seçilince süre gibi).
  const changeExercises = (ids: string[]) => {
    const next = all.filter((e) => ids.includes(seriesKey(e)));
    const fits = next.some(metric.applies) ? metric : METRICS.find((m) => next.some(m.applies));
    change({ ids, metric: (fits ?? metric).key });
  };
  const palette = [c.accent.blue, c.accent.orange, c.accent.purple];
  // Renk egzersizin seçimdeki yerine bağlıdır; ölçü değişince değişmez.
  const drawn = chosen.map((e, i) => ({ exercise: e, color: palette[i] })).filter((d) => metric.applies(d.exercise));
  const bars = buckets(h, selection.period);
  const series = drawn.map((d) => ({
    key: seriesKey(d.exercise),
    color: d.color,
    values: bars.map((b) => metricValue(sessionsIn(b, d.exercise), metric)),
  }));

  const lastFilled = bars
    .map((_, i) => i)
    .filter((i) => series.some((s) => s.values[i] > 0))
    .pop();
  const current = picked !== null && picked < bars.length ? picked : (lastFilled ?? bars.length - 1);
  const changePeriod = (period: Period) => {
    setPicked(null);
    change({ period });
  };

  return (
    <Card>
      <Row style={{ alignItems: 'flex-start' }}>
        <View style={{ flex: 1, gap: 6 }}>
          {chosen.length === 0 ? <Txt muted>Grafiği görmek için egzersiz seç.</Txt> : null}
          {chosen.map((e, i) => {
            const shown = drawn.some((d) => d.exercise === e);
            const note = e.sessions.length === 0 ? 'Henüz yapılmadı' : !shown ? 'Bu ölçüde yok' : null;
            return (
              <Row key={seriesKey(e)}>
                <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: shown ? palette[i] : c.border }} />
                <Txt bold={shown} muted={!shown} style={{ flexShrink: 1 }}>
                  {e.name}
                </Txt>
                {note ? (
                  <Txt muted size={12}>
                    {note}
                  </Txt>
                ) : null}
              </Row>
            );
          })}
        </View>
        <Pressable onPress={() => setPicking(true)} hitSlop={12} accessibilityRole="button" accessibilityLabel="Egzersizleri değiştir">
          <Txt color={c.primary}>{chosen.length > 0 ? 'Değiştir' : 'Seç'}</Txt>
        </Pressable>
      </Row>
      <ExercisePicker visible={picking} onClose={() => setPicking(false)} groups={groups} selected={chosen.map(seriesKey)} onChange={changeExercises} />

      <Segmented options={METRICS.map((m) => ({ key: m.key, label: m.short }))} value={metric.key} onChange={(key) => change({ metric: key })} />
      {chosen.length > 0 && drawn.length === 0 ? (
        <Txt muted size={13}>
          {metric.missing}
        </Txt>
      ) : null}
      {lastFilled !== undefined ? (
        <>
          <Row style={{ justifyContent: 'flex-end', gap: 16 }}>
            {PERIODS.map((p) => {
              const on = p.key === selection.period;
              return (
                <Pressable key={p.key} onPress={() => changePeriod(p.key)} hitSlop={10} accessibilityRole="button" accessibilityState={{ selected: on }}>
                  <Txt size={13} bold={on} color={on ? c.primary : c.muted}>
                    {p.label}
                  </Txt>
                </Pressable>
              );
            })}
          </Row>
          <BarChart
            key={selection.period}
            series={series}
            labels={bars.map(
              (b, i) =>
                `${b.title}: ${drawn.map((d, k) => `${d.exercise.name} ${series[k].values[i] > 0 ? withUnit(series[k].values[i], metric.unit) : 'yok'}`).join(', ')}`,
            )}
            captions={bars.map((b) => b.caption)}
            format={(v) => withUnit(v, metric.unit)}
            selected={current}
            onSelect={setPicked}
            visible={VISIBLE_BARS}
          />
          <Txt muted size={12}>
            <Txt bold muted size={12}>
              {metric.label}:
            </Txt>{' '}
            {metric.hint} {selection.period === 'week' ? 'Her sütun bir hafta, altındaki tarih haftanın ilk günü.' : 'Her sütun bir ay.'}
          </Txt>
          <View style={{ height: 1, backgroundColor: c.border }} />
          <PeriodDetail
            bucket={bars[current]}
            metric={metric}
            rows={drawn.map((d, i) => ({
              exercise: d.exercise,
              sessions: sessionsIn(bars[current], d.exercise),
              previous: previousBest(series[i].values, current),
            }))}
            showSets={showSets}
            onToggleSets={() => setShowSets(!showSets)}
          />
        </>
      ) : null}
    </Card>
  );
}

/** Egzersiz seçimi: programlardaki ve derslerde yapılanlar, aramalı; en fazla `MAX_SERIES` tanesi işaretlenir. */
function ExercisePicker({
  visible,
  onClose,
  groups,
  selected,
  onChange,
}: {
  visible: boolean;
  onClose: () => void;
  groups: ExerciseGroup[];
  selected: string[];
  onChange: (ids: string[]) => void;
}) {
  const c = useColors();
  const [search, setSearch] = useState('');
  const text = search.trim().toLocaleLowerCase('tr');
  const found = groups
    .map((g) => ({ ...g, exercises: g.exercises.filter((e) => e.name.toLocaleLowerCase('tr').includes(text)) }))
    .filter((g) => g.exercises.length > 0);
  const full = selected.length >= MAX_SERIES;

  function close() {
    setSearch('');
    onClose();
  }

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
      <Screen title="Egzersiz seç" right={<IconButton icon="check" label="Bitti" accessibilityLabel="Bitti" onPress={close} />}>
        <Txt muted size={13}>
          {full
            ? `${MAX_SERIES} egzersiz seçili. Başkasını seçmek için birine dokunup kaldır.`
            : `En fazla ${MAX_SERIES} egzersiz seçebilirsin (${selected.length} seçili).`}
        </Txt>
        <Field value={search} onChangeText={setSearch} placeholder="Egzersiz ara" autoCorrect={false} />
        {found.length === 0 ? <Txt muted>Bu adla egzersiz yok</Txt> : null}
        {found.map((g) => (
          <View key={g.title} style={{ gap: 8 }}>
            <Txt muted size={13}>
              {g.title}
            </Txt>
            <ListGroup>
              {g.exercises.map((e, i) => {
                const key = seriesKey(e);
                const on = selected.includes(key);
                return (
                  <Pressable
                    key={key}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: on, disabled: full && !on }}
                    disabled={full && !on}
                    onPress={() => onChange(on ? selected.filter((x) => x !== key) : [...selected, key])}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 12,
                      paddingHorizontal: 14,
                      paddingVertical: 13,
                      borderTopWidth: i === 0 ? 0 : StyleSheet.hairlineWidth,
                      borderTopColor: c.border,
                      opacity: full && !on ? 0.4 : 1,
                    }}>
                    <Txt bold={on} style={{ flex: 1 }}>
                      {e.name}
                    </Txt>
                    {e.sessions.length === 0 ? (
                      <Txt muted size={12}>
                        Henüz yapılmadı
                      </Txt>
                    ) : null}
                    <View style={{ width: 18 }}>{on ? <Icon name="check" size={16} color={c.primary} /> : null}</View>
                  </Pressable>
                );
              })}
            </ListGroup>
          </View>
        ))}
      </Screen>
    </Modal>
  );
}

/** Seçili haftada ya da ayda hareket başına değer ve istenirse yapılan setler. */
function PeriodDetail({
  bucket,
  metric,
  rows,
  showSets,
  onToggleSets,
}: {
  bucket: Bucket;
  metric: Metric;
  /** `previous`: bu dönem rekorsa önceki en iyi değer. */
  rows: { exercise: ExerciseSeries; sessions: ExerciseSessionPoint[]; previous: number | null }[];
  showSets: boolean;
  onToggleSets: () => void;
}) {
  const c = useColors();
  const done = rows.filter((r) => r.sessions.length > 0);

  return (
    <View style={{ gap: 10 }}>
      <Txt bold>{bucket.title}</Txt>
      {done.length === 0 ? (
        <Txt muted size={13}>
          Seçili egzersizler bu dönemde yapılmadı.
        </Txt>
      ) : null}
      {done.map(({ exercise, sessions, previous }) => {
        return (
          <View key={seriesKey(exercise)} style={{ gap: 2 }}>
            <Row>
              <Txt style={{ flex: 1 }}>{exercise.name}</Txt>
              <Txt bold>
                {withUnit(metricValue(sessions, metric), metric.unit)}
              </Txt>
            </Row>
            {previous !== null ? (
              <Txt size={12} bold color={c.primary}>
                Yeni rekor (önceki {withUnit(previous, metric.unit)})
              </Txt>
            ) : null}
            {showSets
              ? sessions.map((p) => (
                  <Txt key={p.sessionId} muted size={13}>
                    {formatDayLong(p.startsAt)}: {setsText(exercise.measureType, p.sets)}
                  </Txt>
                ))
              : null}
          </View>
        );
      })}
      {done.length > 0 ? (
        <Pressable onPress={onToggleSets} hitSlop={8}>
          <Txt size={13} color={c.primary}>
            {showSets ? 'Setleri gizle' : 'Setleri göster'}
          </Txt>
        </Pressable>
      ) : null}
    </View>
  );
}
