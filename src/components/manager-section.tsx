import { Switch, View } from 'react-native';

import { errorMessage, type Gym, useSetTeaching } from '@/lib/api';
import { useProfileMode } from '@/lib/profile-mode';

import { Alert } from './alert';
import { Card, Chip, Row, SectionTitle, Txt, Wrap } from './ui';

/** Yönetici profilindeki kurum bölümü: tek satır kurum bilgisi ve "Ders de veriyorum" seçimi. Şubeler Salon sekmesindedir. */
export function ManagerSection() {
  const { managed, teaches } = useProfileMode();
  const organizations = new Map<string, Gym[]>();
  for (const g of managed) {
    const name = g.organizationName ?? g.name;
    organizations.set(name, [...(organizations.get(name) ?? []), g]);
  }
  return (
    <>
      <SectionTitle>Kurumum</SectionTitle>
      <Card>
        {[...organizations].map(([name, branches]) => (
          <Txt key={name}>
            <Txt bold>{name}</Txt> · {branches.some((g) => g.admin) ? 'Kurum yöneticisi' : 'Şube yöneticisi'} · {branches.length} şube
          </Txt>
        ))}
      </Card>
      <TeachingCard managed={managed} teaches={teaches} />
    </>
  );
}

function TeachingCard({ managed, teaches }: { managed: Gym[]; teaches: boolean }) {
  const setTeaching = useSetTeaching();
  const chosen = managed.filter((g) => g.roles.includes('trainer')).map((g) => g.id);
  const change = (body: { teaching: boolean; gymIds?: string[] }) =>
    setTeaching.mutate(body, { onError: (e) => Alert.alert('Değiştirilemedi', errorMessage(e)) });
  return (
    <Card>
      <Row style={{ gap: 12 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt bold>Ders de veriyorum</Txt>
          <Txt muted size={14}>
            {teaches
              ? 'Kendi öğrencilerin ve derslerin hoca profilinde durur; oraya bu sayfanın üstünden geçersin.'
              : 'Açınca ayrı bir hoca profilin olur: kendi öğrencilerin, programların ve derslerin orada durur.'}
          </Txt>
        </View>
        <Switch
          accessibilityLabel="Ders de veriyorum"
          value={teaches}
          disabled={setTeaching.isPending}
          onValueChange={(teaching) => change({ teaching })}
        />
      </Row>
      {teaches && managed.length > 1 ? (
        <>
          <Txt muted size={14}>
            Ders verdiğin şubeler
          </Txt>
          <Wrap>
            {managed.map((g) => {
              const selected = chosen.includes(g.id);
              return (
                <Chip
                  key={g.id}
                  label={g.name}
                  selected={selected}
                  // En az bir şube seçili kalır.
                  locked={selected && chosen.length === 1}
                  disabled={setTeaching.isPending}
                  onPress={() =>
                    change({ teaching: true, gymIds: selected ? chosen.filter((id) => id !== g.id) : [...chosen, g.id] })
                  }
                />
              );
            })}
          </Wrap>
        </>
      ) : null}
    </Card>
  );
}
