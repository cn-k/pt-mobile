import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { HealthConsentNotice, useHealthConsentMissing } from '@/components/relationship-parts';
import { Button, Card, CheckRow, Chip, ErrorText, Field, ListGroup, ListRow, Loading, Row, SectionTitle, Txt, useColors } from '@/components/ui';
import { errorMessage, type Parq, type Relationship, useMe, useParq, useReviewParq, useSubmitParq } from '@/lib/api';
import { formatDate } from '@/lib/credits';
import { PARQ_DECLARATION, PARQ_FOLLOW_UPS, PARQ_GENERAL, PARQ_INTRO, PARQ_POSTPONE, type ParqQuestion } from '@/lib/parq';
import { parqChanges } from '@/lib/parq-diff';
import { ageFrom } from '@/lib/profile';

type Answers = Record<string, boolean>;

export function ParqSection({ rel }: { rel: Relationship }) {
  const c = useColors();
  const [openedId, setOpenedId] = useState<string | null>(null);
  const review = useReviewParq(rel.id);
  const isStudent = rel.myRole === 'student';
  const visible = isStudent || rel.status === 'active';
  const parq = useParq(rel.id, visible);
  const [filling, setFilling] = useState(false);
  const consentMissing = useHealthConsentMissing(rel);

  if (!visible) {
    return (
      <Card>
        <Txt muted>Öğrenciyle çalışma bittiği için formu artık görünmüyor.</Txt>
      </Card>
    );
  }
  if (parq.isLoading) return <Loading />;
  if (!parq.data) return <ErrorText error={parq.error} />;
  const latest = parq.data.latest;

  // Uzun form doldurulup sonunda reddedilmesin.
  if (consentMissing && (filling || !latest)) return <HealthConsentNotice rel={rel} />;
  if (isStudent && (filling || !latest)) return <ParqForm relationshipId={rel.id} onDone={() => setFilling(false)} />;
  if (!latest) {
    return (
      <Card>
        <Txt muted>Öğrencin sağlık formunu henüz doldurmadı. Formu Özetim sekmesinden doldurabilir.</Txt>
      </Card>
    );
  }
  const history = parq.data.history ?? [latest];
  const opened = history.find((p) => p.id === openedId) ?? latest;
  const reviewNeeded = parq.data.reviewNeeded === true && opened.id === latest.id;
  // Hoca görmediyse en son gördüğü forma göre; yoksa bir önceki forma göre karşılaştır.
  const reviewed = reviewNeeded ? history.find((p) => p.id === parq.data.reviewedId) : undefined;
  const previous = reviewed ?? history[history.indexOf(opened) + 1];
  const changes = previous ? parqChanges(previous, opened) : [];

  return (
    <>
      {reviewNeeded ? (
        <Card style={{ borderLeftWidth: 4, borderLeftColor: c.warning }}>
          <Txt bold color={c.warning}>
            {previous ? 'Sağlık formu yeniden dolduruldu' : 'Yeni sağlık formu'}
          </Txt>
          <Txt muted size={13}>
            İnceledikten sonra “Gördüm”e bas; o zamana kadar uyarı kalır.
          </Txt>
          <ErrorText error={review.error} />
          <Button title="Gördüm" icon="check" loading={review.isPending} onPress={() => review.mutate(latest.id)} />
        </Card>
      ) : null}
      {previous ? (
        <Card>
          <Txt bold>{formatDate(previous.createdAt)} tarihli forma göre değişenler</Txt>
          {changes.length === 0 ? (
            <Txt muted size={13}>
              Yanıtlarda değişiklik yok.
            </Txt>
          ) : (
            changes.map((line) => (
              <Txt key={line} size={13}>
                • {line}
              </Txt>
            ))
          )}
        </Card>
      ) : null}
      <ParqResult parq={opened} isStudent={isStudent} />
      {isStudent ? <Button variant="secondary" title="Formu yeniden doldur" onPress={() => setFilling(true)} /> : null}
      {history.length > 1 ? (
        <>
          <SectionTitle>Tüm formlar</SectionTitle>
          <ListGroup>
            {history.map((p, i) => (
              <ListRow
                key={p.id}
                first={i === 0}
                icon={p.id === opened.id ? 'check' : 'heart'}
                accent="pink"
                title={`${formatDate(p.createdAt)}${i === 0 ? ' (güncel)' : ''}`}
                subtitle={p.cleared ? 'Fiziksel aktiviteye engel yok' : 'Uzmana danışılmalı'}
                onPress={() => setOpenedId(p.id)}
              />
            ))}
          </ListGroup>
        </>
      ) : null}
    </>
  );
}

