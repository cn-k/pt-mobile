import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Switch, View } from 'react-native';

import { Button, Card, Chip, ErrorText, Loading, Row, Screen, Txt, useColors } from '@/components/ui';
import { type AvailabilitySlot, useMyAvailability, useUpdateAvailability } from '@/lib/api';
import { fromMinutes, toMinutes, WEEKDAYS } from '@/lib/availability';

type Day = { start: number; end: number } | null;
type Editing = { weekday: number; field: 'start' | 'end' } | null;

const FIRST = 5 * 60;
const LAST = 23 * 60 + 30;
const DEFAULT_DAY = { start: 9 * 60, end: 18 * 60 };

/** Hocanın haftalık çalışma saatleri: her gün için bir aralık. Öğrenci sadece bu saatlerde ders isteyebilir. */
export default function AvailabilityScreen() {
  const query = useMyAvailability();
  const update = useUpdateAvailability();
  // Taslak: kullanıcı bir şey değiştirene kadar null; o zaman sunucudaki değerler gösterilir.
  const [draft, setDraft] = useState<Day[] | null>(null);
  const [editing, setEditing] = useState<Editing>(null);

  const saved = useMemo(() => toDays(query.data?.slots ?? []), [query.data]);
  if (query.isLoading) return <Loading />;
  if (!query.data) return <ErrorText error={query.error} />;
  const days = draft ?? saved;
  const changed = JSON.stringify(days) !== JSON.stringify(saved);

  function setDay(weekday: number, value: Day) {
    setDraft(days.map((d, i) => (i === weekday - 1 ? value : d)));
  }

  function save() {
    const slots: AvailabilitySlot[] = [];
    days.forEach((d, i) => {
      if (d) slots.push({ weekday: i + 1, start: fromMinutes(d.start), end: fromMinutes(d.end) });
    });
    update.mutate(slots, { onSuccess: () => setDraft(null) });
  }

  return (
    <Screen withTopInset={false}>
      <Txt muted size={13}>
        Öğrencileriniz sadece bu saatlerin içinde ders isteyebilir. Hiç gün açmazsanız her saat açık olur. Siz kendiniz her saate ders
        koyabilirsiniz.
      </Txt>
      {days.map((d, i) => (
        <DayCard
          key={WEEKDAYS[i]}
          name={WEEKDAYS[i]}
          day={d}
          editing={editing?.weekday === i + 1 ? editing.field : null}
          onToggle={(on) => {
            setDay(i + 1, on ? DEFAULT_DAY : null);
            setEditing(null);
          }}
          onEdit={(field) => setEditing(editing?.weekday === i + 1 && editing.field === field ? null : { weekday: i + 1, field })}
          onPick={(field, minutes) => {
            if (!d) return;
            const next = field === 'start' ? { start: minutes, end: Math.max(d.end, minutes + 30) } : { ...d, end: minutes };
            setDay(i + 1, { ...next, end: Math.min(next.end, LAST) });
            setEditing(null);
          }}
        />
      ))}
      <ErrorText error={update.error} />
      <Button
        icon="check"
        title={update.isSuccess && !changed ? 'Kaydedildi' : 'Kaydet'}
        disabled={!changed}
        loading={update.isPending}
        onPress={save}
      />
    </Screen>
  );
}

function DayCard({
  name,
  day,
  editing,
  onToggle,
  onEdit,
  onPick,
}: {
  name: string;
  day: Day;
  editing: 'start' | 'end' | null;
  onToggle: (on: boolean) => void;
  onEdit: (field: 'start' | 'end') => void;
  onPick: (field: 'start' | 'end', minutes: number) => void;
}) {
  const options = useMemo(() => {
    if (!day || !editing) return [];
    const from = editing === 'start' ? FIRST : day.start + 30;
    const to = editing === 'start' ? LAST - 30 : LAST;
    const result: number[] = [];
    for (let m = from; m <= to; m += 30) result.push(m);
    return result;
  }, [day, editing]);

  return (
    <Card>
      <Row>
        <Txt bold style={{ flex: 1 }}>
          {name}
        </Txt>
        {!day ? (
          <Txt muted size={13}>
            Çalışmıyor
          </Txt>
        ) : null}
        <Switch value={!!day} onValueChange={onToggle} />
      </Row>
      {day ? (
        <>
          <Row>
            <TimePill label="Başlangıç" value={fromMinutes(day.start)} active={editing === 'start'} onPress={() => onEdit('start')} />
            <Txt muted>–</Txt>
            <TimePill label="Bitiş" value={fromMinutes(day.end)} active={editing === 'end'} onPress={() => onEdit('end')} />
          </Row>
          {editing ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {options.map((m) => (
                <Chip
                  key={m}
                  label={fromMinutes(m)}
                  selected={m === (editing === 'start' ? day.start : day.end)}
                  onPress={() => onPick(editing, m)}
                />
              ))}
            </ScrollView>
          ) : null}
        </>
      ) : null}
    </Card>
  );
}

function TimePill({ label, value, active, onPress }: { label: string; value: string; active: boolean; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label} ${value}`}
      style={({ pressed }) => ({
        flex: 1,
        paddingVertical: 8,
        borderRadius: 10,
        alignItems: 'center',
        backgroundColor: c.primaryTint,
        borderWidth: 1,
        borderColor: active ? c.primary : 'transparent',
        opacity: pressed ? 0.6 : 1,
      })}>
      <Txt muted size={11}>
        {label}
      </Txt>
      <View>
        <Txt bold size={18} color={c.primary}>
          {value}
        </Txt>
      </View>
    </Pressable>
  );
}

/** Sunucudaki aralıkları gün başına bir aralığa çevirir (aynı gündeki birden fazla aralık birleştirilir). */
function toDays(slots: AvailabilitySlot[]): Day[] {
  return WEEKDAYS.map((_, i) => {
    const day = slots.filter((s) => s.weekday === i + 1);
    if (day.length === 0) return null;
    return { start: Math.min(...day.map((s) => toMinutes(s.start))), end: Math.max(...day.map((s) => toMinutes(s.end))) };
  });
}
