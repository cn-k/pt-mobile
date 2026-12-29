import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable } from 'react-native';

import { type Gym, type GymRole, useGyms, useJoinGym, useMe } from '@/lib/api';
import { normalizePhone } from '@/lib/profile';

import { Alert } from './alert';
import { Button, Card, ErrorText, Field, ListGroup, ListRow, SectionTitle, Txt, useColors } from './ui';

const ROLE_LABELS: Record<GymRole, string> = { manager: 'Yönetici', trainer: 'Hoca', student: 'Üye' };

const CODE_LENGTH = 8;

/** Profil'deki salon bölümü: bağlı olunan salonlar ve salon koduyla katılma. Yönetici ve hoca salon ekranını, üye salon bilgilerini açar. */
export function GymSection() {
  const gyms = useGyms();
  const me = useMe();
  const c = useColors();
  const list = gyms.data ?? [];

  function open(g: Gym) {
    if (g.roles.some((r) => r !== 'student')) return router.push({ pathname: '/gym/[id]', params: { id: g.id } });
    router.push({ pathname: '/gym/[id]/info', params: { id: g.id } });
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
      {list.length > 0 && me.data && !me.data.phone ? (
        <Txt size={14} color={c.warning}>
          Telefonun kayıtlı değil. Salonunun sana ulaşabilmesi için yukarıdaki &quot;Bilgileri düzenle&quot;den ekle.
        </Txt>
      ) : null}
      <JoinGym />
    </>
  );
}

function JoinGym() {
  const join = useJoinGym();
  const c = useColors();
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');
  // Kullanıcı değiştirene kadar profildeki telefon.
  const saved = useMe().data?.phone ?? '';
  const [typedPhone, setTypedPhone] = useState<string | null>(null);
  const phoneText = typedPhone ?? saved;
  const phone = normalizePhone(phoneText);

  function close() {
    setCode('');
    setTypedPhone(null);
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
        Kodu salonundan iste. Salonun yöneticisi adını, telefonunu, e-postanı ve grup derslerine gelip gelmediğini, katıldığın dersin hocası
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
      <Field
        label="Telefonun"
        value={phoneText}
        onChangeText={setTypedPhone}
        placeholder="0532 123 45 67"
        keyboardType="phone-pad"
        maxLength={20}
        error={phone === null && phoneText.replace(/\D/g, '').length >= 7 ? 'Geçerli bir telefon girin, ör. 0532 123 45 67' : null}
      />
      <Txt muted size={13}>
        Telefonun salon yönetimiyle paylaşılır ve profiline kaydedilir.
      </Txt>
      <ErrorText error={join.error} />
      <Button
        title="Salona bağlan"
        disabled={code.trim().length !== CODE_LENGTH || !phone}
        loading={join.isPending}
        onPress={() =>
          phone &&
          join.mutate({ code: code.trim(), phone }, {
            onSuccess: (gyms) => {
              close();
              const names = gyms.map((g) => g.name).join(', ');
              const teaches = gyms.some((g) => g.roles.includes('trainer'));
              if (gyms.some((g) => g.roles.includes('manager'))) {
                return Alert.alert('Yönetici oldun', `${names}: şubeyi Salon sekmesinden yönetirsin.`);
              }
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
