import { useState } from 'react';
import { Pressable, Share, View } from 'react-native';

import { Alert } from '@/components/alert';
import { Icon, type IconName } from '@/components/icon';
import { type Accent, Button, Card, ErrorText, Field, Loading, Row, Screen, Txt, useColors } from '@/components/ui';
import { VerifyEmailBanner } from '@/components/verify-email-banner';
import { useCreateInvite, useMe, useRequestRelationship, useUpdateMe } from '@/lib/api';
import { hasFullName, isValidEmail } from '@/lib/profile';

/** Hocanın öğrenci davet ettiği ekran: davet kodu/linki ve e-postayla istek. */
export default function InviteStudentScreen() {
  const me = useMe();
  const m = me.data;
  if (!m) return <Screen withTopInset={false}>{me.isLoading ? <Loading /> : <ErrorText error={me.error} />}</Screen>;
  const ready = m.emailVerified && hasFullName(m.displayName);
  return (
    <Screen withTopInset={false}>
      {ready ? (
        <>
          <InviteCard />
          <AddByEmail />
        </>
      ) : (
        <ReadinessCard emailVerified={m.emailVerified} name={m.displayName} />
      )}
    </Screen>
  );
}

function CheckItem({ ok, text }: { ok: boolean; text: string }) {
  const c = useColors();
  return (
    <Row style={{ gap: 8 }}>
      <Icon name={ok ? 'check' : 'xmark'} size={15} color={ok ? c.success : c.danger} />
      <Txt size={14}>{text}</Txt>
    </Row>
  );
}

/** Davet göndermeden önce gerekenler: doğrulanmış e-posta ve ad soyad. Öğrenci kimden davet geldiğini bilmeli. */
function ReadinessCard({ emailVerified, name }: { emailVerified: boolean; name: string }) {
  const update = useUpdateMe();
  const [draft, setDraft] = useState(name);
  const nameOk = hasFullName(name);

  return (
    <>
      <Card>
        <Txt bold>Davet göndermeden önce</Txt>
        <Txt muted size={13}>
          Öğrencilerin daveti kimin gönderdiğini bilsin ve başkası senin adına davet gönderemesin diye bunlar gerekli.
        </Txt>
        <CheckItem ok={emailVerified} text="E-posta adresi doğrulandı" />
        <CheckItem ok={nameOk} text="Ad ve soyad girildi" />
      </Card>
      {!nameOk ? (
        <Card>
          <Field
            label="Ad soyad"
            value={draft}
            onChangeText={setDraft}
            autoCapitalize="words"
            textContentType="name"
            placeholder="Ayşe Yılmaz"
          />
          <ErrorText error={update.error} />
          <Button
            title="Kaydet"
            disabled={!hasFullName(draft)}
            loading={update.isPending}
            onPress={() => update.mutate({ displayName: draft.trim() })}
          />
        </Card>
      ) : null}
      {!emailVerified ? <VerifyEmailBanner /> : null}
    </>
  );
}

function CardHeader({ icon, accent, title, text }: { icon: IconName; accent: Accent; title: string; text: string }) {
  const c = useColors();
  return (
    <Row style={{ gap: 12, alignItems: 'flex-start' }}>
      <View
        style={{
          width: 32,
          height: 32,
          borderRadius: 8,
          backgroundColor: c.accent[accent],
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <Icon name={icon} size={17} color="#FFFFFF" />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Txt bold>{title}</Txt>
        <Txt muted size={13}>
          {text}
        </Txt>
      </View>
    </Row>
  );
}

function InviteCard() {
  const create = useCreateInvite();
  const c = useColors();
  const invite = create.data;
  return (
    <Card>
      <CardHeader
        icon="key"
        accent="teal"
        title="Davet kodu"
        text="Kodu öğrencinize gönderin; öğrenci kodu girince öğrencileriniz arasına eklenir. 7 gün geçerli, tek kullanımlık."
      />
      {invite ? (
        <View style={{ backgroundColor: c.primaryTint, borderRadius: 14, paddingVertical: 18, alignItems: 'center' }}>
          <Txt bold size={34} color={c.primary} style={{ letterSpacing: 8 }}>
            {invite.code}
          </Txt>
        </View>
      ) : null}
      <ErrorText error={create.error} />
      {invite ? (
        <>
          <Button
            variant="secondary"
            icon="share"
            title="Kodu paylaş"
            onPress={() =>
              Share.share({
                message: `Fitle uygulamasında öğrencim olmak için davet kodun: ${invite.code}\n${invite.link}`,
              })
            }
          />
          <Pressable
            onPress={() => create.mutate()}
            disabled={create.isPending}
            hitSlop={8}
            style={{ alignSelf: 'center', paddingVertical: 4 }}>
            <Txt size={14} color={c.primary}>
              {create.isPending ? 'Oluşturuluyor…' : 'Yeni kod oluştur'}
            </Txt>
          </Pressable>
        </>
      ) : (
        <Button variant="secondary" icon="plus" title="Davet kodu oluştur" loading={create.isPending} onPress={() => create.mutate()} />
      )}
    </Card>
  );
}

function AddByEmail() {
  const request = useRequestRelationship();
  const [email, setEmail] = useState('');
  // Yazarken değil, "@" ve nokta yazıldıktan sonra hâlâ geçersizse gösterilir.
  const emailError =
    email.includes('@') && email.includes('.') && !isValidEmail(email) ? 'Geçerli bir e-posta girin, ör. ad@ornek.com' : null;
  return (
    <Card>
      <CardHeader
        icon="mail"
        accent="blue"
        title="E-postayla davet et"
        text="Sadece e-postayla istek almayı Profil'den açmış öğrencilere ulaşır; öğrenci onaylayınca öğrencileriniz arasına eklenir. En kolay yol davet kodudur."
      />
      <Field
        value={email}
        onChangeText={setEmail}
        placeholder="eposta@ornek.com"
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
        error={emailError}
      />
      <ErrorText error={request.error} />
      <Button
        variant="secondary"
        icon="mail"
        title="İstek gönder"
        disabled={!isValidEmail(email)}
        loading={request.isPending}
        onPress={() =>
          request.mutate(
            { email: email.trim().toLowerCase(), counterpartRole: 'student' },
            {
              onSuccess: (res) => {
                setEmail('');
                Alert.alert('İstek', res.message);
              },
            },
          )
        }
      />
    </Card>
  );
}
