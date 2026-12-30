import { useClasses, useSessions } from '@/lib/api';
import { addDays, formatTime, startOfDay } from '@/lib/dates';

import { counterpartName } from './session-row';
import { Card, Chip, Txt, useColors, Wrap } from './ui';

/** Takvim yarım saatlik adımlarla ilerler; süreler de 30'un katıdır. */
const OPTIONS = [30, 60, 90, 120];
const LABELS: Record<number, string> = { 30: '30 dk', 60: '1 saat', 90: '1,5 saat', 120: '2 saat' };

/** Süreye en yakın üst seçenek: 25 dk → 30, 3 saat → 2 saat. */
export const roundUpDuration = (minutes: number) => OPTIONS.find((o) => o >= minutes) ?? OPTIONS[OPTIONS.length - 1];

/** Dersin, grup dersinin ya da kişisel antrenmanın süresi. */
export function DurationCard({ value, onChange }: { value: number; onChange: (minutes: number) => void }) {
  return (
    <Card>
      <Txt bold>Süre</Txt>
      <Wrap>
        {OPTIONS.map((o) => (
          <Chip key={o} label={LABELS[o]} selected={value === o} onPress={() => onChange(o)} />
        ))}
      </Wrap>
    </Card>
  );
}

/** Seçilen aralıkta dersi ya da katıldığı grup dersi varsa uyarır; eklemeyi engellemez. */
export function OverlapNote({ start, minutes }: { start: Date; minutes: number }) {
  const c = useColors();
  const from = startOfDay(start);
  // Gece yarısını geçen antrenman için ertesi gün de alınır.
  const to = addDays(from, 2);
  const sessions = useSessions(from, to).data ?? [];
  const classes = useClasses(from, to).data ?? [];
  const end = start.getTime() + minutes * 60000;
  const overlaps = (x: { startsAt: string; endsAt: string }) =>
    new Date(x.startsAt).getTime() < end && new Date(x.endsAt).getTime() > start.getTime();
  const session = sessions.find((s) => (s.status === 'scheduled' || s.status === 'requested') && overlaps(s));
  const gymClass = classes.find((g) => (g.isTrainer || g.myStatus !== null) && g.status !== 'cancelled' && overlaps(g));
  const other = session ?? gymClass;
  if (!other) return null;
  const what = session ? `${counterpartName(session)} ile ${session.status === 'requested' ? 'ders isteğin' : 'dersin'}` : `${gymClass!.title} grup dersin`;
  return (
    <Txt size={13} color={c.warning}>
      Bu saatte {what} var ({formatTime(other.startsAt)}-{formatTime(other.endsAt)}). Yine de ekleyebilirsin.
    </Txt>
  );
}
