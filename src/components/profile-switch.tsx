import { router } from 'expo-router';
import { View } from 'react-native';

import { setProfileMode, useProfileMode } from '@/lib/profile-mode';

import { showToast } from './toast';
import { Button, Card, Row, Txt } from './ui';

/**
 * Ders de veren yöneticide Profil'deki tek geçiş yeri. Geçiş alt menüyü de değiştirdiği için sekme değil düğmedir;
 * geçince Takvim açılır. Diğerlerinde çıkmaz.
 */
export function ProfileSwitch() {
  const { mode, teaches } = useProfileMode();
  if (mode === null || !teaches) return null;
  const isManager = mode === 'manager';
  function change() {
    router.navigate('/');
    setProfileMode(isManager ? 'trainer' : 'manager');
    showToast(isManager ? 'Hoca profiline geçtin' : 'Yönetici profiline geçtin');
  }
  return (
    <Card>
      <Row style={{ justifyContent: 'space-between', gap: 12 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt bold>{isManager ? 'Yönetici profilindesin' : 'Hoca profilindesin'}</Txt>
          <Txt muted size={14}>
            {isManager ? 'Salonun ve bütün öğrencileri' : 'Kendi öğrencilerin ve derslerin'}
          </Txt>
        </View>
        <Button small variant="secondary" title={isManager ? 'Hoca profiline geç' : 'Yönetici profiline geç'} onPress={change} />
      </Row>
    </Card>
  );
}
