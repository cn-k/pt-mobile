import { type Href, router, Stack, useLocalSearchParams } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import {
  AssignedProgramCard,
  canSeeBodyData,
  ContactCard,
  EndRelationshipLink,
  usePageRelationship,
} from '@/components/relationship-parts';
import { Button, Card, ErrorText, Loading, Row, Screen, Txt, useColors } from '@/components/ui';
import { useCredits, useMeasurements, useRelationshipMetrics, useTrainingProgress } from '@/lib/api';
import { formatDayLong } from '@/lib/dates';
import { describeChange } from '@/lib/progress';

/**
 * Bir bağlantının sayfası. Hoca için öğrenci sayfası, öğrenci için hocasının sayfası.
 * Üstte kişi ve hızlı eylemler, ortada özet kutuları, altta ayrıntı ekranlarına giden liste.
 * Her bilginin tek bir yeri var: ayrıntılar kendi ekranında, burada sadece özeti.
 */
export default function RelationshipScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { rels, rel, person } = usePageRelationship(id);
  const credits = useCredits(id);
  const metrics = useRelationshipMetrics(id);
  const bodyVisible = rel ? canSeeBodyData(rel) : false;
  const measurements = useMeasurements(id, bodyVisible);
  const progress = useTrainingProgress(id, 4, bodyVisible);

  if (rels.isLoading || credits.isLoading) return <Loading />;
  if (!rel || !person) return <ErrorText error={rels.error ?? new Error('Bağlantı bulunamadı')} />;

  const c = credits.data;
  const m = metrics.data;
  const weights = (measurements.data ?? []).filter((x) => x.weightKg !== null);
  const lastWeight = weights[0]?.weightKg ?? null;
  const weightDiff = weights.length > 1 ? (weights[0].weightKg as number) - (weights[weights.length - 1].weightKg as number) : null;
  const activePackages = c?.packages.filter((p) => p.status === 'active').length ?? 0;
  const topExercise = progress.data?.exercises.find((e) => e.workouts > 1 && e.last !== e.first) ?? progress.data?.exercises[0];
  const active = rel.status === 'active';

  function refresh() {
    rels.refetch();
    credits.refetch();
    metrics.refetch();
    if (bodyVisible) {
      measurements.refetch();
      progress.refetch();
    }
  }

  const go = (path: 'progress' | 'measurements' | 'sessions' | 'packages', params: Record<string, string> = {}) =>
    router.push({ pathname: `/relationship/[id]/${path}`, params: { id, ...params } } as Href);

  return (
    <Screen withTopInset={false} refreshing={rels.isRefetching || credits.isRefetching} onRefresh={refresh}>
      <Stack.Screen options={{ title: person.displayName }} />
      {rel.status === 'ended' ? (
        <Card>
          <Txt bold>Bağlantı bitti</Txt>
          <Txt muted size={13}>
            {rel.myRole === 'trainer'
              ? 'Geçmiş dersler ve paketler burada kalır. Yeniden çalışmaya başlamak için yeni bir davet kodu paylaşın.'
              : 'Geçmiş dersler ve paketler burada kalır.'}
          </Txt>
        </Card>
      ) : null}
      <ContactCard rel={rel} />

      {active ? (
        <Row>
          <View style={{ flex: 1 }}>
            <Button title="Ders iste" onPress={() => router.push({ pathname: '/session/new', params: { relationshipId: id } })} />
          </View>
          <View style={{ flex: 1 }}>
            <Button title="Ölçüm ekle" variant="secondary" onPress={() => go('measurements', { add: '1' })} />
          </View>
        </Row>
      ) : null}

      <Row style={{ alignItems: 'stretch' }}>
        <Tile label="Kalan hak" value={!c || c.packages.length === 0 ? '-' : String(c.remaining)} />
        <Tile label="Bu ay ders" value={m ? String(m.completedThisMonth) : '-'} />
        <Tile label="Kilo" value={lastWeight !== null ? `${fmt(lastWeight)} kg` : '-'} />
      </Row>

      {rel.myRole === 'trainer' && active ? <AssignedProgramCard rel={rel} /> : null}
      {rel.myRole === 'student' && rel.assignedProgram ? (
        <Card>
          <Txt muted size={13}>
            Programınız
          </Txt>
          <Txt bold>{rel.assignedProgram.name}</Txt>
        </Card>
      ) : null}

      <Card style={{ paddingVertical: 0, gap: 0 }}>
        {bodyVisible ? (
          <NavRow
            first
            title="Gelişim"
            subtitle={
              topExercise
                ? `${topExercise.name}: ${describeChange(topExercise)}`
                : progress.isLoading
                  ? ' '
                  : 'Derslerde set girildikçe gelişim burada görünür'
            }
            onPress={() => go('progress')}
          />
        ) : null}
        {bodyVisible ? (
          <NavRow
            title="Ölçümler"
            subtitle={
              weightDiff !== null
                ? `İlk ölçümden bu yana ${weightDiff > 0 ? '+' : weightDiff < 0 ? '−' : ''}${fmt(Math.abs(weightDiff))} kg`
                : (measurements.data?.length ?? 0) > 0
                  ? `${measurements.data!.length} ölçüm`
                  : 'Henüz ölçüm yok'
            }
            onPress={() => go('measurements')}
          />
        ) : null}
        <NavRow
          first={!bodyVisible}
          title="Dersler"
          subtitle={
            m?.lastSessionAt
              ? `${m.attendanceRate !== null ? `Gelme oranı %${Math.round(m.attendanceRate * 100)} · ` : ''}son ders ${formatDayLong(m.lastSessionAt)}`
              : 'Henüz yapılan ders yok'
          }
          onPress={() => go('sessions')}
        />
        <NavRow
          title="Paketler"
          subtitle={!c || c.packages.length === 0 ? 'Paket yok' : `${activePackages} aktif paket · ${c.packages.length} toplam`}
          onPress={() => go('packages')}
        />
      </Card>

      {active ? <EndRelationshipLink rel={rel} /> : null}
    </Screen>
  );
}

function fmt(n: number): string {
  return n.toLocaleString('tr-TR', { maximumFractionDigits: 1 });
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <Card style={{ flex: 1, gap: 4 }}>
      <Txt bold size={20} numberOfLines={1}>
        {value}
      </Txt>
      <Txt muted size={12}>
        {label}
      </Txt>
    </Card>
  );
}

function NavRow({ title, subtitle, onPress, first }: { title: string; subtitle: ReactNode; onPress: () => void; first?: boolean }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 12,
        borderTopWidth: first ? 0 : 1,
        borderTopColor: c.border,
        opacity: pressed ? 0.6 : 1,
      })}>
      <View style={{ flex: 1, gap: 2 }}>
        <Txt bold>{title}</Txt>
        <Txt muted size={13} numberOfLines={1}>
          {subtitle}
        </Txt>
      </View>
      <Txt muted size={20}>
        ›
      </Txt>
    </Pressable>
  );
}
