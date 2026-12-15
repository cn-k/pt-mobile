import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Linking, Pressable, View } from 'react-native';

import { Button, Card, Chip, ErrorText, Field, Loading, Row, Screen, SectionTitle, Txt, useColors, Wrap } from '@/components/ui';
import {
  type CreditSummary,
  errorMessage,
  type Package,
  type Relationship,
  useAdjustPackage,
  useAssignProgram,
  useCounterpartProfile,
  useClosePackage,
  useCreatePackage,
  useCredits,
  useEndRelationship,
  usePrograms,
  useRelationshipHistory,
  useRelationships,
} from '@/lib/api';
import { formatDate, formatPrice, LEDGER_LABELS, policyText } from '@/lib/credits';
import { addDays, formatDayLong, formatTime, toLocalDateString } from '@/lib/dates';
import { ageFrom, formatBirthDate, GENDER_LABELS } from '@/lib/profile';
import { parseNumber } from '@/lib/workout-format';

/** Bir bağlantının sayfası: hoca için öğrenci sayfası (program, paketler, dersler), öğrenci için paketleri. */
export default function RelationshipCreditsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const credits = useCredits(id);
  const rels = useRelationships();
  const rel = rels.data?.find((r) => r.id === id);
  const person = rel ? (rel.myRole === 'trainer' ? rel.student : rel.trainer) : null;

  if (credits.isLoading) return <Loading />;
  const c = credits.data;

  return (
    <Screen withTopInset={false} refreshing={credits.isRefetching} onRefresh={() => credits.refetch()}>
      {person ? <Stack.Screen options={{ title: person.displayName }} /> : null}
      <ErrorText error={credits.error} />
      {c ? (
        <>
          {rel?.status === 'ended' ? (
            <Card>
              <Txt bold>Bağlantı bitti</Txt>
              <Txt muted size={13}>
                {rel.myRole === 'trainer'
                  ? 'Geçmiş dersler ve paketler burada kalır. Yeniden çalışmaya başlamak için yeni bir davet kodu paylaşın.'
                  : 'Geçmiş dersler ve paketler burada kalır.'}
              </Txt>
            </Card>
          ) : null}
          {rel ? <ContactCard rel={rel} /> : null}
          {rel?.status === 'active' ? (
            <Button
              title="Ders iste"
              onPress={() => router.push({ pathname: '/session/new', params: { relationshipId: id } })}
            />
          ) : null}
          {rel && rel.myRole === 'trainer' && rel.status === 'active' ? <AssignedProgramCard rel={rel} /> : null}
          {rel && rel.myRole === 'student' && rel.assignedProgram ? (
            <Card>
              <Txt muted size={13}>
                Programınız
              </Txt>
              <Txt bold>{rel.assignedProgram.name}</Txt>
            </Card>
          ) : null}

          <SectionTitle>Ders hakları</SectionTitle>
          <SummaryCard c={c} />
          {c.myRole === 'trainer' && rel?.status === 'active' ? <NewPackageCard relationshipId={id} /> : null}

          <SectionTitle>Paketler</SectionTitle>
          {c.packages.length === 0 ? (
            <Txt muted>
              {c.myRole === 'trainer' ? 'Henüz paket eklemediniz.' : 'Hocanız henüz paket eklemedi.'}
            </Txt>
          ) : null}
          {c.packages.map((p) => (
            <PackageCard key={p.id} relationshipId={id} p={p} canEdit={c.myRole === 'trainer'} />
          ))}

          {c.history.length > 0 ? (
            <>
              <SectionTitle>Hak geçmişi</SectionTitle>
              <Card>
                {c.history.map((e) => (
                  <View key={e.id} style={{ gap: 2, paddingVertical: 4 }}>
                    <Row>
                      <Txt style={{ flex: 1 }}>{LEDGER_LABELS[e.kind]}</Txt>
                      {e.amount !== 0 ? (
                        <Txt bold>{e.amount > 0 ? `+${e.amount}` : e.amount}</Txt>
                      ) : null}
                    </Row>
                    <Txt muted size={12}>
                      {e.sessionStartsAt
                        ? `${formatDayLong(e.sessionStartsAt)} ${formatTime(e.sessionStartsAt)} dersi`
                        : formatDayLong(e.createdAt)}
                      {e.note ? ` · ${e.note}` : ''}
                    </Txt>
                  </View>
                ))}
              </Card>
            </>
          ) : null}

          <HistorySection relationshipId={id} />

          {rel?.status === 'active' ? <EndRelationshipLink rel={rel} /> : null}
        </>
      ) : null}
    </Screen>
  );
}

