import AsyncStorage from '@react-native-async-storage/async-storage';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { BarChart } from '@/components/bar-chart';
import { canSeeBodyData, usePageRelationship } from '@/components/relationship-parts';
import { Card, Chip, ErrorText, Loading, Row, Screen, Txt, useColors, Wrap } from '@/components/ui';
import { type ExerciseSeries, type ProgressHistory, useProgressHistory } from '@/lib/api';
import { formatDayLong, formatWeekRange } from '@/lib/dates';
import {
  formatNumber,
  type Metric,
  METRICS,
  percentChange,
  type RecordEntry,
  records,
  rangeText,
  seriesKey,
  setsText,
  withUnit,
  weekly,
  weekOf,
  weekStart,
} from '@/lib/progress';

/** En iyi değer ölçülerinde aynı anda çizilen en fazla hareket. */
const MAX_SERIES = 3;

/** Grafikte aynı anda görünen hafta sayısı; daha eskisi yana kaydırarak görülür. */
const VISIBLE_WEEKS = 12;

/** `ids` null: bütün hareketler. */
type Selection = { metric: string; ids: string[] | null };

const DEFAULT: Selection = { metric: 'volume', ids: null };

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
  const [pickedWeek, setPickedWeek] = useState<number | null>(null);
  const [showSets, setShowSets] = useState(false);
  const [range, setRange] = useState<[number, number]>([0, h.weeks]);
  const [moreMetrics, setMoreMetrics] = useState(false);
  const [pickingExercises, setPickingExercises] = useState(false);
  const recs = records(h);

  // Ölçü yalnızca kullanıcı değiştirince değişir; hareket listesi ona uyar.
  const metrics = METRICS.filter((m) => m.key === selection.metric || h.exercises.some(m.applies));
  const metric = metrics.find((m) => m.key === selection.metric) ?? metrics[0];
  // Bu ölçüyle gösterilebilen hareketler, en sık yapılandan başlar.
  const measurable = h.exercises.filter(metric.applies);
  const picked = measurable.filter((e) => selection.ids?.includes(seriesKey(e)));
  // Seçilenlerin hiçbiri bu ölçüye uymuyorsa "Tümü" gösterilir.
  const ids = picked.length > 0 ? picked.map((e) => seriesKey(e)) : null;
  const usable = picked.length > 0 ? picked : measurable;

  const drawn = metric.additive ? usable : usable.slice(0, MAX_SERIES);
  const palette = [c.accent.blue, c.accent.orange, c.accent.purple];
  const series = metric.additive
    ? [{ key: 'total', color: c.primary, values: weekly(h, drawn, metric) }]
    : drawn.map((e, i) => ({ key: seriesKey(e), color: palette[i], values: weekly(h, [e], metric) }));

  const lastFilled = Array.from({ length: h.weeks }, (_, i) => i)
    .filter((i) => series.some((s) => s.values[i] > 0))
    .pop();
  const week = pickedWeek !== null && pickedWeek < h.weeks ? pickedWeek : (lastFilled ?? h.weeks - 1);

  return (
    <>
      <Card>
        <Wrap>
          {metrics
            .filter((m) => !m.advanced || moreMetrics || m.key === metric.key)
            .map((m) => (
              <Chip key={m.key} label={m.label} selected={m.key === metric.key} onPress={() => change({ metric: m.key })} />
            ))}
        </Wrap>
        {metrics.some((m) => m.advanced && m.key !== metric.key) ? (
          <Pressable onPress={() => setMoreMetrics(!moreMetrics)} hitSlop={8}>
            <Txt size={13} color={c.primary}>
              {moreMetrics ? 'Daha az ölçü' : 'Daha fazla ölçü'}
            </Txt>
          </Pressable>
        ) : null}

        <Pressable onPress={() => setPickingExercises(!pickingExercises)} hitSlop={8} accessibilityRole="button">
          <Row>
            <Txt style={{ flex: 1 }}>
              Hareketler: <Txt bold>{ids === null ? `Tümü (${measurable.length})` : `${ids.length} hareket`}</Txt>
            </Txt>
            <Txt size={13} color={c.primary}>
              {pickingExercises ? 'Kapat' : 'Değiştir'}
            </Txt>
          </Row>
        </Pressable>
        {pickingExercises ? <ExerciseChips exercises={measurable} ids={ids} onChange={(next) => change({ ids: next })} /> : null}
      </Card>

      {usable.length === 0 ? (
        <Txt muted>Bu ölçüye uyan bir hareket bu dönemde yapılmadı.</Txt>
      ) : (
        <>
          <Card>
            <Headline h={h} metric={metric} drawn={drawn} series={series} range={range} />
            <BarChart
              series={series}
              labels={Array.from({ length: h.weeks }, (_, i) => `${formatWeekRange(weekStart(h, i))} haftası`)}
              selected={week}
              onSelect={setPickedWeek}
              visible={VISIBLE_WEEKS}
              onRange={(start, end) => setRange([start, Math.min(end, h.weeks)])}
            />
            <Txt muted size={12}>
              {metric.hint} Her sütun bir hafta{metric.additive ? ' (toplam)' : ' (o haftanın en iyisi)'}. Geçmişi görmek için sola kaydır, ayrıntı için sütuna dokun.
              {usable.length > drawn.length ? ` Bu ölçüde en fazla ${MAX_SERIES} hareket çizilir; en sık yapılanlar gösteriliyor.` : ''}
            </Txt>
          </Card>
          <WeekDetail
            h={h}
            week={week}
            metric={metric}
            drawn={drawn}
            recs={recs}
            showSets={showSets}
            onToggleSets={() => setShowSets(!showSets)}
          />
        </>
      )}

    </>
  );
}

