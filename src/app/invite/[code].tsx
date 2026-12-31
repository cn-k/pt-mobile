import { type Href, router, useLocalSearchParams } from 'expo-router';

import { Button, Card, ErrorText, Screen, Txt } from '@/components/ui';
import { useAcceptInvite, useInvitePreview } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { savePendingInvite } from '@/lib/pending-invite';

/**
 * Davet linki (fitle://invite/KOD; eski ptapp:// de çalışır) açıldığında gelinen ekran. Oturum açık değilse kod saklanır ve kişi
 * girişe/kayda gönderilir; girişten sonra bu ekran aynı kodla yeniden açılır.
 */
export default function InviteScreen() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const { user } = useAuth();
  const normalized = (code ?? '').toUpperCase();
  const { trainerName, rejected } = useInvitePreview(normalized);

  if (!user) {
    return (
      <Screen withTopInset={false}>
        <Card>
          <Txt bold size={20}>
            Hoca daveti
          </Txt>
          {trainerName ? (
            <Txt>
              <Txt bold>{trainerName}</Txt> seni öğrencisi olarak davet ediyor.
            </Txt>
          ) : null}
          <Txt>
            Davet kodu: <Txt bold>{normalized}</Txt>
          </Txt>
          {rejected ? (
            <>
              <ErrorText error={rejected} />
              <Button variant="secondary" title="Giriş ekranına git" onPress={() => router.replace('/sign-in')} />
            </>
          ) : (
            <>
              <Txt muted size={13}>
                Daveti kabul etmek için önce hesap oluştur ya da giriş yap. Sonra bu davete otomatik olarak geri döneceksin.
              </Txt>
              <Button
                title="Devam et"
                icon="person"
                onPress={async () => {
                  await savePendingInvite(normalized);
                  router.replace({ pathname: '/sign-in', params: { invite: normalized } });
                }}
              />
            </>
          )}
        </Card>
      </Screen>
    );
  }
  return <AcceptInvite code={normalized} trainerName={trainerName} />;
}

function AcceptInvite({ code: normalized, trainerName }: { code: string; trainerName: string | null }) {
  const accept = useAcceptInvite();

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
            <Button variant="secondary" title="Özetim'e git" onPress={() => router.replace('/me' as Href)} />
          </>
        ) : (
          <>
            <Txt muted size={13}>
              {trainerName ? (
                <>
                  Kabul ettiğinizde <Txt bold size={13}>{trainerName}</Txt> hocanız olur.
                </>
              ) : (
                'Kabul ettiğinizde bu hocanın öğrencisi olarak eklenirsiniz.'
              )}
            </Txt>
            <ErrorText error={accept.error} />
            <Button title="Daveti kabul et" loading={accept.isPending} onPress={() => accept.mutate(normalized)} />
          </>
        )}
      </Card>
    </Screen>
  );
}
