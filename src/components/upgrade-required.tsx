import { Linking } from 'react-native';

import { Button, Card, Screen, Txt } from '@/components/ui';
import { config } from '@/lib/config';
import { APP_VERSION } from '@/lib/upgrade';

/**
 * Sunucu bu sürümü desteklemediğinde uygulamanın yerine gösterilir. Mağaza düğmesi sunucunun ana sayfasını açar;
 * orada mağaza adresleri (PLAY_STORE_URL / APP_STORE_URL) ayarlıysa indirme düğmeleri görünür.
 */
export function UpgradeRequired() {
  return (
    <Screen>
      <Card>
        <Txt bold size={22}>
          Güncelleme gerekli
        </Txt>
        <Txt>{"Fitle'ın bu sürümü artık desteklenmiyor. Devam etmek için uygulamanın yeni sürümünü mağazadan indirin."}</Txt>
        <Txt muted size={14}>
          Kurulu sürüm: {APP_VERSION}
        </Txt>
        <Button title="Güncelle" icon="arrowDown" onPress={() => Linking.openURL(`${config.apiUrl}/`)} />
      </Card>
    </Screen>
  );
}
