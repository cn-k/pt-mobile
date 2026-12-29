import { router } from 'expo-router';
import { Switch, View } from 'react-native';

import { errorMessage, type Gym, useSetTeaching } from '@/lib/api';
import { useProfileMode } from '@/lib/profile-mode';

import { Alert } from './alert';
import { Card, Chip, ListGroup, ListRow, Row, SectionTitle, Txt, Wrap } from './ui';

/** Yönetici profilindeki kurum bölümü: kurum, yönetilen şubeler ve "Ders de veriyorum" seçimi. */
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
      {[...organizations].map(([name, branches]) => (
        <View key={name} style={{ gap: 8 }}>
          <Card>
            <Txt bold size={20}>
              {name}
            </Txt>
            <Txt muted size={14}>
              Yönetici · {branches.length} şube
            </Txt>
          </Card>
          <ListGroup>
            {branches.map((g, i) => (
              <ListRow
                key={g.id}
                first={i === 0}
                icon="building"
                title={g.name}
                onPress={() => router.push({ pathname: '/gym/[id]', params: { id: g.id } })}
              />
            ))}
          </ListGroup>
        </View>
      ))}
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
              ? "Hoca profiline Takvim'in ve Profil'in üstünden geçersin. Kendi öğrencilerin ve derslerin orada durur."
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
