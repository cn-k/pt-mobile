import { setProfileMode, useProfileMode } from '@/lib/profile-mode';

import { Segmented } from './ui';

/** Ders de veren yöneticide Takvim'in ve Profil'in üstünde: hangi profilde olduğu ve geçiş. Diğerlerinde çıkmaz. */
export function ProfileSwitch() {
  const { mode, teaches } = useProfileMode();
  if (mode === null || !teaches) return null;
  return (
    <Segmented
      options={[
        { key: 'manager', label: 'Yönetici' },
        { key: 'trainer', label: 'Hoca' },
      ]}
      value={mode}
      onChange={setProfileMode}
    />
  );
}
