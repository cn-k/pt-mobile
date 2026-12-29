import type { ComponentProps } from 'react';

import { NotificationBell } from './notification-bell';
import { Row, Screen } from './ui';

/**
 * Sekme ekranı: bildirim zili her sekmede başlığın sağında, ekranın kendi düğmesinin solunda durur.
 * `stacked`: aynı içerik yığın ekranında açıldığında; geri butonu olan ekranda zil yoktur.
 */
export function TabScreen({
  stacked = false,
  right,
  ...props
}: Omit<ComponentProps<typeof Screen>, 'withTopInset'> & { stacked?: boolean }) {
  return (
    <Screen
      {...props}
      withTopInset={!stacked}
      right={
        stacked ? (
          right
        ) : (
          <Row style={{ gap: 10 }}>
            <NotificationBell />
            {right}
          </Row>
        )
      }
    />
  );
}
