import { useMemo, useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';

import { Button, Card, Chip, ErrorText, Loading, Row, Screen, Txt, useColors, Wrap } from '@/components/ui';
import {
  type Availability,
  type AvailabilitySlot,
  type Session,
  useMyAvailability,
  useResetAvailabilityWeek,
  useSessions,
  useUpdateAvailability,
} from '@/lib/api';
import { fitsAvailability, fromMinutes, toMinutes, WEEKDAYS } from '@/lib/availability';
import { addDays, formatDayShort, startOfDay, startOfWeek, toLocalDateString } from '@/lib/dates';

const STEP = 30;
/** Ekranda gösterilen yarım saatlik kutuların ilki ve sonuncusu (başlangıç dakikası). */
const FIRST = 6 * 60;
const LAST = 22 * 60 + 30;
const WEEK_COUNT = 9;
/** "Her zaman" kaydederken kapalı saate denk gelen dersler bu süre için aranır. */
const CHECK_DAYS = 56;

/** Bir haftanın açık kutuları: gün sırasına göre yarım saatlik başlangıç dakikaları. */
type Week = number[][];

/** Hocanın müsait saatleri: kalıcı haftalık düzen ve tek haftaya özel değişiklik. */
export default function AvailabilityScreen() {
  const c = useColors();
  const [monday] = useState(() => startOfWeek(new Date()));
  const weeks = useMemo(() => Array.from({ length: WEEK_COUNT }, (_, i) => addDays(monday, i * 7)), [monday]);
  const [weekIndex, setWeekIndex] = useState(0);
  const [day, setDay] = useState(() => (new Date().getDay() + 6) % 7);
  const weekStart = toLocalDateString(weeks[weekIndex]);
  const query = useMyAvailability(weekStart);
  const update = useUpdateAvailability();
  const reset = useResetAvailabilityWeek();
  const [checkRange] = useState(() => {
    const from = new Date();
    return { from, to: addDays(startOfDay(from), CHECK_DAYS) };
  });
  const sessions = useSessions(checkRange.from, checkRange.to);
  // Taslak: kullanıcı bir şey değiştirene kadar null; o zaman sunucudaki değerler gösterilir.
  const [draft, setDraft] = useState<Week | null>(null);

  const saved = useMemo(() => toWeek(query.data), [query.data]);
  const days = draft ?? saved;
  const changed = draft !== null && JSON.stringify(draft) !== JSON.stringify(saved);
  const special = query.data?.override === true;
  const specialWeeks = new Set(query.data?.weeks?.map((w) => w.weekStart));

  const cells = useMemo(() => {
    const all = new Set(days[day]);
    for (let m = FIRST; m <= LAST; m += STEP) all.add(m);
    return [...all].sort((a, b) => a - b);
  }, [days, day]);

  function selectWeek(index: number) {
    const go = () => {
      setDraft(null);
      setWeekIndex(index);
      update.reset();
    };
    if (!changed) return go();
    Alert.alert('Kaydedilmedi', 'Bu haftadaki değişiklikler silinsin mi?', [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Sil', style: 'destructive', onPress: go },
    ]);
  }

  function setOpen(minutes: number[]) {
    update.reset();
    setDraft(days.map((d, i) => (i === day ? minutes : d)));
  }

  /** Yeni düzende kapalı saate denk gelen, gelecekteki onaylı ya da bekleyen derslerim. */
  function outside(slots: AvailabilitySlot[], onlyThisWeek: boolean): Session[] {
    const hours: Availability = { slots, restricted: true };
    return (sessions.data ?? []).filter((s) => {
      if (s.myRole !== 'trainer' || (s.status !== 'scheduled' && s.status !== 'requested')) return false;
      const start = new Date(s.startsAt);
      if (start < new Date()) return false;
      const week = toLocalDateString(startOfWeek(start));
      // Başka özel haftalar kalıcı düzenden etkilenmez.
      if (onlyThisWeek ? week !== weekStart : specialWeeks.has(week) && week !== weekStart) return false;
      const duration = Math.round((new Date(s.endsAt).getTime() - start.getTime()) / 60000);
      return !fitsAvailability(hours, start, start.getHours() * 60 + start.getMinutes(), duration);
    });
  }

  function save(onlyThisWeek: boolean) {
    const slots = toSlots(days);
    const affected = outside(slots, onlyThisWeek).length;
    update.mutate(
      { slots, restricted: true, week: onlyThisWeek ? weekStart : undefined },
      {
        onSuccess: () => {
          const done = () => {
            setDraft(null);
            if (affected > 0) {
              Alert.alert('Kaydedildi', `${affected} dersin kapalı saatlere denk geliyor. Dersler iptal edilmedi.`);
            }
          };
          // "Her zaman" seçildiyse ekrandaki özel hafta da kalıcı düzene döner.
          if (!onlyThisWeek && special) reset.mutate(weekStart, { onSuccess: done });
          else done();
        },
      },
    );
  }

  function askScope() {
    Alert.alert('Ne zaman geçerli olsun?', 'Sadece bu hafta seçilirse sonraki haftalarda kalıcı düzen geçerli olur.', [
      { text: 'Sadece bu hafta', onPress: () => save(true) },
      { text: 'Her zaman', onPress: () => save(false) },
      { text: 'Vazgeç', style: 'cancel' },
    ]);
  }

  return (
    <Screen withTopInset={false}>
      <Txt muted size={13}>
        Öğrencileriniz sadece açık (mavi) saatlerde ders isteyebilir. Siz kendiniz her saate ders koyabilirsiniz.
      </Txt>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {weeks.map((w, i) => {
          const mark = specialWeeks.has(toLocalDateString(w)) ? ' •' : '';
          const label = i === 0 ? 'Bu hafta' : `${w.getDate()}.${w.getMonth() + 1} haftası`;
          return <Chip key={label} label={label + mark} selected={i === weekIndex} onPress={() => selectWeek(i)} />;
        })}
      </ScrollView>

      {query.isLoading ? <Loading /> : null}
      <ErrorText error={query.error} />
      {query.data ? (
        <>
          {special ? (
            <Card>
              <Txt bold>Bu hafta özel</Txt>
              <Txt muted size={13}>
                Kalıcı düzen yerine bu haftaya özel saatler geçerli.
              </Txt>
              <Button
                small
                variant="secondary"
                title="Kalıcı düzene dön"
                loading={reset.isPending}
                onPress={() => reset.mutate(weekStart, { onSuccess: () => setDraft(null) })}
              />
            </Card>
          ) : null}

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {WEEKDAYS.map((name, i) => (
              <Chip
                key={name}
                label={formatDayShort(addDays(weeks[weekIndex], i))}
                selected={i === day}
                onPress={() => setDay(i)}
              />
            ))}
          </ScrollView>

          <Card>
            <Row>
              <Txt bold style={{ flex: 1 }}>
                {WEEKDAYS[day]}
              </Txt>
              <Txt muted size={13} color={days[day].length === 0 ? c.warning : undefined}>
                {days[day].length === 0 ? 'Kapalı' : `${(days[day].length / 2).toLocaleString('tr-TR')} saat açık`}
              </Txt>
            </Row>
            <Wrap>
              {cells.map((m) => {
                const open = days[day].includes(m);
                return (
                  <Chip
                    key={m}
                    label={fromMinutes(m)}
                    selected={open}
                    onPress={() => setOpen(open ? days[day].filter((x) => x !== m) : [...days[day], m].sort((a, b) => a - b))}
                  />
                );
              })}
            </Wrap>
            <Row>
              <View style={{ flex: 1 }}>
                <Button small variant="secondary" title="Tümünü aç" onPress={() => setOpen(cells)} />
              </View>
              <View style={{ flex: 1 }}>
                <Button small variant="secondary" title="Tümünü kapat" onPress={() => setOpen([])} />
              </View>
            </Row>
            <Button
              small
              variant="secondary"
              title="Bu günü diğer günlere kopyala"
              onPress={() =>
                Alert.alert('Diğer günlere kopyala', `${WEEKDAYS[day]} saatleri haftanın tüm günlerine uygulansın mı?`, [
                  { text: 'Vazgeç', style: 'cancel' },
                  {
                    text: 'Kopyala',
                    onPress: () => {
                      update.reset();
                      setDraft(days.map(() => days[day]));
                    },
                  },
                ])
              }
            />
          </Card>

          <ErrorText error={update.error ?? reset.error} />
          <Button
            icon="check"
            title={update.isSuccess && !changed ? 'Kaydedildi' : 'Kaydet'}
            disabled={!changed}
            loading={update.isPending}
            onPress={askScope}
          />
        </>
      ) : null}
    </Screen>
  );
}

/** Sunucudaki aralıkları yarım saatlik kutulara çevirir; sınır yoksa gösterilen tüm saatler açıktır. */
function toWeek(data: Availability | undefined): Week {
  const unrestricted = !data || !(data.restricted ?? data.slots.length > 0);
  return WEEKDAYS.map((_, i) => {
    const ranges = unrestricted
      ? [[FIRST, LAST + STEP]]
      : data.slots.filter((s) => s.weekday === i + 1).map((s) => [toMinutes(s.start), toMinutes(s.end)]);
    const minutes: number[] = [];
    for (const [start, end] of ranges) {
      for (let m = start; m < end; m += STEP) minutes.push(m);
    }
    return minutes.sort((a, b) => a - b);
  });
}

/** Yan yana açık kutuları tek aralıkta birleştirir. */
function toSlots(week: Week): AvailabilitySlot[] {
  return week.flatMap((minutes, i) => {
    const ranges: [number, number][] = [];
    for (const m of minutes) {
      const last = ranges[ranges.length - 1];
      if (last && last[1] === m) last[1] = m + STEP;
      else ranges.push([m, m + STEP]);
    }
    return ranges.map(([start, end]) => ({ weekday: i + 1, start: fromMinutes(start), end: fromMinutes(end) }));
  });
}
