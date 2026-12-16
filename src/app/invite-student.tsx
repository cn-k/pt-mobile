import { useState } from 'react';
import { Alert, Pressable, Share, View } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { type Accent, Button, Card, ErrorText, Field, Row, Screen, Txt, useColors } from '@/components/ui';
import { useCreateInvite, useRequestRelationship } from '@/lib/api';
import { isValidEmail } from '@/lib/profile';

/** Hocanın öğrenci davet ettiği ekran: davet kodu/linki ve e-postayla istek. */
export default function InviteStudentScreen() {
  return (
    <Screen withTopInset={false}>
      <InviteCard />
      <AddByEmail />
    </Screen>
  );
}

function CardHeader({ icon, accent, title, text }: { icon: IconName; accent: Accent; title: string; text: string }) {
  const c = useColors();
  return (
    <Row style={{ gap: 12, alignItems: 'flex-start' }}>
      <View style={{ width: 32, height: 32, borderRadius: 8, backgroundColor: c.accent[accent], alignItems: 'center', justifyContent: 'center' }}>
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
                message: `Antrenman uygulamasında öğrencim olmak için davet kodun: ${invite.code}\n${invite.link}`,
              })
            }
          />
          <Pressable onPress={() => create.mutate()} disabled={create.isPending} hitSlop={8} style={{ alignSelf: 'center', paddingVertical: 4 }}>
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
  const emailError = email.includes('@') && email.includes('.') && !isValidEmail(email) ? 'Geçerli bir e-posta girin, ör. ad@ornek.com' : null;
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
