import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { canSeeBodyData, usePageRelationship } from '@/components/relationship-parts';
import { Card, Chip, ErrorText, Loading, Row, Screen, SectionTitle, Txt, useColors, Wrap } from '@/components/ui';
import { type ExerciseProgress, useTrainingProgress } from '@/lib/api';
import { formatDayLong } from '@/lib/dates';
import { describeChange, formatValue, percentChange } from '@/lib/progress';

const WINDOWS = [4, 8, 12];

function fmt(n: number): string {
  return n.toLocaleString('tr-TR', { maximumFractionDigits: 1 });
}

/** Derslerde girilen setlerden antrenman gelişimi: hacim ve egzersiz bazında en iyi değerler. */
export default function ProgressScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { rel } = usePageRelationship(id);
  const [window, setWindow] = useState(4);
  const visible = rel ? canSeeBodyData(rel) : false;
  const progress = useTrainingProgress(id, window, visible);
  const p = progress.data;

  if (rel && !visible) {
    return (
      <Screen withTopInset={false}>
        <Txt muted>Bağlantı bittiği için öğrencinin antrenman verisi artık görünmüyor.</Txt>
      </Screen>
    );
  }

  return (
    <Screen withTopInset={false} refreshing={progress.isRefetching} onRefresh={() => progress.refetch()}>
      <Wrap>
        {WINDOWS.map((w) => (
          <Chip key={w} label={`Son ${w} antrenman`} selected={window === w} onPress={() => setWindow(w)} />
        ))}
      </Wrap>
      {progress.isLoading ? <Loading /> : null}
      <ErrorText error={progress.error} />
      {p && p.workoutsInWindow === 0 ? (
        <Txt muted>Henüz setleri girilmiş bir ders yok. Derslerde set girildikçe gelişim burada görünür.</Txt>
      ) : null}
      {p && p.workoutsInWindow > 0 ? (
        <>
          <VolumeCard recent={p.volumeRecentKg} previous={p.volumePreviousKg} window={p.window} workouts={p.recentWorkouts} />
          <SectionTitle>Egzersizler</SectionTitle>
          {p.exercises.map((e) => (
            <ExerciseCard key={e.exerciseId} e={e} />
          ))}
          <Txt muted size={13}>
            Her egzersizde, son {p.window} antrenman içinde yapıldığı ilk ve son dersteki en iyi set karşılaştırılır: ağırlıklı egzersizde
            en ağır set, diğerlerinde en çok tekrar ya da en uzun süre. Tahmini maksimum, ağırlık ve tekrardan hesaplanan tek tekrarlık
            ağırlıktır (Epley).
          </Txt>
        </>
      ) : null}
    </Screen>
  );
}

function VolumeCard({
  recent,
  previous,
  window,
  workouts,
}: {
  recent: number;
  previous: number | null;
  window: number;
  workouts: { sessionId: string; volumeKg: number }[];
}) {
  const c = useColors();
  const pct = percentChange(previous, recent);
  const max = Math.max(1, ...workouts.map((w) => w.volumeKg));
  return (
    <Card>
      <Txt muted size={13}>
        Son {window} antrenmanda toplam hacim
      </Txt>
      <Row style={{ alignItems: 'flex-end' }}>
        <Txt bold size={26} style={{ flex: 1 }}>
          {fmt(recent)} kg
        </Txt>
        {pct !== null ? (
          <Txt bold color={pct > 0 ? c.primary : pct < 0 ? c.warning : c.muted}>
            {pct > 0 ? '+' : pct < 0 ? '−' : ''}%{fmt(Math.abs(pct))}
          </Txt>
        ) : null}
      </Row>
      <Txt muted size={12}>
        {pct !== null ? `Önceki ${window} antrenmana göre` : 'Karşılaştırma için yeterli antrenman yok'}
        {' · hacim = set × tekrar × kg'}
      </Txt>
      {workouts.length > 1 ? (
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4, height: 56 }}>
          {workouts.map((w, i) => (
            <View
              key={w.sessionId}
              style={{
                flex: 1,
                height: 6 + (w.volumeKg / max) * 50,
                borderRadius: 4,
                backgroundColor: i >= workouts.length - window ? c.primary : c.border,
              }}
            />
          ))}
        </View>
      ) : null}
    </Card>
  );
}

function ExerciseCard({ e }: { e: ExerciseProgress }) {
  const c = useColors();
  const diff = e.last - e.first;
  return (
    <Card style={{ gap: 4 }}>
      <Row>
        <Txt bold style={{ flex: 1 }}>
          {e.name}
        </Txt>
        {e.workouts > 1 && diff !== 0 ? (
          <Txt bold color={diff > 0 ? c.primary : c.warning}>
            {diff > 0 ? '+' : '−'}
            {formatValue(e.measureType, Math.abs(diff))}
          </Txt>
        ) : null}
      </Row>
      <Txt>{describeChange(e)}</Txt>
      {e.firstEst1Rm !== null && e.lastEst1Rm !== null && e.lastEst1Rm > 0 ? (
        <Txt muted size={13}>
          Tahmini maksimum: {e.workouts > 1 ? `${fmt(e.firstEst1Rm)} → ` : ''}
          {fmt(e.lastEst1Rm)} kg
        </Txt>
      ) : null}
      <Txt muted size={12}>
        {e.workouts} antrenman · en iyi {formatValue(e.measureType, e.best)} · son {formatDayLong(e.lastAt)}
      </Txt>
    </Card>
  );
}
