import { router } from 'expo-router';
import { type ComponentProps, type ReactNode, useState } from 'react';
import { Pressable, Switch, View } from 'react-native';

import { Alert } from '@/components/alert';
import { Icon } from '@/components/icon';
import { Button, Card, Chip, ErrorText, Field, Loading, Row, StatTile, Txt, useColors, Wrap } from '@/components/ui';
import {
  type CreditSummary,
  errorMessage,
  type Package,
  type Relationship,
  useAdjustPackage,
  useAssignProgram,
  useChargeUncovered,
  useClosePackage,
  useDismissUncovered,
  usePackagePayment,
  useCreatePackage,
  useEndRelationship,
  useMe,
  usePrograms,
  useRelationshipMetrics,
  useRelationships,
} from '@/lib/api';
import { formatDate, formatPrice, policyText } from '@/lib/credits';
import { addDays, formatDayLong, formatTime, toLocalDateString } from '@/lib/dates';
import { parseBirthDate } from '@/lib/profile';
import { parseNumber } from '@/lib/workout-format';

/* Öğrenci sayfasının (relationship/[id]) ekranlarında ortak kullanılan parçalar. */

/** Sayfanın bağlantısı ve karşı taraf. */
export function usePageRelationship(id: string) {
  const rels = useRelationships();
  const rel = rels.data?.find((r) => r.id === id);
  const person = rel ? (rel.myRole === 'trainer' ? rel.student : rel.trainer) : null;
  return { rels, rel, person };
}

/** Hoca, bağlantı bitince öğrencinin antrenman ve ölçüm verisini göremez; öğrenci her zaman görür. */
export function canSeeBodyData(rel: Relationship): boolean {
  return rel.myRole === 'student' || rel.status === 'active';
}

/** Öğrencinin sağlık verisi rızası yok: ölçüm ve sağlık formu kaydedilemez. Bilinmiyorsa (eski sunucu) false. */
export function useHealthConsentMissing(rel: Relationship): boolean {
  const me = useMe();
  return rel.myRole === 'student' ? me.data?.healthDataConsent === false : rel.studentHealthConsent === false;
}

/** Form doldurulmadan önce rızanın eksik olduğunu söyler; öğrenciyi Profil'e götürür. */
export function HealthConsentNotice({ rel }: { rel: Relationship }) {
  const isStudent = rel.myRole === 'student';
  return (
    <Card>
      <Txt bold>Sağlık verisi rızası gerekli</Txt>
      <Txt muted size={13}>
        {isStudent
          ? "Sağlık formun ve ölçümlerin ancak açık rıza verirsen kaydedilebilir. Profil'den onay verebilirsin."
          : "Öğrencin sağlık verileri için açık rıza vermedi; ölçüm ve sağlık formu kaydedilemez. Profil'inden onay vermesini iste."}
      </Txt>
      {isStudent ? <Button title="Profil'e git" onPress={() => router.dismissTo('/profile')} /> : null}
    </Card>
  );
}

/** Derse gelme ve ders sayıları; mevcut derslerden hesaplanır. */
export function AttendanceSection({ relationshipId }: { relationshipId: string }) {
  const metrics = useRelationshipMetrics(relationshipId);
  const m = metrics.data;
  if (metrics.isLoading) return <Loading />;
  if (!m) return <ErrorText error={metrics.error} />;
  const rate = m.attendanceRate === null ? '-' : `%${Math.round(m.attendanceRate * 100)}`;
  const tiles: ComponentProps<typeof StatTile>[] = [
    { icon: 'calendar', accent: 'blue', label: 'Bu ay yapılan ders', value: String(m.completedThisMonth) },
    { icon: 'checklist', accent: 'purple', label: 'Toplam yapılan ders', value: String(m.completedTotal) },
    {
      icon: 'chart',
      accent: 'teal',
      label: 'Haftalık ortalama',
      value: m.weeklyAverage.toLocaleString('tr-TR', { maximumFractionDigits: 1 }),
    },
    { icon: 'check', accent: 'green', label: 'Derse gelme oranı', value: rate },
    { icon: 'xmark', accent: 'danger', label: 'Gelmediği ders', value: String(m.noShowTotal) },
    { icon: 'clock', accent: 'orange', label: 'Geç iptal', value: String(m.lateCancelTotal) },
  ];
  return (
    <>
      {[0, 2, 4].map((i) => (
        <Row key={i} style={{ alignItems: 'stretch' }}>
          {tiles.slice(i, i + 2).map((tile) => (
            <StatTile key={tile.label} {...tile} />
          ))}
        </Row>
      ))}
      <Txt muted size={13}>
        {m.firstSessionAt ? `İlk ders: ${formatDayLong(m.firstSessionAt)}` : 'Henüz yapılan ders yok.'}
        {m.lastSessionAt ? ` · Son ders: ${formatDayLong(m.lastSessionAt)}` : ''}
      </Txt>
      <Txt muted size={13}>
        Haftalık ortalama son 8 haftaya göre. Gelme oranı: yapılan / (yapılan + gelmediği + geç iptal).
      </Txt>
    </>
  );
}