/** "Tümü" seçiliyken bir harekete dokunmak yalnız onu seçer; sonrakiler ekler ya da çıkarır. */
function ExerciseChips({
  exercises,
  ids,
  onChange,
}: {
  exercises: ExerciseSeries[];
  ids: string[] | null;
  onChange: (ids: string[] | null) => void;
}) {
  const toggle = (key: string) => {
    const current = ids ?? [];
    const next = current.includes(key) ? current.filter((x) => x !== key) : [...current, key];
    // Hiçbiri ya da hepsi seçiliyse "Tümü".
    const all = exercises.every((e) => next.includes(seriesKey(e)));
    onChange(next.length === 0 || all ? null : next);
  };

  return (
    <Wrap>
      <Chip label="Tümü" selected={ids === null} onPress={() => onChange(null)} />
      {exercises.map((e) => (
        <Chip key={seriesKey(e)} label={e.name} selected={ids?.includes(seriesKey(e)) ?? false} onPress={() => toggle(seriesKey(e))} />
      ))}
    </Wrap>
  );
}

/** Toplanan ölçüde dönem toplamı ve yarılar arası değişim; en iyi değer ölçüsünde hareket başına ilk → son. */
function Headline({
  h,
  metric,
  drawn,
  series,
  range,
}: {
  h: ProgressHistory;
  metric: Metric;
  drawn: ExerciseSeries[];
  series: { key: string; color: string; values: number[] }[];
  /** Grafikte görünen haftalar: [ilk, son + 1). */
  range: [number, number];
}) {
  const c = useColors();
  const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
  const [from, to] = [Math.min(range[0], h.weeks - 1), Math.min(range[1], h.weeks)];
  const last = weekStart(h, to - 1);
  last.setDate(last.getDate() + 6);
  const period = `${formatDayLong(weekStart(h, from))} – ${formatDayLong(last)}`;

  if (metric.additive) {
    const values = series[0].values.slice(from, to);
    const half = Math.floor(values.length / 2);
    const pct = percentChange(sum(values.slice(0, half)), sum(values.slice(half)));
    return (
      <View>
        <Row style={{ alignItems: 'flex-end' }}>
          <Txt bold size={26} style={{ flex: 1 }}>
            {withUnit(sum(values), metric.unit)}
          </Txt>
          {pct !== null ? (
            <Txt bold color={pct > 0 ? c.primary : pct < 0 ? c.warning : c.muted}>
              {pct > 0 ? '+' : pct < 0 ? '−' : '±'}%{Math.round(Math.abs(pct))}
            </Txt>
          ) : null}
        </Row>
        {pct !== null ? (
          <Txt muted size={12}>
            Yüzde, görünen aralığın ikinci yarısını ilk yarısıyla karşılaştırır.
          </Txt>
        ) : null}
        <Txt muted size={12}>
          {period}
        </Txt>
      </View>
    );
  }

  return (
    <View style={{ gap: 4 }}>
      <Txt muted size={12}>
        {period}
      </Txt>
      {series.map((s, i) => {
        const filled = s.values.slice(from, to).filter((v) => v > 0);
        const first = filled[0] ?? 0;
        const last = filled[filled.length - 1] ?? 0;
        return (
          <Row key={s.key}>
            <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: s.color }} />
            <Txt style={{ flex: 1 }}>{drawn[i].name}</Txt>
            <Txt bold>
              {filled.length > 1 ? rangeText(first, last, metric.unit) : withUnit(last, metric.unit)}
            </Txt>
          </Row>
        );
      })}
    </View>
  );
}

/** Seçili haftada hareket başına değer ve istenirse yapılan setler. */
function WeekDetail({
  h,
  week,
  metric,
  drawn,
  recs,
  showSets,
  onToggleSets,
}: {
  h: ProgressHistory;
  week: number;
  metric: Metric;
  drawn: ExerciseSeries[];
  recs: RecordEntry[];
  showSets: boolean;
  onToggleSets: () => void;
}) {
  const c = useColors();
  const rows = drawn
    .map((e) => ({ exercise: e, sessions: e.sessions.filter((p) => weekOf(h, p.startsAt) === week) }))
    .filter((r) => r.sessions.length > 0);

  return (
    <Card>
      <Txt bold>{formatWeekRange(weekStart(h, week))}</Txt>
      {rows.length === 0 ? (
        <Txt muted size={13}>
          Bu hafta seçili hareketler yapılmadı.
        </Txt>
      ) : null}
      {rows.map(({ exercise, sessions }) => {
        const values = sessions.map(metric.value);
        const value = metric.additive ? values.reduce((a, b) => a + b, 0) : Math.max(...values);
        return (
          <View key={seriesKey(exercise)} style={{ gap: 2 }}>
            <Row>
              <Txt style={{ flex: 1 }}>{exercise.name}</Txt>
              <Txt bold>
                {withUnit(value, metric.unit)}
              </Txt>
            </Row>
            {recs
              .filter((r) => r.series === seriesKey(exercise) && sessions.some((p) => p.sessionId === r.sessionId))
              .map((r) => (
                <Txt key={r.sessionId} size={12} bold color={c.primary}>
                  Yeni rekor: {withUnit(r.value, r.unit)} (önceki {r.unit === 'sn' ? withUnit(r.previous, r.unit) : formatNumber(r.previous)})
                </Txt>
              ))}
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
      {rows.length > 0 ? (
        <Pressable onPress={onToggleSets} hitSlop={8}>
          <Txt size={13} color={c.primary}>
            {showSets ? 'Setleri gizle' : 'Setleri göster'}
          </Txt>
        </Pressable>
      ) : null}
    </Card>
  );
}
