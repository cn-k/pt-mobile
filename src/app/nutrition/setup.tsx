import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Alert } from '@/components/alert';
import { ChoiceList } from '@/components/choice-list';
import { ShareLog } from '@/components/share-log';
import { Button, Card, Chip, ErrorText, Field, Loading, Row, Screen, Txt, useColors, Wrap } from '@/components/ui';
import {
  type Activity,
  ApiError,
  type Goal,
  type Nutrition,
  type NutritionSetup,
  useCalculateNutrition,
  useNutrition,
  useSetupNutrition,
  useUpdateMe,
} from '@/lib/api';
import { ACTIVITIES, formatAmount, GOALS, numberOrNull, toInput } from '@/lib/nutrition';
import { ageFrom, formatBirthDate, type Gender, GENDER_LABELS, parseBirthDate } from '@/lib/profile';

const STEPS = ['goal', 'body', 'activity', 'health', 'result'] as const;

/** Hesaplama sihirbazı: hedef → bilgiler → hareket → sağlık → öneri. Cinsiyet, doğum tarihi ve boy profilde varsa sorulmaz, kilo dolu gelir; öneri değiştirilip kaydedilebilir. */
export default function NutritionSetupScreen() {
  const query = useNutrition();
  if (!query.data) {
    return (
      <Screen withTopInset={false}>
        {query.isLoading ? <Loading /> : null}
        <ErrorText error={query.error} />
      </Screen>
    );
  }
  return <Wizard n={query.data} />;
}

