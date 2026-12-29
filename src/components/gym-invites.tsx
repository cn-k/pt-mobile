import { useState } from 'react';
import { Pressable, Share, View } from 'react-native';

import {
  type GymDetail,
  type UserRef,
  useAddGymTrainer,
  useInviteGymTrainer,
  useInviteManager,
  useRenewStudentCode,
} from '@/lib/api';

import { Alert } from './alert';
import { type ManagerAccess, ManagerAccessPicker } from './manager-access';
import { Avatar, Button, Card, Chip, ErrorText, IconButton, Row, Txt, useColors, Wrap } from './ui';

/** Davet düğmesi: listenin olduğu ekranın sağ üstünde durur, davet kartını açıp kapatır. */
export function InviteToggle({ label, open, onChange }: { label: string; open: boolean; onChange: (open: boolean) => void }) {
  return (
    <IconButton
      icon={open ? 'xmark' : 'personAdd'}
      label={open ? 'Kapat' : label}
      accessibilityLabel={open ? 'Daveti kapat' : label}
      onPress={() => onChange(!open)}
    />
  );
}

/** Davet kartlarının ortak alt kısmı: kod, Paylaş ve Yenile; kod yoksa oluşturma düğmesi. */
function InviteCode({
  code,
  message,
  pending,
  onCreate,
}: {
  code: string | null;
  message: string;
  pending: boolean;
  /** Kod oluşturur ya da yeniler; yetkisi olmayanda verilmez. */
  onCreate?: () => void;
}) {
  if (!code) return onCreate ? <Button title="Kod oluştur" loading={pending} onPress={onCreate} /> : null;
  return (
    <>
      <Txt bold size={28} style={{ textAlign: 'center', letterSpacing: 4 }}>
        {code}
      </Txt>
      <Row>
        <View style={{ flex: 1 }}>
          <Button small variant="secondary" icon="share" title="Paylaş" onPress={() => Share.share({ message })} />
        </View>
        {onCreate ? (
          <View style={{ flex: 1 }}>
            <Button small variant="secondary" icon="repeat" title="Yenile" loading={pending} onPress={onCreate} />
          </View>
        ) : null}
      </Row>
    </>
  );
}

/** Üyelerin ortak kodu: hoca paylaşabilir, sadece yönetici oluşturur ve yeniler. */
export function MemberInvite({ detail }: { detail: GymDetail }) {
  const { gym, studentCode } = detail;
  const renew = useRenewStudentCode(gym.id);
  const isManager = gym.roles.includes('manager');
  if (!studentCode && !isManager) return null;

  function confirmRenew() {
    Alert.alert('Kodu yenile', 'Eski kod artık çalışmaz. Mevcut üyeler etkilenmez.', [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Yenile', onPress: () => renew.mutate() },
    ]);
  }

  return (
    <Card>
      <Txt bold>{gym.name} üye kodu</Txt>
      <Txt muted size={14}>
        Üyeler bu kodu Profil &gt; Salonum bölümüne girer. Aynı kodu herkes kullanabilir.
      </Txt>
      <InviteCode
        code={studentCode}
        message={`${gym.name} derslerine Fitle'dan katıl. Profil > Salonum bölümüne bu kodu gir: ${studentCode}`}
        pending={renew.isPending}
        onCreate={isManager ? () => (studentCode ? confirmRenew() : renew.mutate()) : undefined}
      />
      <ErrorText error={renew.error} />
    </Card>
  );
}

/** Yönetilen diğer şubelerin hocaları: kod istemeden bu şubeye eklenir. */
function OtherBranchTrainers({ gymId, trainers }: { gymId: string; trainers: UserRef[] }) {
  const add = useAddGymTrainer(gymId);
  const c = useColors();
  const [open, setOpen] = useState(false);
  if (trainers.length === 0) return null;
  return (
    <>
      <Pressable hitSlop={8} accessibilityRole="button" onPress={() => setOpen(!open)} style={{ paddingVertical: 4 }}>
        <Txt size={14} color={c.primary}>
          {open ? 'Vazgeç' : `Diğer şubelerden ekle (${trainers.length})`}
        </Txt>
      </Pressable>
      {open
        ? trainers.map((t) => (
            <Row key={t.id} style={{ gap: 12 }}>
              <Avatar name={t.displayName} size={36} />
              <Txt style={{ flex: 1 }}>{t.displayName}</Txt>
              <Button
                small
                variant="secondary"
                title="Ekle"
                loading={add.isPending && add.variables === t.id}
                disabled={add.isPending}
                onPress={() => add.mutate(t.id)}
              />
            </Row>
          ))
        : null}
      <ErrorText error={add.error} />
    </>
  );
}

