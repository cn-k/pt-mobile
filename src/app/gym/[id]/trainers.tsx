import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { InviteToggle, TrainerInvite } from '@/components/gym-invites';
import { Icon } from '@/components/icon';
import { Avatar, Card, ErrorText, Field, Loading, Row, Screen, Txt, useColors } from '@/components/ui';
import { useGymDetail, useGymStats } from '@/lib/api';
import { currentMonth, formatMonth } from '@/lib/dates';

/** Şubenin hocaları; yönetici hoca davet eder, bu ayın ders sayılarını görür ve hocanın sayfasını açar. */
export default function GymTrainersScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useColors();
  const query = useGymDetail(id);
  const isManager = query.data?.gym.roles.includes('manager') === true;
  const month = currentMonth();
  const stats = useGymStats(id, month, isManager);
  const [search, setSearch] = useState('');
  const [inviting, setInviting] = useState(false);
  const trainers = query.data?.trainers ?? [];
  const text = search.trim().toLocaleLowerCase('tr');
  const shown = trainers
    .filter((t) => t.displayName.toLocaleLowerCase('tr').includes(text))
    .sort((a, b) => a.displayName.localeCompare(b.displayName, 'tr'));

  return (
    <Screen
      title="Hocalar"
      right={isManager ? <InviteToggle label="Hoca davet et" open={inviting} onChange={setInviting} /> : null}
      withTopInset={false}
      refreshing={query.isRefetching}
      onRefresh={() => {
        query.refetch();
        if (isManager) stats.refetch();
      }}>
      {isManager && inviting && query.data ? <TrainerInvite detail={query.data} /> : null}
      <ErrorText error={query.error ?? stats.error} />
      {trainers.length > 1 ? <Field value={search} onChangeText={setSearch} placeholder="Hoca ara" autoCorrect={false} /> : null}
      {query.isLoading ? <Loading /> : null}
      {query.data ? (
        <Card>
          <Txt muted size={14}>
            {text ? `${shown.length} / ${trainers.length} hoca` : `${trainers.length} hoca`}
            {isManager ? ` · Dersler ${formatMonth(month)} ayına ait` : ''}
          </Txt>
          <View>
            {shown.map((t, i) => {
              const counts = stats.data?.trainers.find((s) => s.trainer.id === t.id)?.counts;
              return (
                <Pressable
                  key={t.id}
                  disabled={!isManager}
                  accessibilityRole={isManager ? 'button' : undefined}
                  onPress={() => router.push({ pathname: '/gym-trainer/[id]', params: { id: t.id, gymId: id, month } })}
                  style={({ pressed }) => ({
                    paddingVertical: 10,
                    opacity: pressed ? 0.6 : 1,
                    borderTopWidth: i === 0 ? 0 : StyleSheet.hairlineWidth,
                    borderTopColor: c.border,
                  })}>
                  <Row style={{ gap: 12 }}>
                    <Avatar name={t.displayName} size={36} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Txt bold={isManager}>{t.displayName}</Txt>
                      {counts ? (
                        <Txt muted size={14}>
                          {counts.lessons} özel ders · {counts.classes} grup dersi
                        </Txt>
                      ) : null}
                    </View>
                    {isManager ? <Icon name="chevron" size={14} color={c.muted} /> : null}
                  </Row>
                </Pressable>
              );
            })}
          </View>
        </Card>
      ) : null}
    </Screen>
  );
}
