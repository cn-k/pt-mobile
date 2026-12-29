import { useState } from 'react';
import { View } from 'react-native';

import {
  errorMessage,
  type GymStudent,
  type Package,
  type PackagesBy,
  useSetPackagesBy,
  useTransferPackage,
} from '@/lib/api';

import { Alert } from './alert';
import { Button, Card, Chip, Txt, Wrap } from './ui';

const WHO: Record<PackagesBy, string> = { trainer: 'Hocalar', gym: 'Salon' };

/** Şubede yeni paketleri kimin gireceği. `exceptions`: şube ayarından farklı olan hocaların adları. */
export function BranchPackagesCard({ gymId, value, exceptions }: { gymId: string; value: PackagesBy; exceptions: string[] }) {
  const set = useSetPackagesBy(gymId);
  return (
    <Card>
      <Txt bold>Paketleri kim girer?</Txt>
      <Choice value={value} labels={WHO} pending={set.isPending} onChange={(by) => set.mutate({ by }, { onError: showError })} />
      <Txt muted size={14}>
        {value === 'gym'
          ? 'Yeni paketleri yalnızca siz eklersiniz, üyenin sayfasından. Hoca kalan hakkı ve ödeme durumunu görür, ücreti görmez.'
          : 'Her hoca kendi öğrencisinin paketini ekler. Siz görürsünüz, değiştiremezsiniz.'}{' '}
        Var olan paketler kim eklediyse onda kalır.
      </Txt>
      {exceptions.length > 0 ? (
        <Txt size={14}>
          {value === 'gym' ? 'Kendi paketini giren' : 'Paketini salonun girdiği'}: {exceptions.join(', ')}
        </Txt>
      ) : null}
    </Card>
  );
}

/** Tek hoca için şube ayarından farklı seçim. */
export function TrainerPackagesCard({
  gymId,
  trainerId,
  value,
  branch,
}: {
  gymId: string;
  trainerId: string;
  value: PackagesBy;
  branch: PackagesBy;
}) {
  const set = useSetPackagesBy(gymId);
  return (
    <Card>
      <Txt bold>Bu hocanın paketlerini kim girer?</Txt>
      <Choice
        value={value}
        labels={{ trainer: 'Hoca', gym: 'Salon' }}
        pending={set.isPending}
        onChange={(by) => set.mutate({ by, trainerId }, { onError: showError })}
      />
      <Txt muted size={14}>
        {value === branch ? 'Şube ayarıyla aynı.' : `Bu hoca istisna: şubede paketleri ${branch === 'gym' ? 'salon' : 'hocalar'} girer.`}
      </Txt>
    </Card>
  );
}

function Choice({
  value,
  labels,
  pending,
  onChange,
}: {
  value: PackagesBy;
  labels: Record<PackagesBy, string>;
  pending: boolean;
  onChange: (by: PackagesBy) => void;
}) {
  return (
    <Wrap>
      {(['trainer', 'gym'] as const).map((by) => (
        <Chip
          key={by}
          label={labels[by]}
          selected={by === value}
          disabled={pending}
          onPress={() => {
            if (by !== value) onChange(by);
          }}
        />
      ))}
    </Wrap>
  );
}

/** Salonun paketindeki kalan hakları üyenin salondaki başka bir hocasına geçirir. */
export function TransferPackage({ p, from, work }: { p: Package; from: string; work: GymStudent['work'] }) {
  const transfer = useTransferPackage();
  const [open, setOpen] = useState(false);
  const amount = p.remaining + p.reserved;
  if (p.status !== 'active' || p.expired || amount <= 0) return null;
  const targets = work.filter((w) => w.relationshipId !== from && w.linked !== false);

  function confirm(w: GymStudent['work'][number]) {
    Alert.alert(
      'Paketi aktar',
      `Kalan ${amount} ders hakkının yeni hocası: ${w.trainer.displayName}.${
        p.reserved > 0 ? ` Eski hocayla planlı ${p.reserved} dersin hakkı da geçer, o dersler paketsiz kalır.` : ''
      } Yeni satış sayılmaz.`,
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Aktar',
          onPress: () =>
            transfer.mutate(
              { packageId: p.id, relationshipId: w.relationshipId },
              { onSuccess: () => setOpen(false), onError: showError },
            ),
        },
      ],
    );
  }

  return (
    <View style={{ gap: 8 }}>
      <Button
        small
        variant="secondary"
        icon={open ? undefined : 'repeat'}
        title={open ? 'Vazgeç' : 'Başka hocaya aktar'}
        loading={transfer.isPending}
        onPress={() => setOpen(!open)}
      />
      {open && targets.length > 0 ? (
        <Wrap>
          {targets.map((w) => (
            <Chip
              key={w.relationshipId}
              label={w.trainer.displayName}
              selected={false}
              disabled={transfer.isPending}
              onPress={() => confirm(w)}
            />
          ))}
        </Wrap>
      ) : null}
      {open && targets.length === 0 ? (
        <Txt muted size={14}>
          Üyenin salonda başka hocası yok. Önce yeni hoca bu üyeyi davet koduyla öğrencisi olarak eklemeli.
        </Txt>
      ) : null}
    </View>
  );
}

function showError(e: unknown) {
  Alert.alert('Hata', errorMessage(e));
}