/**
 * Şubeye hoca ekleme (sadece yönetici). Birden fazla şube yönetiliyorsa hocanın çalışacağı şubeler seçilir, tek kod
 * hepsine bağlar; diğer şubelerin hocaları kodsuz eklenir.
 */
export function TrainerInvite({ detail: { gym, branches, otherTrainers } }: { detail: GymDetail }) {
  const invite = useInviteGymTrainer(gym.id);
  const code = invite.data?.code ?? null;
  const others = branches.filter((b) => b.id !== gym.id);
  const [excluded, setExcluded] = useState<string[]>([]);
  const chosen = others.filter((b) => !excluded.includes(b.id));
  const names = [gym.name, ...chosen.map((b) => b.name)].join(', ');

  function toggle(id: string) {
    // Gösterilen kod önceki seçime ait.
    invite.reset();
    setExcluded(excluded.includes(id) ? excluded.filter((x) => x !== id) : [...excluded, id]);
  }

  return (
    <Card>
      <Txt bold>{gym.name} hoca kodu</Txt>
      <Txt muted size={14}>
        Hoca bu kodu Profil &gt; Salonum bölümüne girer. Tek kullanımlık, 7 gün geçerli.
      </Txt>
      {others.length > 0 ? (
        <>
          <Txt size={14}>Hoca hangi şubelerde çalışacak?</Txt>
          <Wrap>
            <Chip label={gym.name} selected locked onPress={() => {}} />
            {others.map((b) => (
              <Chip key={b.id} label={b.name} selected={!excluded.includes(b.id)} onPress={() => toggle(b.id)} />
            ))}
          </Wrap>
        </>
      ) : null}
      <InviteCode
        code={code}
        message={`${names} seni Fitle'a hoca olarak davet ediyor. Profil > Salonum bölümüne bu kodu gir: ${code}`}
        pending={invite.isPending}
        onCreate={() => invite.mutate(chosen.map((b) => b.id))}
      />
      <ErrorText error={invite.error} />
      <OtherBranchTrainers gymId={gym.id} trainers={otherTrainers} />
    </Card>
  );
}

/** Yönetici daveti (sadece kurum yöneticisi): seviye ve şubeler seçilir, tek kullanımlık kod çıkar. */
export function ManagerInvite({ gymId, branches }: { gymId: string; branches: { id: string; name: string }[] }) {
  const invite = useInviteManager(gymId);
  const [access, setAccess] = useState<ManagerAccess>({ admin: false, gymIds: [gymId] });
  const code = invite.data?.code ?? null;
  const names = branches.filter((b) => access.gymIds.includes(b.id)).map((b) => b.name).join(', ');
  const ready = access.admin || access.gymIds.length > 0;

  function change(next: ManagerAccess) {
    // Gösterilen kod önceki seçime ait.
    invite.reset();
    setAccess(next);
  }

  return (
    <Card>
      <Txt bold>Yönetici kodu</Txt>
      <Txt muted size={14}>
        Davet ettiğin kişi bu kodu Profil &gt; Salonum bölümüne girer. Tek kullanımlık, 7 gün geçerli. Öğrenci ya da üye olan hesap yönetici olamaz.
      </Txt>
      <ManagerAccessPicker branches={branches} value={access} onChange={change} disabled={invite.isPending} />
      {ready ? (
        <InviteCode
          code={code}
          message={`Seni Fitle'da ${access.admin ? 'kurum' : names} yöneticisi olarak davet ediyorum. Profil > Salonum bölümüne bu kodu gir: ${code}`}
          pending={invite.isPending}
          onCreate={() => invite.mutate(access)}
        />
      ) : null}
      <ErrorText error={invite.error} />
    </Card>
  );
}