/** Hocanın bu öğrenciye atadığı program. Derse antrenman eklerken önce bu program gösterilir. */
export function AssignedProgramCard({ rel, since, onOpen }: { rel: Relationship; since?: string; onOpen?: () => void }) {
  const c = useColors();
  const programs = usePrograms();
  const assign = useAssignProgram(rel.id);
  const [open, setOpen] = useState(false);
  const current = rel.assignedProgram;

  function pick(programId: string | null) {
    assign.mutate(programId, {
      onSuccess: () => setOpen(false),
      onError: (e) => Alert.alert('Hata', errorMessage(e)),
    });
  }

  return (
    <Card>
      <Row style={{ gap: 12 }}>
        <View style={{ width: 32, height: 32, borderRadius: 8, backgroundColor: c.accent.teal, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="list" size={17} color="#FFFFFF" />
        </View>
        <Pressable style={{ flex: 1, gap: 2 }} disabled={!onOpen} onPress={onOpen} accessibilityRole="button">
          <Txt bold>{current ? `${current.name}${onOpen ? ' ›' : ''}` : 'Program atanmadı'}</Txt>
          <Txt muted size={13}>
            {since ?? 'Atanmış program'}
          </Txt>
        </Pressable>
        <Button small variant="secondary" title={open ? 'Kapat' : current ? 'Değiştir' : 'Program ata'} onPress={() => setOpen(!open)} />
      </Row>
      {!open && !current ? (
        <Txt muted size={13}>
          Atadığınız program, bu öğrencinin derslerine antrenman eklerken önce gösterilir.
        </Txt>
      ) : null}
      {open ? (
        <View>
          <ErrorText error={programs.error} />
          {programs.data?.length === 0 ? (
            <Button
              small
              variant="secondary"
              icon="plus"
              title="Program oluştur"
              onPress={() =>
                router.push({
                  pathname: '/program/[id]',
                  params: { id: 'new' },
                })
              }
            />
          ) : null}
          {programs.data?.map((p) => {
            const selected = current?.id === p.id;
            return (
              <Pressable
                key={p.id}
                disabled={assign.isPending}
                onPress={() => pick(p.id)}
                style={({ pressed }) => ({
                  flexDirection: 'row',
                  alignItems: 'center',
                  paddingVertical: 10,
                  borderTopWidth: 1,
                  borderTopColor: c.border,
                  opacity: pressed ? 0.6 : 1,
                })}>
                <View style={{ flex: 1 }}>
                  <Txt bold={selected}>{p.name}</Txt>
                  <Txt muted size={13}>
                    {p.days.length} gün
                  </Txt>
                </View>
                {selected ? <Txt color={c.primary}>✓</Txt> : null}
              </Pressable>
            );
          })}
          {current ? (
            <Pressable
              onPress={() => pick(null)}
              disabled={assign.isPending}
              style={{
                paddingVertical: 10,
                borderTopWidth: 1,
                borderTopColor: c.border,
              }}>
              <Txt color={c.danger}>Atamayı kaldır</Txt>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </Card>
  );
}

export function EndRelationshipLink({ rel }: { rel: Relationship }) {
  const c = useColors();
  const end = useEndRelationship();
  const person = rel.myRole === 'trainer' ? rel.student : rel.trainer;
  const label = rel.myRole === 'trainer' ? 'Öğrenciyle çalışmayı bitir' : 'Hocayla çalışmayı bitir';
  return (
    <Pressable
      hitSlop={8}
      style={{ alignSelf: 'center', paddingVertical: 12 }}
      onPress={() =>
        Alert.alert(
          label,
          `${person.displayName} ile çalışmanız bitecek. Gelecekteki dersler iptal olur ve hakları pakete iade edilir, geçmiş dersler takviminizde kalır.`,
          [
            { text: 'Vazgeç', style: 'cancel' },
            {
              text: 'Bitir',
              style: 'destructive',
              onPress: () =>
                end.mutate(rel.id, {
                  onError: (e) => Alert.alert('Hata', errorMessage(e)),
                }),
            },
          ],
        )
      }>
      <Txt color={c.danger}>{label}</Txt>
    </Pressable>
  );
}

export function SummaryCard({ c }: { c: CreditSummary }) {
  const colors = useColors();
  return (
    <Card>
      <Txt muted>Kalan ders hakkı</Txt>
      <Txt bold size={40} color={c.remaining > 0 ? colors.primary : colors.danger}>
        {c.remaining}
      </Txt>
      {c.reserved > 0 ? (
        <Txt muted size={13}>
          {c.reserved} ders için hak ayrıldı (henüz yapılmadı)
        </Txt>
      ) : null}
      {c.uncoveredUpcoming > 0 ? (
        <Txt color={colors.warning} size={13}>
          {c.uncoveredUpcoming} planlı ders paketten karşılanmıyor. Yeni paket eklenince otomatik karşılanır.
        </Txt>
      ) : null}
      {c.uncoveredPast > 0 ? (
        <Txt color={colors.warning} size={13}>
          {c.uncoveredPast} ders paket olmadan yapıldı.
        </Txt>
      ) : null}
      {c.myRole === 'trainer' && (c.uncoveredPastLessons?.length ?? 0) > 0 ? <UncoveredLessons c={c} /> : null}
      <View style={{ gap: 2, marginTop: 4 }}>
        <Txt bold size={13}>
          Hocanın kuralları
        </Txt>
        {policyText(c.policy).map((line) => (
          <Txt key={line} muted size={13}>
            {line}
          </Txt>
        ))}
      </View>
    </Card>
  );
}

/**
 * Hocaya hatırlatma: paketsiz (ya da hak bitmişken) yapılmış son dersler. "Haktan düş" bu paketten 1 hak düşer,
 * "Kapat" bir daha göstermez (deneme dersi gibi bilerek düşülmeyenler için). 30 günden eski dersler çıkmaz.
 */
function UncoveredLessons({ c }: { c: CreditSummary }) {
  const charge = useChargeUncovered(c.relationshipId);
  const dismiss = useDismissUncovered(c.relationshipId);
  const colors = useColors();
  const lessons = c.uncoveredPastLessons ?? [];
  const busy = charge.isPending || dismiss.isPending;

  function askCharge(sessionId: string, when: string) {
    Alert.alert('Haktan düşülsün mü?', `${when} dersi için paketten 1 hak düşülecek.`, [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Haktan düş',
        onPress: () => charge.mutate(sessionId, { onError: (e) => Alert.alert('Hata', errorMessage(e)) }),
      },
    ]);
  }

  return (
    <View style={{ gap: 8, marginTop: 6, paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.border }}>
      <Txt bold size={13}>
        Hakka işlenmemiş dersler
      </Txt>
      <Txt muted size={13}>
        Bu dersler paketten önce ya da hak yokken yapıldı. İstersen şimdi paketten düşebilirsin; düşülmeyecekse (deneme dersi gibi) kapat.
      </Txt>
      {lessons.map((l) => {
        const when = `${formatDayLong(l.startsAt)}, ${formatTime(l.startsAt)}`;
        return (
          <Row key={l.sessionId} style={{ alignItems: 'center', gap: 8 }}>
            <Txt style={{ flex: 1 }} size={14}>
              {when}
            </Txt>
            <Button small title="Haktan düş" disabled={busy} onPress={() => askCharge(l.sessionId, when)} />
            <Button
              small
              variant="secondary"
              title="Kapat"
              disabled={busy}
              onPress={() => dismiss.mutate(l.sessionId, { onError: (e) => Alert.alert('Hata', errorMessage(e)) })}
            />
          </Row>
        );
      })}
    </View>
  );
}

const CREDIT_OPTIONS = [5, 8, 10, 12, 20];
const EXPIRY_OPTIONS: { label: string; days: number | null }[] = [
  { label: 'Süresiz', days: null },
  { label: '1 ay', days: 30 },
  { label: '2 ay', days: 60 },
  { label: '3 ay', days: 90 },
];

/** gymId: paketi salon adına yönetici ekler. */
export function NewPackageCard({
  relationshipId,
  gymId,
  initiallyOpen = false,
}: {
  relationshipId: string;
  gymId?: string;
  initiallyOpen?: boolean;
}) {
  const create = useCreatePackage(relationshipId, gymId);
  const [open, setOpen] = useState(initiallyOpen);
  const [credits, setCredits] = useState('10');
  const [expiryDays, setExpiryDays] = useState<number | null>(null);
  const [price, setPrice] = useState('');
  const [note, setNote] = useState('');
  const [paid, setPaid] = useState(false);
  const [paidOn, setPaidOn] = useState(todayText);
  const [error, setError] = useState<string | null>(null);

  if (!open) return <Button variant="secondary" icon="plus" title="Paket ekle" onPress={() => setOpen(true)} />;

  function save() {
    const n = parseNumber(credits);
    const p = parseNumber(price);
    if (n === undefined || Number.isNaN(n) || !Number.isInteger(n) || n < 1) return setError('Ders sayısını kontrol edin');
    if (p !== undefined && (Number.isNaN(p) || p < 0)) return setError('Fiyatı kontrol edin');
    const paidDay = paid ? parsePaymentDate(paidOn) : null;
    if (paidDay?.error) return setError(paidDay.error);
    setError(null);
    create.mutate(
      {
        credits: n,
        expiresOn: expiryDays === null ? undefined : toLocalDateString(addDays(new Date(), expiryDays)),
        price: p,
        note: note.trim() || undefined,
        paid,
        paidOn: paidDay?.day,
      },
      {
        onSuccess: () => {
          setOpen(false);
          setPrice('');
          setNote('');
          setPaid(false);
          setPaidOn(todayText());
        },
        onError: (e) => setError(errorMessage(e)),
      },
    );
  }

  return (
    <Card>
      <Txt bold>Yeni paket</Txt>
      <Txt muted size={13}>
        Paket bugünden itibaren yapılan dersleri karşılar. Onaylanmış ama paketsiz kalan dersler hemen bu paketten karşılanır.
      </Txt>
      <Wrap>
        {CREDIT_OPTIONS.map((n) => (
          <Chip key={n} label={`${n} ders`} selected={credits === String(n)} onPress={() => setCredits(String(n))} />
        ))}
      </Wrap>
      <Field label="Ders sayısı" value={credits} onChangeText={setCredits} keyboardType="number-pad" />
      <Txt muted size={13}>
        Geçerlilik
      </Txt>
      <Wrap>
        {EXPIRY_OPTIONS.map((o) => (
          <Chip key={o.label} label={o.label} selected={expiryDays === o.days} onPress={() => setExpiryDays(o.days)} />
        ))}
      </Wrap>
      <Field label="Fiyat (₺, isteğe bağlı)" value={price} onChangeText={setPrice} keyboardType="decimal-pad" />
      <Field label="Not (isteğe bağlı)" value={note} onChangeText={setNote} placeholder="Örn. Ocak paketi" />
      <Row style={{ justifyContent: 'space-between' }}>
        <Txt>Ödeme alındı</Txt>
        <Switch value={paid} onValueChange={setPaid} />
      </Row>
      {paid ? <PaymentDateField value={paidOn} onChange={setPaidOn} /> : null}
      {error ? <ErrorText error={new Error(error)} /> : null}
      <Row>
        <View style={{ flex: 1 }}>
          <Button variant="secondary" title="Vazgeç" onPress={() => setOpen(false)} />
        </View>
        <View style={{ flex: 1 }}>
          <Button title="Kaydet" loading={create.isPending} onPress={save} />
        </View>
      </Row>
    </Card>
  );
}

const todayText = () => formatDate(toLocalDateString(new Date()));

function parsePaymentDate(text: string): { day?: string; error?: string } {
  const day = parseBirthDate(text);
  if (!day) return { error: 'Ödeme tarihini GG.AA.YYYY biçiminde girin' };
  return day > toLocalDateString(new Date()) ? { error: 'Ödeme tarihi gelecekte olamaz' } : { day };
}

function PaymentDateField({ value, onChange }: { value: string; onChange: (text: string) => void }) {
  return (
    <Field
      label="Ödeme tarihi (GG.AA.YYYY)"
      value={value}
      onChangeText={onChange}
      keyboardType="numbers-and-punctuation"
      maxLength={10}
    />
  );
}

/** Paketin ödeme satırı. Tahsilat raporu ödemenin tarihine bakar; tarih buradan düzeltilir. */
function PaymentRow({ relationshipId, p, editable }: { relationshipId: string; p: Package; editable: boolean }) {
  const colors = useColors();
  const payment = usePackagePayment(relationshipId);
  const [date, setDate] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function onError(e: unknown) {
    Alert.alert('Hata', errorMessage(e));
  }

  function toggle(paid: boolean) {
    if (paid) return payment.mutate({ packageId: p.id, paid }, { onError });
    Alert.alert('Ödeme işaretini kaldır', 'Paket ödenmemiş görünür ve tutarı tahsilattan düşer. Tarih yanlışsa yalnızca tarihi değiştirebilirsin.', [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Kaldır',
        style: 'destructive',
        onPress: () => {
          setDate(null);
          payment.mutate({ packageId: p.id, paid }, { onError });
        },
      },
    ]);
  }

  function saveDate() {
    const { day, error: invalid } = parsePaymentDate(date ?? '');
    if (!day) return setError(invalid ?? null);
    setError(null);
    payment.mutate({ packageId: p.id, paid: true, paidOn: day }, { onSuccess: () => setDate(null), onError });
  }

  return (
    <>
      <Row style={{ justifyContent: 'space-between' }}>
        <Txt bold size={13} color={p.paid ? colors.success : colors.warning}>
          {p.paid ? `Ödeme alındı${p.paidOn ? ` · ${formatDate(p.paidOn)}` : ''}` : 'Ödeme alınmadı'}
        </Txt>
        {editable ? (
          <Switch accessibilityLabel="Ödeme alındı" value={p.paid} disabled={payment.isPending} onValueChange={toggle} />
        ) : null}
      </Row>
      {editable && p.paid && p.paidOn ? (
        date === null ? (
          <Button
            small
            variant="secondary"
            icon="calendar"
            title="Ödeme tarihini değiştir"
            onPress={() => {
              setError(null);
              setDate(formatDate(p.paidOn!));
            }}
          />
        ) : (
          <>
            <PaymentDateField value={date} onChange={setDate} />
            {error ? <ErrorText error={new Error(error)} /> : null}
            <Row>
              <View style={{ flex: 1 }}>
                <Button small variant="secondary" title="Vazgeç" onPress={() => setDate(null)} />
              </View>
              <View style={{ flex: 1 }}>
                <Button small title="Kaydet" loading={payment.isPending} onPress={saveDate} />
              </View>
            </Row>
          </>
        )
      ) : null}
    </>
  );
}

/** Paketin açılış ve bitiş bilgisi. */
function packageDates(p: Package): string {
  const end =
    p.status === 'closed' && p.closedAt
      ? `${p.moved ? 'Aktarıldı' : 'Kapatıldı'}: ${formatDayLong(p.closedAt)}`
      : p.finishedOn
        ? `Haklar bitti: ${formatDate(p.finishedOn)}`
        : p.expiresOn
          ? p.expired
            ? `Süresi doldu: ${formatDate(p.expiresOn)}`
            : `${formatDate(p.expiresOn)} tarihine kadar geçerli`
          : null;
  return [`Oluşturuldu: ${formatDayLong(p.createdAt)}`, end].filter(Boolean).join('\n');
}

/** `onPress` verilirse liste kartı (sadece özet); verilmezse detay kartı (hocanın işlemleriyle). */
export function PackageCard({
  relationshipId,
  p,
  canEdit,
  onPress,
  footer,
}: {
  relationshipId: string;
  p: Package;
  canEdit: boolean;
  onPress?: () => void;
  /** Kartın altına eklenen işlem (salonun aktarması gibi). */
  footer?: ReactNode;
}) {
  const colors = useColors();
  const adjust = useAdjustPackage(relationshipId);
  const close = useClosePackage(relationshipId);
  const total = p.totalCredits + p.adjustments;
  const used = p.consumed + p.burned;
  const inactive = p.status === 'closed' || p.expired;

  function onError(e: unknown) {
    Alert.alert('Hata', errorMessage(e));
  }

  // Aktarılan paketin ödemesi hakların geçtiği pakette işaretlenir.
  const editable = canEdit && !onPress && !p.moved;
  const card = (
    <Card style={inactive ? { opacity: 0.6 } : undefined}>
      <Row>
        <Txt bold size={17} style={{ flex: 1 }}>
          {p.totalCredits} derslik paket
        </Txt>
        {p.status === 'closed' ? <Txt muted>{p.moved ? 'Aktarıldı' : 'Kapatıldı'}</Txt> : p.expired ? <Txt muted>Süresi doldu</Txt> : null}
      </Row>
      <ProgressBar used={used} reserved={p.reserved} total={total} />
      <Txt size={13}>
        {p.moved ? `${p.remaining} aktarıldı` : `${p.remaining} kaldı`} · {p.consumed} yapıldı · {p.reserved} ayrıldı
        {p.burned > 0 ? ` · ${p.burned} yandı` : ''}
        {p.adjustments !== 0 ? ` · düzeltme ${p.adjustments > 0 ? '+' : ''}${p.adjustments}` : ''}
      </Txt>
      <Txt muted size={13}>
        {packageDates(p)}
        {p.price !== null ? `\n${formatPrice(p.price)}` : ''}
      </Txt>
      {p.gym ? (
        <Txt muted size={13}>
          {p.gym.name} sattı{p.transferred ? ', başka hocadan aktarıldı' : ''}
        </Txt>
      ) : null}
      {p.note ? <Txt size={13}>{p.note}</Txt> : null}
      {p.paid === undefined ? null : (
        <PaymentRow relationshipId={relationshipId} p={p} editable={editable} />
      )}
      {editable && p.status === 'active' ? (
        <Row>
          <View style={{ flex: 1 }}>
            <Button
              small
              variant="secondary"
              title="+1 ders"
              disabled={p.adjustments >= 0}
              loading={adjust.isPending && adjust.variables?.amount === 1}
              onPress={() => adjust.mutate({ packageId: p.id, amount: 1, note: 'Ders eklendi' }, { onError })}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Button
              small
              variant="secondary"
              title="-1 ders"
              disabled={p.remaining <= 0}
              loading={adjust.isPending && adjust.variables?.amount === -1}
              onPress={() => adjust.mutate({ packageId: p.id, amount: -1, note: 'Ders düşüldü' }, { onError })}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Button
              small
              variant="danger"
              title="Kapat"
              loading={close.isPending}
              onPress={() =>
                Alert.alert(
                  'Paketi kapat',
                  `Kalan ${p.remaining} hak artık kullanılmayacak. Henüz yapılmamış derslere ayrılan ${p.reserved} hak geri alınır; varsa başka paketten karşılanır.`,
                  [
                    { text: 'Vazgeç', style: 'cancel' },
                    {
                      text: 'Kapat',
                      style: 'destructive',
                      onPress: () => close.mutate(p.id, { onError }),
                    },
                  ],
                )
              }
            />
          </View>
        </Row>
      ) : null}
      {canEdit && p.status === 'active' && p.remaining <= 0 ? (
        <Txt muted size={12} color={colors.muted}>
          Bu paketin hakları bitti.
        </Txt>
      ) : null}
      {footer}
    </Card>
  );
  if (!onPress) return card;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
      {card}
    </Pressable>
  );
}

function ProgressBar({ used, reserved, total }: { used: number; reserved: number; total: number }) {
  const c = useColors();
  const pct = (n: number) => `${Math.min(100, total > 0 ? (n / total) * 100 : 0)}%` as const;
  return (
    <View
      style={{
        height: 8,
        borderRadius: 4,
        backgroundColor: c.border,
        overflow: 'hidden',
        flexDirection: 'row',
      }}>
      <View style={{ width: pct(used), backgroundColor: c.primary }} />
      <View style={{ width: pct(reserved), backgroundColor: c.warning }} />
    </View>
  );
}
