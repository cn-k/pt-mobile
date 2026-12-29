import { router } from 'expo-router';
import { useState } from 'react';

import { BranchChips } from '@/components/branch-chips';
import { GymOverview } from '@/components/gym-overview';
import { ErrorText, Loading, Screen } from '@/components/ui';
import { useGyms } from '@/lib/api';
import { useRefreshOnFocus } from '@/lib/refresh';

const TITLE = 'Salon';

/** Yöneticinin sekmesi. Birden fazla şubesi varsa üstte şube seçimi çıkar; kurum yöneticisi sonundaki "+ Şube" ile şube açar. */
export default function GymTab() {
  useRefreshOnFocus();
  const gyms = useGyms();
  const managed = (gyms.data ?? []).filter((g) => g.roles.includes('manager'));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const current = managed.find((g) => g.id === selectedId) ?? managed[0];

  if (!current) {
    return (
      <Screen title={TITLE} refreshing={gyms.isRefetching} onRefresh={() => gyms.refetch()}>
        {gyms.isLoading ? <Loading /> : null}
        <ErrorText error={gyms.error} />
      </Screen>
    );
  }
  return (
    <GymOverview
      key={current.id}
      id={current.id}
      title={TITLE}
      top={
        <BranchChips
          gyms={managed}
          value={current.id}
          onChange={setSelectedId}
          onAdd={current.admin ? () => router.push({ pathname: '/gym/new', params: { from: current.id } }) : undefined}
        />
      }
    />
  );
}
