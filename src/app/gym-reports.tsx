import { type Href, router, useLocalSearchParams } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { BarChart } from '@/components/bar-chart';
import { BranchChips } from '@/components/branch-chips';
import { occupancy } from '@/components/gym-stats';
import { Icon, type IconName } from '@/components/icon';
import {
  type Accent,
  Button,
  Card,
  ErrorText,
  Loading,
  Row,
  Screen,
  SectionTitle,
  Segmented,
  Txt,
  useColors,
} from '@/components/ui';
import { type GymReport, type ReportPerson, useGymReport, useClosedGyms, useGymReportMonths, useGyms } from '@/lib/api';
import { formatPrice } from '@/lib/credits';
import { addMonths, currentMonth, formatMonth } from '@/lib/dates';

/** Kişi ve hoca listeleri ilk açılışta bu kadar satır gösterir. */
const FIRST_ROWS = 5;
/** Grafikte en az bu kadar ay durur; az veride sütunlar ekranı kaplamasın. */
const MIN_BARS = 6;

type ReportMonth = { month: string; collected: number; lessons: number };

const percent = (part: number, whole: number) => (whole > 0 ? `%${Math.round((part / whole) * 100)}` : '-');

/** Yöneticinin aylık raporları: üstte ay kartları ve aylık grafik, altında seçilen ayın bütün sayıları. Şube seçilmezse bütün şubeler. */
export default function GymReportsScreen() {
  const params = useLocalSearchParams<{ gymId?: string }>();
  const managed = (useGyms().data ?? []).filter((g) => g.roles.includes('manager'));
  const closed = useClosedGyms().data ?? [];
  const [gymId, setGymId] = useState<string | null>(params.gymId ?? null);
  const [month, setMonth] = useState(currentMonth);
  const months = useGymReportMonths(gymId);
  const report = useGymReport(gymId, month);

  return (
    <Screen
      title="Raporlar"
      withTopInset={false}
      refreshing={months.isRefetching || report.isRefetching}
      onRefresh={() => {
        months.refetch();
        report.refetch();
      }}>
      <BranchChips
        gyms={[...managed, ...closed.map((g) => ({ id: g.id, name: `${g.name} (kapalı)` }))]}
        value={gymId}
        allLabel="Tüm şubeler"
        onChange={(id) => {
          setGymId(id);
          // Yeni şubenin o ay kaydı olmayabilir.
          setMonth(currentMonth());
        }}
      />
      <ErrorText error={months.error ?? report.error} />
      {months.data ? <MonthCards months={months.data} value={month} onChange={setMonth} /> : null}
      {months.data && months.data.length > 1 ? <MonthChart months={months.data} value={month} onChange={setMonth} /> : null}
      {report.data ? <Details key={`${gymId}-${month}`} r={report.data} /> : report.isLoading ? <Loading /> : null}
    </Screen>
  );
}

