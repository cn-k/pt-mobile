import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import {
  type NutritionTotals,
  type Relationship,
  type StudentNutrition,
  useApproveStudentTarget,
  useKeepStudentTarget,
  useSetStudentTarget,
  useStudentNutrition,
  useStudentNutritionDay,
} from '@/lib/api';
import { formatDayLong } from '@/lib/dates';
import { amountText, FOOD_SOURCES, formatAmount, macroText, MEALS } from '@/lib/nutrition';

import { Icon } from './icon';
import { parseTarget, TargetFields, targetText } from './target-fields';
import { Button, Card, ErrorText, ListSkeleton, Loading, Row, Screen, SectionTitle, Txt, useColors } from './ui';

/** Hocanın gördüğü beslenme: hedef (onayla / değiştir) ve öğrenci izin verdiyse günlük toplamlar. */
export function StudentNutritionView({ rel }: { rel: Relationship }) {
  const query = useStudentNutrition(rel.id);
  const n = query.data;
  return (
    <Screen withTopInset={false} title="Beslenme" refreshing={query.isRefetching} onRefresh={() => query.refetch()}>
      <Txt muted>{rel.student.displayName}</Txt>
      {query.isLoading ? <ListSkeleton /> : null}
      <ErrorText error={query.error} />
      {n && !n.following ? (
        <Card>
          <Txt bold>Henüz takip yok</Txt>
          <Txt muted size={14}>
            Öğrencin Beslenme sekmesinden takibi başlatıp seni seçince hedefi burada görünür.
          </Txt>
        </Card>
      ) : null}
      {n?.following ? (
        <>
          <TargetCard relationshipId={rel.id} n={n} />
          <SectionTitle>Son 14 gün</SectionTitle>
          {!n.shareLog ? (
            <Card>
              <Txt muted size={14}>
                Öğrencin günlük kayıtlarını paylaşmıyor. İsterse Beslenme ayarlarından açabilir.
              </Txt>
            </Card>
          ) : n.days.length === 0 ? (
            <Card>
              <Txt muted size={14}>
                Bu dönemde kayıt yok.
              </Txt>
            </Card>
          ) : (
            <Days relationshipId={rel.id} days={n.days} targetKcal={n.target?.kcal ?? null} />
          )}
          <Txt muted size={12}>
            {FOOD_SOURCES}
          </Txt>
        </>
      ) : null}
    </Screen>
  );
}

function TargetCard({ relationshipId, n }: { relationshipId: string; n: StudentNutrition }) {
  const c = useColors();
  const approve = useApproveStudentTarget(relationshipId);
  const keep = useKeepStudentTarget(relationshipId);
  const [editing, setEditing] = useState(false);
  const target = n.target;

  if (n.targetBlocked) {
    return (
      <Card>
        <Txt bold>Günlük hedef yok</Txt>
        <Txt muted size={14}>
          Uygulama bu öğrenciye kalori hedefi vermiyor, sen de koyamazsın. Beslenmesi için doktora ya da diyetisyene danışmalı.
        </Txt>
      </Card>
    );
  }
  if (editing) return <TargetForm relationshipId={relationshipId} n={n} onClose={() => setEditing(false)} />;

  const pending = n.canSetTarget && target?.approval === 'pending';
  const change = target?.weightChangeKg;
  return (
    <Card>
      <Txt muted size={13}>
        Günlük hedef
      </Txt>
      {target ? (
        <>
          <Row style={{ alignItems: 'baseline', gap: 6 }}>
            <Txt bold size={26}>
              {formatAmount(target.kcal)}
            </Txt>
            <Txt muted>kcal</Txt>
          </Row>
          <Txt muted size={14}>
            {macroText(target)}
          </Txt>
          <Txt size={13} color={pending ? c.warning : c.muted}>
            {target.setBy === 'trainer'
              ? 'Hedefi hocası belirledi'
              : pending
                ? 'Öğrencin belirledi, onayını bekliyor'
                : target.approval === 'approved'
                  ? 'Öğrencin belirledi, onaylandı'
                  : 'Öğrencin belirledi'}
          </Txt>
        </>
      ) : (
        <Txt muted>Hedef yok</Txt>
      )}
      {change ? (
        <Txt size={14}>
          Hedef konduğundan beri kilosu {formatAmount(Math.abs(change))} kg {change < 0 ? 'azaldı' : 'arttı'}.
        </Txt>
      ) : null}
      <ErrorText error={approve.error ?? keep.error} />
      {n.canSetTarget ? (
        <Row>
          {pending && target ? (
            <View style={{ flex: 1 }}>
              <Button small variant="success" icon="check" title="Onayla" loading={approve.isPending} onPress={() => approve.mutate({ targetId: target.id })} />
            </View>
          ) : null}
          {change && target?.setBy === 'trainer' ? (
            <View style={{ flex: 1 }}>
              <Button small title="Aynı kalsın" loading={keep.isPending} onPress={() => keep.mutate()} />
            </View>
          ) : null}
          <View style={{ flex: 1 }}>
            <Button
              small
              title={target ? 'Değiştir' : 'Hedef koy'}
              disabled={approve.isPending || keep.isPending}
              onPress={() => {
                approve.reset();
                keep.reset();
                setEditing(true);
              }}
            />
          </View>
        </Row>
      ) : null}
    </Card>
  );
}

