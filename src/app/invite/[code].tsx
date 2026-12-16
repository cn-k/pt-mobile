import { type Href, router, useLocalSearchParams } from 'expo-router';

import { Button, Card, ErrorText, Screen, Txt } from '@/components/ui';
import { useAcceptInvite } from '@/lib/api';

/** Davet linki (ptapp://invite/KOD) açıldığında gelinen ekran. */
export default function InviteScreen() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const accept = useAcceptInvite();
  const normalized = (code ?? '').toUpperCase();

  return (
    <Screen withTopInset={false}>
      <Card>
        <Txt bold size={20}>
          Hoca daveti
        </Txt>
        <Txt>
          Davet kodu: <Txt bold>{normalized}</Txt>
        </Txt>
        {accept.data ? (
          <>
            <Txt>{accept.data.trainer.displayName} artık hocanız.</Txt>
            <Button variant="secondary" title="Gelişimim'e git" onPress={() => router.replace('/me' as Href)} />
          </>
        ) : (
          <>
            <Txt muted size={13}>
              Kabul ettiğinizde bu hocanın öğrencisi olarak eklenirsiniz.
            </Txt>
            <ErrorText error={accept.error} />
            <Button title="Daveti kabul et" loading={accept.isPending} onPress={() => accept.mutate(normalized)} />
          </>
        )}
      </Card>
    </Screen>
  );
}