function Wizard({ n }: { n: Nutrition }) {
  const c = useColors();
  const updateMe = useUpdateMe();
  const calculate = useCalculateNutrition();
  const setup = useSetupNutrition();
  const [step, setStep] = useState(0);
  const [goal, setGoal] = useState<Goal | null>(n.goal);
  const [gender, setGender] = useState<Gender | null>(n.gender);
  const [birthText, setBirthText] = useState(n.birthDate ? formatBirthDate(n.birthDate) : '');
  const [heightText, setHeightText] = useState(toInput(n.heightCm));
  const [weightText, setWeightText] = useState(toInput(n.weight?.weightKg));
  const [activity, setActivity] = useState<Activity | null>(n.activity);
  // Sağlık sorusu her seferinde yeniden sorulur.
  const [risk, setRisk] = useState<'yes' | 'no' | null>(null);
  const [kcalText, setKcalText] = useState('');
  const [proteinText, setProteinText] = useState('');
  const [relationshipId, setRelationshipId] = useState(
    n.relationshipId ?? (n.trainers.length === 1 ? n.trainers[0].relationshipId : null),
  );
  const [shareLog, setShareLog] = useState(n.shareLog);
  const birthInProfile = n.birthDate !== null && ageFrom(n.birthDate) >= 5 && ageFrom(n.birthDate) <= 120;
  const heightInProfile = n.heightCm !== null && n.heightCm >= 100;
  // Profilde olan bilgi yeniden sorulmaz. Açılıştaki duruma bakılır ki yazarken ya da kaydedince alan kaybolmasın.
  const [ask, setAsk] = useState({ gender: n.gender === null, birth: !birthInProfile, height: !heightInProfile });

  const birthDate = parseBirthDate(birthText) || null;
  const age = birthDate ? ageFrom(birthDate) : null;
  const birthValid = age !== null && age >= 5 && age <= 120;
  const height = numberOrNull(heightText);
  const weight = numberOrNull(weightText);
  const heightValid = height !== null && height >= 100 && height <= 250;
  const weightValid = weight !== null && weight >= 25 && weight <= 400;
  const minor = age !== null && age < 18;
  const blocked = minor || risk === 'yes';
  const kcal = numberOrNull(kcalText);
  const protein = numberOrNull(proteinText);

  const current = STEPS[step];
  const ready = {
    goal: goal !== null,
    body: gender !== null && birthValid && heightValid && weightValid,
    activity: activity !== null,
    health: risk !== null,
    result:
      (blocked || (kcal !== null && Number.isInteger(kcal) && protein !== null && Number.isInteger(protein))) &&
      (n.trainers.length === 0 || relationshipId !== null),
  }[current];

  const answers = (): NutritionSetup => ({
    goal: goal!,
    activity: activity!,
    healthRisk: risk === 'yes',
    heightCm: height!,
    // Bilinen kilo yeniden gönderilmez; yoksa bugün tartılmış gibi kaydedilir.
    ...(weight !== n.weight?.weightKg ? { weightKg: weight! } : {}),
  });

  async function showResult() {
    calculate.reset();
    try {
      if (gender !== n.gender || birthDate !== n.birthDate) await updateMe.mutateAsync({ gender: gender!, birthDate: birthDate! });
      if (!blocked) {
        const s = await calculate.mutateAsync(answers());
        setKcalText(String(s.kcal));
        setProteinText(String(s.proteinG));
      }
      setStep(4);
    } catch {
      // Hata ekranda gösteriliyor.
    }
  }

  function save(confirmWeight = false) {
    setup.mutate(
      {
        ...answers(),
        confirmWeight,
        ...(blocked ? {} : { kcal: kcal!, proteinG: protein! }),
        ...(relationshipId ? { relationshipId, shareLog } : {}),
      },
      {
        onSuccess: () => router.back(),
        onError: (e) => {
          if (!(e instanceof ApiError) || e.code !== 'confirm_weight') return;
          Alert.alert('Kilonu doğrula', e.message, [
            { text: 'Düzelt', style: 'cancel', onPress: () => setStep(1) },
            { text: 'Doğru', onPress: () => save(true) },
          ]);
        },
      },
    );
  }

  function next() {
    if (current === 'health') return void showResult();
    if (current === 'result') return save();
    setStep(step + 1);
  }

  const saveError = setup.error instanceof ApiError && setup.error.code === 'confirm_weight' ? null : setup.error;

  return (
    <Screen withTopInset={false}>
      <Row style={{ gap: 4 }}>
        {STEPS.map((s, i) => (
          <View key={s} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i <= step ? c.primary : c.chip }} />
        ))}
      </Row>

      {current === 'goal' ? (
        <>
          <Txt bold size={20}>
            Hedefin ne?
          </Txt>
          <ChoiceList options={GOALS} value={goal} onChange={setGoal} />
        </>
      ) : null}

      {current === 'body' ? (
        <>
          <Txt bold size={20}>
            Bilgilerin
          </Txt>
          {ask.gender && ask.birth && ask.height ? null : (
            <Row style={{ justifyContent: 'space-between' }}>
              <Txt muted style={{ flex: 1 }}>
                Profilinden:{' '}
                {[
                  !ask.gender && gender ? GENDER_LABELS[gender] : null,
                  !ask.birth && age !== null ? `${age} yaş` : null,
                  !ask.height && height !== null ? `${formatAmount(height)} cm` : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Txt>
              <Txt bold size={14} color={c.primary} onPress={() => setAsk({ gender: true, birth: true, height: true })}>
                Değiştir
              </Txt>
            </Row>
          )}
          {ask.gender || ask.birth || ask.height ? (
            <Txt muted size={13}>
              Girdiğin {[ask.gender ? 'cinsiyet' : null, ask.birth ? 'doğum tarihi' : null, ask.height ? 'boy' : null].filter(Boolean).join(', ')}{' '}
              profiline de kaydedilir.
            </Txt>
          ) : null}
          {ask.gender ? (
            <Wrap>
              {(Object.keys(GENDER_LABELS) as Gender[]).map((g) => (
                <Chip key={g} label={GENDER_LABELS[g]} selected={gender === g} onPress={() => setGender(g)} />
              ))}
            </Wrap>
          ) : null}
          {ask.birth ? (
            <Field
              label="Doğum tarihi"
              value={birthText}
              onChangeText={setBirthText}
              placeholder="GG.AA.YYYY"
              keyboardType="numbers-and-punctuation"
              maxLength={10}
              error={birthText.length === 10 && !birthValid ? 'Geçerli bir tarih gir' : null}
            />
          ) : null}
          {ask.height ? (
            <Field
              label="Boy (cm)"
              value={heightText}
              onChangeText={setHeightText}
              keyboardType="decimal-pad"
              maxLength={5}
              error={heightText.length >= 3 && !heightValid ? 'Boy 100 ile 250 cm arasında olmalı' : null}
            />
          ) : null}
          <Field
            label="Kilo (kg)"
            value={weightText}
            onChangeText={setWeightText}
            keyboardType="decimal-pad"
            maxLength={6}
            error={weightText.length >= 2 && !weightValid ? 'Kilo 25 ile 400 kg arasında olmalı' : null}
          />
        </>
      ) : null}

      {current === 'activity' ? (
        <>
          <Txt bold size={20}>
            Ne kadar hareketlisin?
          </Txt>
          <Txt muted size={13}>
            Hocanla yaptığın dersleri de say.
          </Txt>
          <ChoiceList options={ACTIVITIES} value={activity} onChange={setActivity} />
        </>
      ) : null}

      {current === 'health' ? (
        <>
          <Txt bold size={20}>
            Aşağıdakilerden biri sende var mı?
          </Txt>
          <Card>
            <Txt>• Hamilelik ya da emzirme</Txt>
            <Txt>• Yeme bozukluğu (şimdi ya da geçmişte)</Txt>
            <Txt>• Diyabet, böbrek hastalığı ya da beslenmeni etkileyen başka bir hastalık</Txt>
          </Card>
          <ChoiceList
            options={[
              { key: 'no', label: 'Hayır, hiçbiri yok' },
              { key: 'yes', label: 'Evet, en az biri var' },
            ]}
            value={risk}
            onChange={setRisk}
          />
          <Txt muted size={13}>
            Hangisi olduğunu kaydetmiyoruz.
          </Txt>
          <ErrorText error={updateMe.error ?? calculate.error} />
        </>
      ) : null}

      {current === 'result' ? (
        <>
          {blocked ? (
            <Card>
              <Txt bold size={17}>
                Sana kalori hedefi vermiyoruz
              </Txt>
              <Txt muted>
                {minor ? '18 yaşından küçükler' : 'Verdiğin yanıta göre senin'} için doğru miktarı bir doktor ya da diyetisyen belirlemeli. Yine de
                yediklerini kaydedip günlük toplamını görebilirsin.
              </Txt>
            </Card>
          ) : (
            <>
              <Txt bold size={20}>
                Önerimiz
              </Txt>
              {calculate.data ? (
                <Txt muted>
                  Günde yaklaşık {formatAmount(calculate.data.maintenanceKcal)} kcal harcıyorsun; hedefine göre önerimiz{' '}
                  {formatAmount(calculate.data.kcal)} kcal. İstersen değiştir.
                </Txt>
              ) : null}
              <Row style={{ alignItems: 'flex-start' }}>
                <View style={{ flex: 1 }}>
                  <Field label="Kalori (kcal)" value={kcalText} onChangeText={setKcalText} keyboardType="number-pad" maxLength={4} />
                </View>
                <View style={{ flex: 1 }}>
                  <Field label="Protein (g)" value={proteinText} onChangeText={setProteinText} keyboardType="number-pad" maxLength={3} />
                </View>
              </Row>
              {n.target?.setBy === 'trainer' ? (
                <Txt size={13} color={c.warning}>
                  Kaydedersen hocanın belirlediği {formatAmount(n.target.kcal)} kcal hedefinin yerine geçer.
                </Txt>
              ) : null}
              <Txt muted size={12}>
                Bu bir tahmindir, tıbbi tavsiye değildir. Hesap: Mifflin-St Jeor formülü (1990) ve hareket düzeyi; protein kilo başına 1,6 g.
              </Txt>
            </>
          )}
          {n.trainers.length > 0 ? (
            <Card>
              <ShareLog
                trainers={n.trainers}
                relationshipId={relationshipId}
                shareLog={shareLog}
                onTrainer={(id) => {
                  // İzin hocaya özeldir; hoca değişince baştan sorulur.
                  if (id !== relationshipId) setShareLog(false);
                  setRelationshipId(id);
                }}
                onShare={setShareLog}
              />
            </Card>
          ) : null}
          <ErrorText error={saveError} />
        </>
      ) : null}

      <Row style={{ marginTop: 8 }}>
        {step > 0 ? (
          <View style={{ flex: 1 }}>
            <Button title="Geri" onPress={() => setStep(step - 1)} />
          </View>
        ) : null}
        <View style={{ flex: 2 }}>
          <Button
            title={current === 'result' ? 'Kaydet' : 'Devam'}
            disabled={!ready}
            loading={updateMe.isPending || calculate.isPending || setup.isPending}
            onPress={next}
          />
        </View>
      </Row>
    </Screen>
  );
}