/** Karşı tarafın iletişim ve kişisel bilgileri; bağlantı bitince sadece adı kalır. */
function ContactCard({ rel }: { rel: Relationship }) {
  const c = useColors();
  const active = rel.status === 'active';
  const profile = useCounterpartProfile(rel.id, active);
  const p = profile.data;
  const person = rel.myRole === 'trainer' ? rel.student : rel.trainer;
  const email = p?.email ?? person.email;
  const facts = p
    ? [
        p.birthDate ? `${ageFrom(p.birthDate)} yaş (${formatBirthDate(p.birthDate)})` : null,
        p.gender ? GENDER_LABELS[p.gender] : null,
      ].filter(Boolean)
    : [];
  if (!email && !p) return null;
  return (
    <Card>
      {email ? (
        <Pressable onPress={() => Linking.openURL(`mailto:${email}`)}>
          <Txt color={c.primary}>{email}</Txt>
        </Pressable>
      ) : null}
      {p?.phone ? (
        <Pressable onPress={() => Linking.openURL(`tel:${p.phone!.replace(/[^+0-9]/g, '')}`)}>
          <Txt color={c.primary}>{p.phone}</Txt>
        </Pressable>
      ) : null}
      {facts.length > 0 ? <Txt muted>{facts.join(' · ')}</Txt> : null}
      {p && !p.phone && facts.length === 0 ? (
        <Txt muted size={13}>
          Doğum tarihi, cinsiyet ve telefon girilmemiş.
        </Txt>
      ) : null}
    </Card>
  );
}

/** Geçmiş dersler: tarih, antrenman ve durum. Derse dokununca detayı (girilen setler) açılır. */
function HistorySection({ relationshipId }: { relationshipId: string }) {
  const c = useColors();
  const history = useRelationshipHistory(relationshipId);
  const [all, setAll] = useState(false);
  const items = history.data ?? [];
  if (items.length === 0) return null;
  const shown = all ? items : items.slice(0, 5);
  return (
    <>
      <SectionTitle>Antrenman geçmişi</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        {shown.map((s, i) => (
          <Pressable
            key={s.id}
            onPress={() => router.push({ pathname: '/session/[id]', params: { id: s.id } })}
            style={({ pressed }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              paddingVertical: 10,
              borderTopWidth: i === 0 ? 0 : 1,
              borderTopColor: c.border,
              opacity: pressed ? 0.6 : 1,
            })}>
            <View style={{ flex: 1, gap: 2 }}>
              <Txt>
                {formatDayLong(s.startsAt)} · {formatTime(s.startsAt)}
              </Txt>
              <Txt muted size={13}>
                {s.status === 'no_show' ? 'Gelmedi' : (s.workoutName ?? 'Antrenman eklenmedi')}
              </Txt>
            </View>
            <Txt muted size={20}>
              ›
            </Txt>
          </Pressable>
        ))}
      </Card>
      {items.length > 5 && !all ? <Button small variant="secondary" title={`Tümünü göster (${items.length})`} onPress={() => setAll(true)} /> : null}
    </>
  );
}

/** Hocanın bu öğrenciye atadığı program. Derse antrenman eklerken önce bu program gösterilir. */
function AssignedProgramCard({ rel }: { rel: Relationship }) {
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
      <Row>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt muted size={13}>
            Program
          </Txt>
          <Txt bold>{current ? current.name : 'Program atanmadı'}</Txt>
        </View>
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
              title="Program oluştur"
              onPress={() => router.push({ pathname: '/program/[id]', params: { id: 'new' } })}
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
              style={{ paddingVertical: 10, borderTopWidth: 1, borderTopColor: c.border }}>
              <Txt color={c.danger}>Atamayı kaldır</Txt>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </Card>
  );
}

function EndRelationshipLink({ rel }: { rel: Relationship }) {
  const c = useColors();
  const end = useEndRelationship();
  const person = rel.myRole === 'trainer' ? rel.student : rel.trainer;
  return (
    <Pressable
      hitSlop={8}
      style={{ alignSelf: 'center', paddingVertical: 12 }}
      onPress={() =>
        Alert.alert(
          'Bağlantıyı bitir',
          `${person.displayName} ile bağlantınız bitecek. Gelecekteki dersler iptal olur ve hakları pakete iade edilir, geçmiş dersler takviminizde kalır.`,
          [
            { text: 'Vazgeç', style: 'cancel' },
            {
              text: 'Bitir',
              style: 'destructive',
              onPress: () => end.mutate(rel.id, { onError: (e) => Alert.alert('Hata', errorMessage(e)) }),
            },
          ],
        )
      }>
      <Txt color={c.danger}>Bağlantıyı bitir</Txt>
    </Pressable>
  );
}

