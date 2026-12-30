import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import {
  errorMessage,
  type FoodLogEntry,
  type Meal,
  type Nutrition,
  type NutritionTotals,
  useCopyNutritionDay,
  useDeleteFoodLog,
  useKeepNutritionTarget,
  useMe,
  useNutrition,
  useNutritionDay,
} from '@/lib/api';
import { addDays, daysBetween, formatDayLong, toLocalDateString } from '@/lib/dates';
import { amountText, FOOD_SOURCES, formatAmount, MEALS } from '@/lib/nutrition';

import { Alert } from './alert';
import { Icon } from './icon';
import { TabScreen } from './tab-screen';
import { Button, Card, ErrorText, IconButton, ListSkeleton, Row, Txt, useColors } from './ui';

/** Sunucu daha eski güne kayıt kabul etmez. */
const MAX_PAST_DAYS = 30;

/** Kişinin kendi beslenmesi: başlamadıysa tanıtım, başladıysa seçili günün toplamı ve öğünleri. */
export function NutritionHome({ stacked }: { stacked?: boolean }) {
  const me = useMe();
  const query = useNutrition();
  const n = query.data;
  // Kaç gün önce; tarih saklanmaz ki uygulama açıkken gece yarısı geçince "Bugün" doğru kalsın.
  const [daysAgo, setDaysAgo] = useState(0);
  const day = addDays(new Date(), -daysAgo);
  const date = toLocalDateString(day);
  const log = useNutritionDay(date, n?.active === true);
  const consentMissing = me.data?.healthDataConsent === false;

  return (
    <TabScreen
      title="Beslenme"
      stacked={stacked}
      right={
        n?.active ? (
          <IconButton icon="sliders" accessibilityLabel="Beslenme ayarları" onPress={() => router.push('/nutrition/settings')} />
        ) : undefined
      }
      refreshing={query.isRefetching || log.isRefetching}
      onRefresh={() => Promise.all([query.refetch(), n?.active ? log.refetch() : null])}>
      {query.isLoading ? <ListSkeleton /> : null}
      <ErrorText error={query.error} />
      {n && !n.active ? <Intro consentMissing={consentMissing} /> : null}
      {n?.active ? (
        <>
          <Row style={{ justifyContent: 'space-between' }}>
            {daysAgo < MAX_PAST_DAYS ? (
              <IconButton icon="chevronLeft" accessibilityLabel="Önceki gün" onPress={() => setDaysAgo(daysAgo + 1)} />
            ) : (
              <View style={{ width: 36, height: 36 }} />
            )}
            <Txt bold>{dayTitle(day)}</Txt>
            {daysAgo > 0 ? (
              <IconButton icon="chevron" accessibilityLabel="Sonraki gün" onPress={() => setDaysAgo(daysAgo - 1)} />
            ) : (
              <View style={{ width: 36, height: 36 }} />
            )}
          </Row>
          {log.isLoading ? <ListSkeleton /> : null}
          <ErrorText error={log.error} />
          {log.data ? (
            <>
              <Summary n={n} totals={log.data.totals} />
              <WeightChange n={n} />
              {log.data.entries.length === 0 ? <CopyPrevious day={day} /> : null}
              {MEALS.map((m) => (
                <MealCard
                  key={m.key}
                  meal={m.key}
                  label={m.label}
                  date={date}
                  entries={log.data.entries.filter((e) => e.meal === m.key)}
                />
              ))}
            </>
          ) : null}
          <Txt muted size={12}>
            {FOOD_SOURCES}
          </Txt>
        </>
      ) : null}
    </TabScreen>
  );
}

function dayTitle(day: Date): string {
  const ago = daysBetween(day, new Date());
  return ago === 0 ? 'Bugün' : ago === 1 ? 'Dün' : formatDayLong(day);
}

function Intro({ consentMissing }: { consentMissing: boolean }) {
  return (
    <Card>
      <Txt bold size={17}>
        Günlük kalorini takip et
      </Txt>
      <Txt muted>
        Birkaç soruyla günlük kalori ve protein ihtiyacını tahmin edelim. Sonra yediklerini listeden seç, toplamı biz hesaplayalım.
      </Txt>
      {consentMissing ? (
        <>
          <Txt muted size={13}>
            {"Beslenme kayıtların sağlık verisi sayılır, bu yüzden önce açık rızan gerekli. Profil'den onay verebilirsin."}
          </Txt>
          <Button title="Profil'e git" onPress={() => router.dismissTo('/profile')} />
        </>
      ) : (
        <Button title="Başla" onPress={() => router.push('/nutrition/setup')} />
      )}
    </Card>
  );
}