/** Hocaya, öğrencinin formu hiç doldurmadığını ya da görmediği bir form olduğunu öğrenci sayfasında ve ders detayında hatırlatır. */
export function ParqAlert({ rel }: { rel: Relationship | undefined }) {
  const c = useColors();
  if (rel?.parqMissing) {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push({ pathname: '/relationship/[id]/parq', params: { id: rel.id } })}
        style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
        <Card style={{ borderLeftWidth: 4, borderLeftColor: c.warning }}>
          <Txt bold color={c.warning}>
            Sağlık formu doldurulmamış ›
          </Txt>
          <Txt muted size={13}>
            {rel.student.displayName} sağlık formunu (PAR-Q+) henüz doldurmadı. Derse başlamadan önce doldurmasını iste.
          </Txt>
        </Card>
      </Pressable>
    );
  }
  if (!rel?.parqReviewNeeded) return null;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/relationship/[id]/parq', params: { id: rel.id } })}
      style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
      <Card style={{ borderLeftWidth: 4, borderLeftColor: c.warning }}>
        <Txt bold color={c.warning}>
          Sağlık formu değişti, henüz görmedin ›
        </Txt>
        <Txt muted size={13}>
          {rel.student.displayName} formu yeni doldurdu. Derse başlamadan önce incele.
        </Txt>
      </Card>
    </Pressable>
  );
}

function ParqResult({ parq, isStudent }: { parq: Parq; isStudent: boolean }) {
  const c = useColors();
  const questions = [...PARQ_GENERAL, ...PARQ_FOLLOW_UPS, ...PARQ_FOLLOW_UPS.flatMap((g) => g.questions)];
  const answered = questions.filter((q) => parq.answers[q.key] !== undefined);
  const color = parq.expired || !parq.cleared ? c.warning : c.success;
  const notes = [
    ...PARQ_GENERAL.filter((q) => parq.details[q.key]).map((q) => parq.details[q.key]),
    parq.details.medical,
    parq.details.guardian ? `Veli / yasal temsilci: ${parq.details.guardian}` : undefined,
  ].filter(Boolean);

  return (
    <>
      <Card style={{ borderLeftWidth: 4, borderLeftColor: color }}>
        <Txt bold color={color}>
          {parq.expired ? 'Formun süresi doldu' : parq.cleared ? 'Fiziksel aktiviteye engel yok' : 'Uzmana danışılmalı'}
        </Txt>
        <Txt muted size={13}>
          {formatDate(parq.createdAt)} tarihinde dolduruldu · 12 ay geçerli
        </Txt>
        {!parq.cleared ? (
          <Txt size={13}>
            {isStudent
              ? 'Aktivite düzeyini artırmadan önce doktoruna ya da yetkin bir egzersiz uzmanına danış.'
              : 'Aktivite düzeyini artırmadan önce öğrencinin doktora ya da yetkin bir egzersiz uzmanına danışması gerekir.'}
          </Txt>
        ) : null}
      </Card>
      {answered.length > 0 || notes.length > 0 ? (
        <Card>
          <Txt bold>Yanıtlar</Txt>
          {answered.map((q) => (
            <Txt key={q.key} size={13}>
              • {q.text}{' '}
              <Txt bold size={13} color={parq.answers[q.key] ? c.warning : c.success}>
                {parq.answers[q.key] ? 'Evet' : 'Hayır'}
              </Txt>
            </Txt>
          ))}
          {notes.map((n, i) => (
            <Txt key={i} muted size={13}>
              {n}
            </Txt>
          ))}
        </Card>
      ) : null}
    </>
  );
}

