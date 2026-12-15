import { useState } from 'react';
import { Alert, Share, View } from 'react-native';

import { Button, Card, ErrorText, Field, Screen, Txt, useColors } from '@/components/ui';
import { useCreateInvite, useRequestRelationship } from '@/lib/api';

/** Hocanın öğrenci davet ettiği ekran: davet kodu/linki ve e-postayla istek. */
export default function InviteStudentScreen() {
  return (
    <Screen withTopInset={false}>
      <InviteCard />
      <AddByEmail />
    </Screen>
  );
}

function InviteCard() {
  const create = useCreateInvite();
  const c = useColors();
  return (
    <Card>
      <Txt bold>Davet kodu</Txt>
      <Txt muted size={13}>
        Kodu öğrencinize gönderin. Öğrenci kodu girdiğinde öğrencileriniz arasına eklenir. Kod 7 gün geçerli ve tek kullanımlık.
      </Txt>
      {create.data ? (
        <View style={{ alignItems: 'center', gap: 8 }}>
          <Txt bold size={32} color={c.primary} style={{ letterSpacing: 6 }}>
            {create.data.code}
          </Txt>
          <Button
            small
            title="Paylaş"
            onPress={() =>
              Share.share({
                message: `Antrenman uygulamasında öğrencim olmak için davet kodun: ${create.data.code}\n${create.data.link}`,
              })
            }
          />
        </View>
      ) : null}
      <ErrorText error={create.error} />
      <Button
        variant={create.data ? 'secondary' : 'primary'}
        title={create.data ? 'Yeni kod oluştur' : 'Davet kodu oluştur'}
        loading={create.isPending}
        onPress={() => create.mutate()}
      />
    </Card>
  );
}

function AddByEmail() {
  const request = useRequestRelationship();
  const [email, setEmail] = useState('');
  return (
    <Card>
      <Txt bold>E-postayla davet et</Txt>
      <Txt muted size={13}>
        Sadece e-postayla istek almayı Profil ayarından açmış öğrencilere ulaşır. Öğrenci onaylayınca bağlantı kurulur.
        En kolay yol davet kodudur.
      </Txt>
      <Field
        value={email}
        onChangeText={setEmail}
        placeholder="eposta@ornek.com"
        autoCapitalize="none"
        keyboardType="email-address"
      />
      <ErrorText error={request.error} />
      <Button
        title="İstek gönder"
        disabled={!email.includes('@')}
        loading={request.isPending}
        onPress={() =>
          request.mutate(
            { email: email.trim(), counterpartRole: 'student' },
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

