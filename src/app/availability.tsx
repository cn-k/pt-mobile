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
import { addDays, formatDayShort, formatWeekShort, startOfDay, startOfWeek, toLocalDateString } from '@/lib/dates';

const STEP = 30;
const DAY_END = 24 * 60;
const range = (from: number, to: number) => Array.from({ length: Math.max(0, Math.floor((to - from) / STEP) + 1) }, (_, i) => from + i * STEP);
/** Günün tamamı dört bölümde: yarım saatlik kutular (başlangıç dakikası), son kutu 24:00'te biter. */
const PERIODS = [
  { name: 'Gece', from: 0, to: 6 * 60 },
  { name: 'Sabah', from: 6 * 60, to: 12 * 60 },
  { name: 'Öğleden sonra', from: 12 * 60, to: 18 * 60 },
  { name: 'Akşam', from: 18 * 60, to: DAY_END },
].map((p) => ({ ...p, cells: range(p.from, p.to - STEP) }));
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

  // Aralık seçimi: "Aralık seç" ile açılır; ilk dokunulan kutu başlangıç, ikincisi bitiş (o kutu dahil) olur.
  const [pick, setPick] = useState<{ from: number | null; to: number | null } | null>(null);
  const picked = pick && pick.from !== null && pick.to !== null ? range(Math.min(pick.from, pick.to), Math.max(pick.from, pick.to)) : [];
  function tapCell(m: number, open: boolean) {
    if (pick) {
      if (pick.from === null) setPick({ from: m, to: null });
      else setPick({ from: pick.from, to: m });
      return;
    }
    setOpen(open ? days[day].filter((x) => x !== m) : [...days[day], m].sort((a, b) => a - b));
  }
  function applyPicked(open: boolean) {
    const rest = open ? days[day] : days[day].filter((m) => !picked.includes(m));
    setOpen(open ? [...new Set([...days[day], ...picked])].sort((a, b) => a - b) : rest);
    setPick(null);
  }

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
          const label = i === 0 ? 'Bu hafta' : `${formatWeekShort(w)} haftası`;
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
            {pick ? (
              <Card>
                <Txt bold size={13}>
                  {pick.from === null
                    ? 'Başlangıç saatine dokun'
                    : pick.to === null
                      ? `Başlangıç ${fromMinutes(pick.from)}. Şimdi bitiş saatine dokun (o kutu dahil).`
                      : `${fromMinutes(Math.min(pick.from, pick.to))}–${fromMinutes(Math.max(pick.from, pick.to) + STEP)} seçildi`}
                </Txt>
                {pick.to !== null ? (
                  <Row>
                    <View style={{ flex: 1 }}>
                      <Button small variant="secondary" title="Seçileni aç" onPress={() => applyPicked(true)} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Button small variant="secondary" title="Seçileni kapat" onPress={() => applyPicked(false)} />
                    </View>
                  </Row>
                ) : null}
                <Button small variant="secondary" title="Vazgeç" onPress={() => setPick(null)} />
              </Card>
            ) : null}
            {PERIODS.map((period) => {
              const openCount = period.cells.filter((m) => days[day].includes(m)).length;
              const allOpen = openCount === period.cells.length;
              return (
                <View key={period.name} style={{ gap: 8 }}>
                  <Row>
                    <Txt bold size={13} style={{ flex: 1 }}>
                      {period.name} <Txt muted size={13}>{`${fromMinutes(period.from)}–${fromMinutes(period.to)}`}</Txt>
                    </Txt>
                    {!pick ? (
                      <Txt
                        size={13}
                        color={c.primary}
                        onPress={() =>
                          setOpen(
                            allOpen
                              ? days[day].filter((m) => !period.cells.includes(m))
                              : [...new Set([...days[day], ...period.cells])].sort((a, b) => a - b),
                          )
                        }
                      >
                        {allOpen ? 'Hepsini kapat' : 'Hepsini aç'}
                      </Txt>
                    ) : null}
                  </Row>
                  <Wrap>
                    {period.cells.map((m) => {
                      const open = days[day].includes(m);
                      const start = pick?.from === m;
                      return (
                        <Chip
                          key={m}
                          label={start ? `${fromMinutes(m)} ▸` : fromMinutes(m)}
                          selected={pick ? picked.includes(m) || start : open}
                          onPress={() => tapCell(m, open)}
                        />
                      );
                    })}
                  </Wrap>
                </View>
              );
            })}
            {!pick ? <Button small variant="secondary" title="Aralık seç" onPress={() => setPick({ from: null, to: null })} /> : null}
            <Button small variant="secondary" title="Bu gün çalışmıyorum" onPress={() => setOpen([])} />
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

/** Sunucudaki aralıkları yarım saatlik kutulara çevirir; sınır yoksa varsayılan olarak 06:00-23:00 açık gösterilir. */
function toWeek(data: Availability | undefined): Week {
  const unrestricted = !data || !(data.restricted ?? data.slots.length > 0);
  return WEEKDAYS.map((_, i) => {
    const ranges = unrestricted
      ? [[6 * 60, 23 * 60]]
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