function Summary({ n, totals }: { n: Nutrition; totals: NutritionTotals }) {
  const c = useColors();
  const target = n.target;
  const left = target ? target.kcal - totals.kcal : 0;
  return (
    <Card>
      <Row style={{ alignItems: 'baseline', gap: 6 }}>
        <Txt bold size={30}>
          {formatAmount(totals.kcal)}
        </Txt>
        <Txt muted>{target ? `/ ${formatAmount(target.kcal)} kcal` : 'kcal'}</Txt>
      </Row>
      {target ? (
        <>
          <Bar value={totals.kcal / target.kcal} color={c.primary} />
          {/* Hedef aşılınca da kırmızı ya da uyarı yok (tasarım kararı). */}
          <Txt muted size={14}>
            {left >= 0 ? `${formatAmount(left)} kcal kaldı` : `Hedefin ${formatAmount(-left)} kcal üstünde`}
          </Txt>
        </>
      ) : null}
      <View style={{ gap: 6 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt size={14}>Protein</Txt>
          <Txt bold size={14}>
            {target ? `${formatAmount(totals.proteinG)} / ${formatAmount(target.proteinG)} g` : `${formatAmount(totals.proteinG)} g`}
          </Txt>
        </Row>
        {target ? <Bar value={totals.proteinG / target.proteinG} color={c.accent.green} /> : null}
        <Txt muted size={13}>
          Karbonhidrat {formatAmount(totals.carbG)}
          {target ? ` / ${formatAmount(target.carbG)}` : ''} g · Yağ {formatAmount(totals.fatG)}
          {target ? ` / ${formatAmount(target.fatG)}` : ''} g
        </Txt>
      </View>
      {target?.approval === 'pending' ? (
        <Txt size={13} color={c.warning}>
          Hedefini hocan henüz onaylamadı
        </Txt>
      ) : null}
      {target?.approval === 'approved' || target?.setBy === 'trainer' ? (
        <Txt size={13} color={c.success}>
          {target.setBy === 'trainer' ? 'Hedefini hocan belirledi' : 'Hedefini hocan onayladı'}
        </Txt>
      ) : null}
      {n.targetBlocked ? (
        <Txt muted size={13}>
          {n.targetBlocked === 'minor'
            ? '18 yaşından küçüklere kalori hedefi vermiyoruz. Beslenmen için bir doktora ya da diyetisyene danış.'
            : 'Verdiğin sağlık yanıtına göre kalori hedefi vermiyoruz. Bir doktora ya da diyetisyene danış.'}
        </Txt>
      ) : null}
    </Card>
  );
}

function Bar({ value, color }: { value: number; color: string }) {
  const c = useColors();
  return (
    <View style={{ height: 8, borderRadius: 4, backgroundColor: c.chip, overflow: 'hidden' }}>
      <View style={{ width: `${Math.min(1, Math.max(0, value)) * 100}%`, height: 8, borderRadius: 4, backgroundColor: color }} />
    </View>
  );
}

/** Hedefi öğrenci koyduysa kilosu değişince ona sorulur; hoca koyduysa hocaya sorulur. */
function WeightChange({ n }: { n: Nutrition }) {
  const keep = useKeepNutritionTarget();
  const change = n.target?.weightChangeKg;
  if (!change || n.target?.setBy !== 'student') return null;
  return (
    <Card>
      <Txt bold>Hedefin güncellensin mi?</Txt>
      <Txt muted size={14}>
        Hedefini koyduğundan beri kilon {formatAmount(Math.abs(change))} kg {change < 0 ? 'azaldı' : 'arttı'}.
      </Txt>
      <ErrorText error={keep.error} />
      <Row>
        <View style={{ flex: 1 }}>
          <Button small title="Yeniden hesapla" onPress={() => router.push('/nutrition/setup')} />
        </View>
        <View style={{ flex: 1 }}>
          <Button small title="Aynı kalsın" loading={keep.isPending} onPress={() => keep.mutate()} />
        </View>
      </Row>
    </Card>
  );
}

function CopyPrevious({ day }: { day: Date }) {
  const copy = useCopyNutritionDay();
  const previous = addDays(day, -1);
  return (
    <Button
      small
      icon="repeat"
      title={daysBetween(day, new Date()) === 0 ? 'Dünü kopyala' : 'Önceki günü kopyala'}
      loading={copy.isPending}
      onPress={() =>
        copy.mutate(
          { date: toLocalDateString(day), from: toLocalDateString(previous) },
          { onError: (e) => Alert.alert('Kopyalanamadı', errorMessage(e)) },
        )
      }
    />
  );
}

function MealCard({ meal, label, date, entries }: { meal: Meal; label: string; date: string; entries: FoodLogEntry[] }) {
  const c = useColors();
  const remove = useDeleteFoodLog();
  const total = Math.round(entries.reduce((sum, e) => sum + e.kcal, 0));

  function confirmDelete(e: FoodLogEntry) {
    Alert.alert('Kaydı sil', `${e.name}, ${amountText(e)} silinsin mi?`, [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: () => remove.mutate(e.id, { onError: (err) => Alert.alert('Silinemedi', errorMessage(err)) }),
      },
    ]);
  }

  return (
    <Card>
      <Row style={{ justifyContent: 'space-between' }}>
        <View style={{ flex: 1 }}>
          <Txt bold>{label}</Txt>
          {entries.length > 0 ? (
            <Txt muted size={13}>
              {formatAmount(total)} kcal
            </Txt>
          ) : null}
        </View>
        <IconButton
          icon="plus"
          accessibilityLabel={`${label} için yemek ekle`}
          onPress={() => router.push({ pathname: '/nutrition/add', params: { date, meal } })}
        />
      </Row>
      {entries.map((e) => (
        <Row key={e.id} style={{ gap: 14, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border }}>
          <Pressable
            accessibilityRole="button"
            accessibilityHint="Miktarı ya da öğünü değiştir"
            onPress={() => router.push({ pathname: '/nutrition/entry', params: { id: e.id, date } })}
            style={({ pressed }) => ({ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, opacity: pressed ? 0.6 : 1 })}>
            <View style={{ flex: 1 }}>
              <Txt>{e.name}</Txt>
              <Txt muted size={13}>
                {amountText(e)}
              </Txt>
            </View>
            <Txt muted size={14}>
              {formatAmount(e.kcal, 0)} kcal
            </Txt>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${e.name} kaydını sil`}
            hitSlop={10}
            disabled={remove.isPending}
            onPress={() => confirmDelete(e)}
            style={({ pressed }) => ({ opacity: pressed || remove.isPending ? 0.5 : 1 })}>
            <Icon name="trash" size={18} color={c.muted} />
          </Pressable>
        </Row>
      ))}
    </Card>
  );
}
