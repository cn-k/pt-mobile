import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { Platform } from 'react-native';

import { Alert } from '@/components/alert';
import { Button, ErrorText, Field, Screen, Txt } from '@/components/ui';
import { useSendFeedback } from '@/lib/api';

/** Uygulama içi geri bildirim: metin sunucuya kaydedilir (kimden, sürüm, cihaz türü). */
export default function FeedbackScreen() {
  const send = useSendFeedback();
  const [message, setMessage] = useState('');

  function submit() {
    send.mutate(
      { message: message.trim(), appVersion: Constants.expoConfig?.version, platform: Platform.OS },
      {
        onSuccess: () => {
          Alert.alert('Teşekkürler', 'Geri bildirimin bize ulaştı.');
          router.back();
        },
      },
    );
  }

  return (
    <Screen withTopInset={false}>
      <Txt muted size={13}>
        Bir hata mı buldun, bir şey mi eksik, ya da hoşuna giden bir şey mi var? Yaz, doğrudan uygulamayı geliştirene ulaşır.
      </Txt>
      <Field
        value={message}
        onChangeText={setMessage}
        placeholder="Geri bildirimin"
        multiline
        maxLength={2000}
        style={{ minHeight: 140, textAlignVertical: 'top' }}
      />
      <Txt muted size={12} style={{ textAlign: 'right' }}>
        {message.length}/2000
      </Txt>
      <ErrorText error={send.error} />
      <Button icon="paperplane" title="Gönder" disabled={!message.trim()} loading={send.isPending} onPress={submit} />
    </Screen>
  );
}