function TargetForm({ relationshipId, n, onClose }: { relationshipId: string; n: StudentNutrition; onClose: () => void }) {
  const save = useSetStudentTarget(relationshipId);
  const [text, setText] = useState(targetText(n.target));
  const value = parseTarget(text, n.minKcal);
  return (
    <Card>
      <Txt bold>Günlük hedef</Txt>
      <TargetFields text={text} onChange={setText} minKcal={n.minKcal} />
      <Txt muted size={13}>
        {n.minKcal !== null ? `En az ${formatAmount(n.minKcal)} kcal. ` : ''}Kaydedince hemen geçerli olur ve öğrencine bildirim gider.
      </Txt>
      <ErrorText error={save.error} />
      <Row>
        <View style={{ flex: 1 }}>
          <Button title="Vazgeç" disabled={save.isPending} onPress={onClose} />
        </View>
        <View style={{ flex: 1 }}>
          <Button
            title="Kaydet"
            disabled={!value}
            loading={save.isPending}
            onPress={() => save.mutate(value!, { onSuccess: onClose })}
          />
        </View>
      </Row>
    </Card>
  );
}

function Days({ relationshipId, days, targetKcal }: { relationshipId: string; days: NutritionTotals[]; targetKcal: number | null }) {
  const c = useColors();
  const [open, setOpen] = useState<string | null>(null);
  const average = (value: (d: NutritionTotals) => number) => Math.round(days.reduce((sum, d) => sum + value(d), 0) / days.length);
  return (
    <>
      <Card>
        <Txt muted size={13}>
          Kayıt girdiği {days.length} günün ortalaması
        </Txt>
        <Txt bold size={17}>
          {formatAmount(average((d) => d.kcal))} kcal · {formatAmount(average((d) => d.proteinG))} g protein
        </Txt>
      </Card>
      <Card style={{ gap: 0, paddingVertical: 4 }}>
        {days.map((d, i) => {
          const expanded = open === d.date;
          const diff = targetKcal === null ? null : d.kcal - targetKcal;
          return (
            <View key={d.date} style={{ borderTopWidth: i === 0 ? 0 : StyleSheet.hairlineWidth, borderTopColor: c.border }}>
              <Pressable
                onPress={() => setOpen(expanded ? null : d.date)}
                accessibilityRole="button"
                accessibilityState={{ expanded }}
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 11, opacity: pressed ? 0.6 : 1 })}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Txt bold>{formatDayLong(`${d.date}T12:00:00`)}</Txt>
                  <Txt muted size={13}>
                    {formatAmount(d.kcal)} kcal · {formatAmount(d.proteinG)} g protein
                  </Txt>
                  {/* Geçmiş günler de bugünkü hedefle karşılaştırılır. */}
                  {diff !== null ? (
                    <Txt muted size={13}>
                      {diff === 0 ? 'Hedefte' : `Şimdiki hedeften ${formatAmount(Math.abs(diff))} kcal ${diff > 0 ? 'fazla' : 'az'}`}
                    </Txt>
                  ) : null}
                </View>
                <Icon name={expanded ? 'chevronUp' : 'chevronDown'} size={14} color={c.muted} />
              </Pressable>
              {expanded ? <DayEntries relationshipId={relationshipId} date={d.date} /> : null}
            </View>
          );
        })}
      </Card>
    </>
  );
}

function DayEntries({ relationshipId, date }: { relationshipId: string; date: string }) {
  const day = useStudentNutritionDay(relationshipId, date);
  if (day.isLoading) return <Loading />;
  return (
    <View style={{ gap: 10, paddingBottom: 12 }}>
      <ErrorText error={day.error} />
      {MEALS.map((m) => {
        const entries = day.data?.entries.filter((e) => e.meal === m.key) ?? [];
        if (entries.length === 0) return null;
        return (
          <View key={m.key} style={{ gap: 4 }}>
            <Txt muted bold size={13}>
              {m.label}
            </Txt>
            {entries.map((e) => (
              <Row key={e.id} style={{ alignItems: 'flex-start' }}>
                <Txt size={14} style={{ flex: 1 }}>
                  {e.name}, {amountText(e)}
                </Txt>
                <Txt muted size={14}>
                  {formatAmount(e.kcal, 0)} kcal
                </Txt>
              </Row>
            ))}
          </View>
        );
      })}
    </View>
  );
}