/** Yana kayan küçük ay kartları, en yeni ay solda. */
function MonthCards({
  months,
  value,
  onChange,
}: {
  months: ReportMonth[];
  value: string;
  onChange: (month: string) => void;
}) {
  const c = useColors();
  // Paketleri hocalar giriyorsa salonun tahsilatı yoktur; kartlarda hep 0 yazmasın.
  const money = months.some((m) => m.collected > 0);
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} style={{ flexGrow: 0 }}>
      {months.map((m) => {
        const selected = m.month === value;
        const [name, year] = formatMonth(m.month).split(' ');
        return (
          <Pressable
            key={m.month}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => onChange(m.month)}
            style={({ pressed }) => ({
              minWidth: 104,
              gap: 2,
              padding: 12,
              borderRadius: 14,
              borderWidth: 1.5,
              borderColor: selected ? c.primary : c.border,
              backgroundColor: selected ? c.primaryTint : c.card,
              opacity: pressed ? 0.6 : 1,
            })}>
            <Txt bold color={selected ? c.primary : undefined}>
              {name}
            </Txt>
            <Txt muted size={12}>
              {year}
            </Txt>
            {money ? (
              <Txt bold size={14} style={{ marginTop: 4 }}>
                {formatPrice(m.collected)}
              </Txt>
            ) : null}
            <Txt muted={money} size={13} style={money ? undefined : { marginTop: 4 }}>
              {m.lessons} ders
            </Txt>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/** Aylara göre tahsilat ya da ders sütunları, eskiden yeniye. Sütuna dokununca o ay seçilir. */
function MonthChart({ months, value, onChange }: { months: ReportMonth[]; value: string; onChange: (month: string) => void }) {
  const c = useColors();
  const [picked, setPicked] = useState<'money' | 'lessons'>('money');
  // Paketleri hocalar giriyorsa salonun tahsilatı yoktur; yalnızca dersler çizilir.
  const hasMoney = months.some((m) => m.collected > 0);
  const kind = hasMoney ? picked : 'lessons';
  const recorded = new Set(months.map((m) => m.month));
  const bars: ReportMonth[] = [...months];
  while (bars.length < MIN_BARS) bars.push({ month: addMonths(bars[bars.length - 1].month, -1), collected: 0, lessons: 0 });
  bars.reverse();
  return (
    <Card>
      {hasMoney ? (
        <Segmented
          options={[
            { key: 'money', label: 'Tahsilat' },
            { key: 'lessons', label: 'Dersler' },
          ]}
          value={kind}
          onChange={setPicked}
        />
      ) : (
        <Txt bold>Aylara göre dersler</Txt>
      )}
      <BarChart
        height={110}
        series={[
          kind === 'money'
            ? { key: kind, color: c.accent.green, values: bars.map((m) => m.collected) }
            : { key: kind, color: c.accent.blue, values: bars.map((m) => m.lessons) },
        ]}
        labels={bars.map((m) => `${formatMonth(m.month)}: ${kind === 'money' ? formatPrice(m.collected) : `${m.lessons} ders`}`)}
        selected={bars.findIndex((m) => m.month === value)}
        onSelect={(i) => {
          if (recorded.has(bars[i].month)) onChange(bars[i].month);
        }}
      />
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {bars.map((m) => (
          <Txt key={m.month} muted={m.month !== value} bold={m.month === value} size={11} numberOfLines={1} style={{ flex: 1, textAlign: 'center' }}>
            {formatMonth(m.month).slice(0, 3)}
          </Txt>
        ))}
      </View>
    </Card>
  );
}

function Details({ r }: { r: GymReport }) {
  const c = useColors();
  const { money, credits, renewals, lessons, members, today } = r;
  const held = lessons.lessons + lessons.noShow;
  return (
    <>
      <Section title="Tahsilat" icon="money" accent="green">
        <Headline value={formatPrice(money.collected)} label={`${money.collectedPackages} paketin ödemesi alındı`} />
        <Line label="Satılan paket" value={`${money.soldPackages} · ${formatPrice(money.soldAmount)}`} />
        <Line
          label="Bunlardan ödenmeyen"
          value={formatPrice(money.unpaidAmount)}
          color={money.unpaid.length > 0 ? c.warning : undefined}
        />
        <People title="Ödemesi bekleyenler" people={money.unpaid} />
        {money.withoutPrice > 0 ? <Note>{money.withoutPrice} pakette ücret girilmemiş, tutarlara girmez.</Note> : null}
        {money.trainerPackages > 0 ? (
          <>
            <Line label="Hocaların girdiği paketler" value={`${money.trainerPackages} · ${formatPrice(money.trainerAmount)}`} />
            <Note>Hocaların girdiği paketler salonun satış ve tahsilatına eklenmez.</Note>
          </>
        ) : null}
      </Section>

      <Section title="Paket yenileme" icon="repeat" accent="purple">
        <Headline value={percent(renewals.renewed, renewals.ended - renewals.waiting.length)} label="Yenileme oranı" />
        <Ratio part={renewals.renewed} whole={renewals.ended - renewals.waiting.length} accent="purple" />
        <Line label="Biten paket" value={String(renewals.ended)} />
        <Line label="Yenilenen" value={String(renewals.renewed)} />
        <Line label="Bekleniyor" value={String(renewals.waiting.length)} />
        <People title="Yenilemesi beklenenler" people={renewals.waiting} />
        <Line label="Yenilenmeyen" value={String(renewals.lost.length)} color={renewals.lost.length > 0 ? c.warning : undefined} />
        <People title="Yenilemeyenler" people={renewals.lost} />
        <Note>Paketi bittikten sonra 14 gün içinde yeni paket alan yenilemiş sayılır. Süresi dolmayanlar orana girmez.</Note>
      </Section>

      <Section title="Ders hakları" icon="ticket" accent="orange">
        <Line label="Satılan hak" value={String(credits.sold)} />
        <Line label="Kullanılan hak" value={String(credits.used)} />
        <Line label="Yanan hak" value={String(credits.burned)} />
        {today ? (
          <>
            <Line label="Bugün kalan hak" value={String(today.remainingCredits)} />
            <Line label="Bugün süren paket" value={String(today.openPackages)} />
          </>
        ) : null}
        <Note>Yanan hak: gelinmeyen ya da geç iptal edilen dersler. Hocaların girdiği paketler dahil.</Note>
      </Section>

      <Section title="Dersler" icon="checklist" accent="blue">
        <Line label="Yapılan özel ders" value={String(lessons.lessons)} />
        <Line label="Yapılan grup dersi" value={String(lessons.classes)} />
        <Line label="Grup dersi doluluğu" value={occupancy(lessons)} />
        <Ratio part={lessons.classSeats} whole={lessons.classCapacity} accent="blue" />
        <Line label="Özel derse gelme oranı" value={percent(lessons.lessons, held)} />
        <Ratio part={lessons.lessons} whole={held} accent="blue" />
        <Line label="Gelinmeyen özel ders" value={String(lessons.noShow)} />
        <Line label="İptal edilen ders" value={String(lessons.cancelled)} />
      </Section>

      <Section title="Üyeler" icon="users" accent="teal">
        <Line label="Yeni üye" value={String(members.new)} />
        <Line label="En az bir derse gelen" value={String(members.attending)} />
        {today ? (
          <>
            <Line label="Bugünkü üye sayısı" value={String(today.members)} />
            <Line label="Hakkı bitiyor" value={String(today.lowCredits)} color={today.lowCredits > 0 ? c.warning : undefined} />
          </>
        ) : null}
      </Section>

      <SectionHeader title="Hocalar" icon="person" accent="pink" />
      <Trainers r={r} />
      <Txt muted size={14}>
        Yapılmış dersler sayılır; hocaların özel öğrencileri sayılara girmez.
      </Txt>
    </>
  );
}

/** Hocalar: önce en çok tahsilat, eşitse en çok ders. */
function Trainers({ r }: { r: GymReport }) {
  const c = useColors();
  const [all, setAll] = useState(false);
  const sorted = [...r.trainers].sort(
    (a, b) => b.collected - a.collected || b.counts.lessons + b.counts.classes - (a.counts.lessons + a.counts.classes),
  );
  const shown = all ? sorted : sorted.slice(0, FIRST_ROWS);
  return (
    <Card>
      {sorted.length === 0 ? <Txt muted>Henüz hoca yok</Txt> : null}
      <View>
        {shown.map((t, i) => (
          <Pressable
            key={t.trainer.id}
            disabled={!t.gymId}
            accessibilityRole={t.gymId ? 'button' : undefined}
            onPress={() =>
              router.push({ pathname: '/gym-trainer/[id]', params: { id: t.trainer.id, gymId: t.gymId!, month: r.month } })
            }
            style={({ pressed }) => ({
              paddingVertical: 8,
              opacity: pressed ? 0.6 : 1,
              borderTopWidth: i === 0 ? 0 : StyleSheet.hairlineWidth,
              borderTopColor: c.border,
            })}>
            <Row style={{ gap: 12 }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Txt bold>{t.trainer.displayName}</Txt>
                <Txt muted size={14}>
                  {t.counts.lessons} özel ders · {t.counts.classes} grup dersi
                  {t.ended > 0 ? ` · ${t.ended} paketten ${t.renewed} yenilendi` : ''}
                </Txt>
              </View>
              {t.collected > 0 ? <Txt bold>{formatPrice(t.collected)}</Txt> : null}
              {t.gymId ? <Icon name="chevron" size={14} color={c.muted} /> : null}
            </Row>
          </Pressable>
        ))}
      </View>
      {sorted.length > FIRST_ROWS ? (
        <Button title={all ? 'Daha az göster' : `Tümünü göster (${sorted.length})`} variant="secondary" onPress={() => setAll(!all)} />
      ) : null}
    </Card>
  );
}

/** Sayının arkasındaki kişiler; dokununca liste, kişiye dokununca sayfası açılır. */
function People({ title, people }: { title: string; people: ReportPerson[] }) {
  const c = useColors();
  const [open, setOpen] = useState(false);
  if (people.length === 0) return null;
  return (
    <>
      <Pressable hitSlop={8} accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)}>
        <Txt size={14} color={c.primary}>
          {open ? 'Gizle' : `${title} (${people.length})`}
        </Txt>
      </Pressable>
      {open
        ? people.map((p, i) => (
            <Pressable
              key={i}
              disabled={!p.student || !p.gymId}
              accessibilityRole={p.student && p.gymId ? 'button' : undefined}
              onPress={() => router.push({ pathname: '/gym-student/[id]', params: { id: p.student!.id, gymId: p.gymId! } } as Href)}
              style={({ pressed }) => ({ paddingVertical: 4, opacity: pressed ? 0.6 : 1 })}>
              <Row style={{ gap: 12 }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Txt bold>{p.student?.displayName ?? 'Eski üye'}</Txt>
                  <Txt muted size={14}>
                    {p.trainer}
                  </Txt>
                </View>
                {p.amount !== null ? <Txt>{formatPrice(p.amount)}</Txt> : null}
                {p.student && p.gymId ? <Icon name="chevron" size={14} color={c.muted} /> : null}
              </Row>
            </Pressable>
          ))
        : null}
    </>
  );
}

function Section({ children, ...header }: { title: string; icon: IconName; accent: Accent; children: ReactNode }) {
  return (
    <>
      <SectionHeader {...header} />
      <Card style={{ gap: 10 }}>{children}</Card>
    </>
  );
}

function SectionHeader({ title, icon, accent }: { title: string; icon: IconName; accent: Accent }) {
  const c = useColors();
  return (
    <Row style={{ alignItems: 'flex-end', gap: 4, marginLeft: 4 }}>
      <Icon name={icon} size={18} color={c.accent[accent]} />
      <SectionTitle>{title}</SectionTitle>
    </Row>
  );
}

/** Oranın altındaki ince çubuk; oran hesaplanamıyorsa (payda 0) çıkmaz. Sayı zaten yazıldığı için ekran okuyucuya kapalı. */
function Ratio({ part, whole, accent }: { part: number; whole: number; accent: Accent }) {
  const c = useColors();
  if (whole <= 0) return null;
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ height: 6, borderRadius: 3, backgroundColor: c.border }}>
      <View
        style={{ height: 6, borderRadius: 3, width: `${Math.min(100, (part / whole) * 100)}%`, backgroundColor: c.accent[accent] }}
      />
    </View>
  );
}

function Headline({ value, label }: { value: string; label: string }) {
  return (
    <View>
      <Txt bold size={28}>
        {value}
      </Txt>
      <Txt muted size={14}>
        {label}
      </Txt>
    </View>
  );
}

function Line({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <Row style={{ gap: 12 }}>
      <Txt muted style={{ flex: 1 }}>
        {label}
      </Txt>
      <Txt bold color={color}>
        {value}
      </Txt>
    </Row>
  );
}

function Note({ children }: { children: ReactNode }) {
  return (
    <Txt muted size={13}>
      {children}
    </Txt>
  );
}