function Question({ q, value, onChange }: { q: ParqQuestion; value: boolean | undefined; onChange: (v: boolean) => void }) {
  return (
    <View style={{ gap: 6 }}>
      <Txt size={14}>{q.text}</Txt>
      <Row>
        <Chip label="Evet" selected={value === true} onPress={() => onChange(true)} />
        <Chip label="Hayır" selected={value === false} onPress={() => onChange(false)} />
      </Row>
    </View>
  );
}

function ParqForm({ relationshipId, onDone }: { relationshipId: string; onDone: () => void }) {
  const c = useColors();
  const me = useMe();
  const submit = useSubmitParq(relationshipId);
  const [answers, setAnswers] = useState<Answers>({});
  const [details, setDetails] = useState<Record<string, string>>({});
  const [declared, setDeclared] = useState(false);

  const age = me.data?.birthDate ? ageFrom(me.data.birthDate) : null;
  const minor = age !== null && age < 18;
  const answered = (keys: string[]) => keys.every((k) => answers[k] !== undefined);
  const generalDone = answered(PARQ_GENERAL.map((q) => q.key));
  const followUp = PARQ_GENERAL.some((q) => answers[q.key]);
  const followUpDone = PARQ_FOLLOW_UPS.every((g) => answers[g.key] === false || (answers[g.key] && answered(g.questions.map((q) => q.key))));
  const complete = generalDone && (!followUp || followUpDone) && declared && (!minor || !!details.guardian?.trim());

  const set = (key: string) => (v: boolean) => setAnswers((a) => ({ ...a, [key]: v }));
  const detail = (key: string, label: string) => (
    <Field label={label} value={details[key] ?? ''} onChangeText={(t) => setDetails((d) => ({ ...d, [key]: t }))} maxLength={500} />
  );

  function send() {
    const keys = [...PARQ_GENERAL.map((q) => q.key)];
    if (followUp) {
      for (const g of PARQ_FOLLOW_UPS) keys.push(g.key, ...(answers[g.key] ? g.questions.map((q) => q.key) : []));
    }
    submit.mutate(
      { answers: Object.fromEntries(keys.map((k) => [k, answers[k]])), details, declared },
      { onSuccess: onDone },
    );
  }

  return (
    <>
      <Card>
        <Txt bold>2020 PAR-Q+</Txt>
        <Txt size={13}>{PARQ_INTRO}</Txt>
      </Card>
      <SectionTitle>Genel sağlık soruları</SectionTitle>
      {PARQ_GENERAL.map((q) => (
        <Card key={q.key}>
          <Question q={q} value={answers[q.key]} onChange={set(q.key)} />
          {q.detail && answers[q.key] ? detail(q.key, q.detail) : null}
        </Card>
      ))}
      {followUp ? (
        <>
          <SectionTitle>Tıbbi durumunla ilgili sorular</SectionTitle>
          {PARQ_FOLLOW_UPS.map((g) => (
            <Card key={g.key}>
              <Question q={g} value={answers[g.key]} onChange={set(g.key)} />
              {answers[g.key] ? g.questions.map((q) => <Question key={q.key} q={q} value={answers[q.key]} onChange={set(q.key)} />) : null}
            </Card>
          ))}
          <Card>{detail('medical', 'Tıbbi durumun ve ilaçların')}</Card>
        </>
      ) : null}
      <Card>
        <Txt bold>Egzersizi ertele</Txt>
        {PARQ_POSTPONE.map((t) => (
          <Txt key={t} size={13}>
            • {t}
          </Txt>
        ))}
      </Card>
      <Card>
        <Txt bold>Katılımcı beyanı</Txt>
        <CheckRow checked={declared} onChange={setDeclared}>
          <Txt size={14}>{PARQ_DECLARATION}</Txt>
        </CheckRow>
        {minor ? detail('guardian', 'Veli / yasal temsilcinin adı soyadı') : null}
      </Card>
      {submit.error ? <Txt color={c.danger}>{errorMessage(submit.error)}</Txt> : null}
      <Button title="Gönder" disabled={!complete} loading={submit.isPending} onPress={send} />
    </>
  );
}