function SummaryCard({ c }: { c: CreditSummary }) {
  const colors = useColors();
  return (
    <Card>
      <Txt muted>Kalan ders hakkı</Txt>
      <Txt bold size={40} color={c.remaining > 0 ? colors.primary : colors.danger}>
        {c.remaining}
      </Txt>
      {c.reserved > 0 ? <Txt muted size={13}>{c.reserved} ders için hak ayrıldı (henüz yapılmadı)</Txt> : null}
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

const CREDIT_OPTIONS = [5, 8, 10, 12, 20];
const EXPIRY_OPTIONS: { label: string; days: number | null }[] = [
  { label: 'Süresiz', days: null },
  { label: '1 ay', days: 30 },
  { label: '2 ay', days: 60 },
  { label: '3 ay', days: 90 },
];

function NewPackageCard({ relationshipId }: { relationshipId: string }) {
  const create = useCreatePackage(relationshipId);
  const [open, setOpen] = useState(false);
  const [credits, setCredits] = useState('10');
  const [expiryDays, setExpiryDays] = useState<number | null>(null);
  const [price, setPrice] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!open) return <Button title="+ Paket ekle" onPress={() => setOpen(true)} />;

  function save() {
    const n = parseNumber(credits);
    const p = parseNumber(price);
    if (n === undefined || Number.isNaN(n) || !Number.isInteger(n) || n < 1) return setError('Ders sayısını kontrol edin');
    if (p !== undefined && (Number.isNaN(p) || p < 0)) return setError('Fiyatı kontrol edin');
    setError(null);
    create.mutate(
      {
        credits: n,
        expiresOn: expiryDays === null ? undefined : toLocalDateString(addDays(new Date(), expiryDays)),
        price: p,
        note: note.trim() || undefined,
      },
      {
        onSuccess: () => {
          setOpen(false);
          setPrice('');
          setNote('');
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
      <Field label="Not (isteğe bağlı)" value={note} onChangeText={setNote} placeholder="Örn. Ocak paketi, nakit ödendi" />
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

function PackageCard({ relationshipId, p, canEdit }: { relationshipId: string; p: Package; canEdit: boolean }) {
  const colors = useColors();
  const adjust = useAdjustPackage(relationshipId);
  const close = useClosePackage(relationshipId);
  const total = p.totalCredits + p.adjustments;
  const used = p.consumed + p.burned;
  const inactive = p.status === 'closed' || p.expired;

  function onError(e: unknown) {
    Alert.alert('Hata', errorMessage(e));
  }

  return (
    <Card style={inactive ? { opacity: 0.6 } : undefined}>
      <Row>
        <Txt bold size={17} style={{ flex: 1 }}>
          {p.totalCredits} derslik paket
        </Txt>
        {p.status === 'closed' ? <Txt muted>Kapatıldı</Txt> : p.expired ? <Txt muted>Süresi doldu</Txt> : null}
      </Row>
      <ProgressBar used={used} reserved={p.reserved} total={total} />
      <Txt size={13}>
        {p.remaining} kaldı · {p.consumed} yapıldı · {p.reserved} ayrıldı
        {p.burned > 0 ? ` · ${p.burned} yandı` : ''}
        {p.adjustments !== 0 ? ` · düzeltme ${p.adjustments > 0 ? '+' : ''}${p.adjustments}` : ''}
      </Txt>
      <Txt muted size={13}>
        {formatDayLong(p.createdAt)} eklendi
        {p.expiresOn ? ` · ${formatDate(p.expiresOn)} tarihine kadar geçerli` : ''}
        {p.price !== null ? ` · ${formatPrice(p.price)}` : ''}
      </Txt>
      {p.note ? <Txt size={13}>{p.note}</Txt> : null}
      {canEdit && p.status === 'active' ? (
        <Row>
          <View style={{ flex: 1 }}>
            <Button
              small
              variant="secondary"
              title="+1 ders"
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
                    { text: 'Kapat', style: 'destructive', onPress: () => close.mutate(p.id, { onError }) },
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
    </Card>
  );
}

function ProgressBar({ used, reserved, total }: { used: number; reserved: number; total: number }) {
  const c = useColors();
  const pct = (n: number) => `${Math.min(100, total > 0 ? (n / total) * 100 : 0)}%` as const;
  return (
    <View style={{ height: 8, borderRadius: 4, backgroundColor: c.border, overflow: 'hidden', flexDirection: 'row' }}>
      <View style={{ width: pct(used), backgroundColor: c.primary }} />
      <View style={{ width: pct(reserved), backgroundColor: c.warning }} />
    </View>
  );
}
