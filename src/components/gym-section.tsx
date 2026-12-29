import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable } from 'react-native';

import { type Gym, type GymRole, useGyms, useJoinGym, useLeaveGym } from '@/lib/api';

import { Alert } from './alert';
import { Button, Card, ErrorText, Field, ListGroup, ListRow, SectionTitle, Txt, useColors } from './ui';

const ROLE_LABELS: Record<GymRole, string> = { manager: 'Yönetici', trainer: 'Hoca', student: 'Üye' };

const CODE_LENGTH = 8;

/** Profil'deki salon bölümü: bağlı olunan salonlar ve salon koduyla katılma. Yönetici ve hoca salon ekranını açar. */
export function GymSection() {
  const gyms = useGyms();
  const leave = useLeaveGym();
  const list = gyms.data ?? [];

  function open(g: Gym) {
    if (g.roles.some((r) => r !== 'student')) return router.push({ pathname: '/gym/[id]', params: { id: g.id } });
    Alert.alert(g.name, 'Üyelikten ayrılırsan katılacağın grup derslerindeki yerin boşalır.', [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Salondan ayrıl', style: 'destructive', onPress: () => leave.mutate({ id: g.id, role: 'student' }) },
    ]);
  }

  return (
    <>
      <SectionTitle>Salonum</SectionTitle>
      {list.length > 0 ? (
        <ListGroup>
          {list.map((g, i) => (
            <ListRow
              key={g.id}
              first={i === 0}
              icon="building"
              title={g.name}
              subtitle={[g.organizationName, g.roles.map((r) => ROLE_LABELS[r]).join(', ')].filter(Boolean).join(' · ')}
              onPress={() => open(g)}
            />
          ))}
        </ListGroup>
      ) : (
        <Txt muted size={14}>
          Salonunun verdiği kodla bağlanınca grup derslerini Takvim&apos;de görür ve katılabilirsin.
        </Txt>
      )}
      <ErrorText error={leave.error} />
      <JoinGym />
    </>
  );
}

function JoinGym() {
  const join = useJoinGym();
  const c = useColors();
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');

  function close() {
    setCode('');
    join.reset();
    setOpen(false);
  }

  if (!open) {
    return (
      <Pressable hitSlop={8} onPress={() => setOpen(true)} style={{ alignSelf: 'center', paddingVertical: 8 }}>
        <Txt size={14} color={c.primary}>
          Salon kodu gir
        </Txt>
      </Pressable>
    );
  }
  return (
    <Card>
      <Txt bold>Salon kodunu gir</Txt>
      <Txt muted size={14}>
        Kodu salonundan iste. Salonun yöneticisi adını, telefonunu ve grup derslerine gelip gelmediğini, katıldığın dersin hocası
        adını görür. Hoca ve öğrencisi aynı salondaysa bundan
        sonraki dersleri, paketi ve ücreti de salon yönetimine görünür; hoca bunu öğrenci bazında kapatabilir, o zaman sadece
        dolu saatleri görünür. Ölçümler, sağlık formu ve antrenmanlar görünmez.
      </Txt>
      <Field
        value={code}
        onChangeText={(t) => setCode(t.toUpperCase())}
        placeholder="ABCD2345"
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={CODE_LENGTH}
      />
      <ErrorText error={join.error} />
      <Button
        title="Salona bağlan"
        disabled={code.trim().length !== CODE_LENGTH}
        loading={join.isPending}
        onPress={() =>
          join.mutate(code.trim(), {
            onSuccess: (gyms) => {
              close();
              const names = gyms.map((g) => g.name).join(', ');
              const teaches = gyms.some((g) => g.roles.includes('trainer'));
              Alert.alert('Salona bağlandın', `${names}: grup derslerini Takvim'de ${teaches ? 'açabilirsin' : 'görebilirsin'}.`);
            },
          })
        }
      />
      <Pressable hitSlop={8} onPress={close} style={{ alignSelf: 'center', paddingVertical: 4 }}>
        <Txt size={14} color={c.primary}>
          Vazgeç
        </Txt>
      </Pressable>
    </Card>
  );
}
