import { type Href, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { GymVisit } from '@/lib/api';
import { formatDate } from '@/lib/credits';
import { formatDayLong, formatTime, toLocalDateString } from '@/lib/dates';

import { Button, Card, Row, Txt, useColors } from './ui';

/** Liste her dokunuşta bu kadar uzar. */
const PAGE = 20;

/** "Son ders 24.12.2026 · 2 planlı"; ikisi de yoksa `empty`. */
export function visitSummary(visits: GymVisit[], empty: string): string {
  const last = visits.filter((v) => v.status === 'attended').sort((a, b) => b.startsAt.localeCompare(a.startsAt))[0];
  const planned = visits.filter((v) => v.status === 'scheduled').length;
  return (
    [last ? `Son ders ${formatDate(toLocalDateString(new Date(last.startsAt)))}` : null, planned > 0 ? `${planned} planlı` : null]
      .filter(Boolean)
      .join(' · ') || empty
  );
}

/**
 * Bir öğrencinin birebir ya da grup dersleri, durumlarıyla (Planlandı, Geldi, Gelmedi, İptal); hoca, öğrenci ve
 * yöneticide aynı liste. `href` verilen satır dokununca açılır.
 */
export function VisitList({
  visits,
  empty,
  hideTrainer = false,
  href,
}: {
  visits: GymVisit[];
  empty: string;
  /** Hep aynı hocanın dersleriyse adı her satırda yazmaz. */
  hideTrainer?: boolean;
  href?: (v: GymVisit) => Href | null;
}) {
  const c = useColors();
  const [count, setCount] = useState(PAGE);
  const status = {
    scheduled: { label: 'Planlandı', color: c.primary },
    attended: { label: 'Geldi', color: c.success },
    no_show: { label: 'Gelmedi', color: c.danger },
    cancelled: { label: 'İptal', color: c.muted },
  };
  return (
    <Card>
      {visits.length === 0 ? (
        <Txt muted size={14}>
          {empty}
        </Txt>
      ) : null}
      <View>
        {visits.slice(0, count).map((v, i) => {
          const target = href?.(v);
          const when = v.title ? `${formatDayLong(v.startsAt)}, ${formatTime(v.startsAt)}` : formatTime(v.startsAt);
          return (
            <Pressable
              key={v.id}
              disabled={!target}
              accessibilityRole={target ? 'button' : undefined}
              onPress={() => router.push(target!)}
              style={({ pressed }) => ({
                paddingVertical: 8,
                opacity: pressed ? 0.6 : 1,
                borderTopWidth: i === 0 ? 0 : StyleSheet.hairlineWidth,
                borderTopColor: c.border,
              })}>
              <Row style={{ gap: 12 }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Txt bold>{v.title ?? formatDayLong(v.startsAt)}</Txt>
                  <Txt muted size={14}>
                    {[when, hideTrainer ? null : v.trainer.displayName, v.workout].filter(Boolean).join(' · ')}
                  </Txt>
                </View>
                <Txt bold size={14} color={status[v.status].color}>
                  {status[v.status].label}
                </Txt>
              </Row>
            </Pressable>
          );
        })}
      </View>
      {visits.length > count ? <Button title="Daha fazla göster" variant="secondary" onPress={() => setCount(count + PAGE)} /> : null}
    </Card>
  );
}
