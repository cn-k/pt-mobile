import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Alert } from '@/components/alert';
import { Avatar, Button, Card, ErrorText, Field, Row, Txt, useColors } from '@/components/ui';
import { type Relationship, useAcceptInvite, useRespondRelationship } from '@/lib/api';

/* Bağlantı kurma parçaları: davet kodunu girme ve bekleyen istekler. */

/** Hocanın verdiği davet kodunu girme kartı. `collapsed`: önce sadece "Başka bir hocaya bağlan" bağlantısı görünür. */
export function JoinWithCode({ collapsed, label = 'Başka bir hocaya bağlan' }: { collapsed?: boolean; label?: string }) {
  const accept = useAcceptInvite();
  const c = useColors();
  const [code, setCode] = useState('');
  const [open, setOpen] = useState(!collapsed);
  if (!open) {
    return (
      <Pressable hitSlop={8} onPress={() => setOpen(true)} style={{ alignSelf: 'center', paddingVertical: 8 }}>
        <Txt size={14} color={c.primary}>
          {label}
        </Txt>
      </Pressable>
    );
  }
  return (
    <Card>
      <Txt bold>Hocanın davet kodunu gir</Txt>
      <Txt muted size={13}>
        Hocandan 6 haneli davet kodunu iste ve buraya yaz.
      </Txt>
      <Field
        value={code}
        onChangeText={(t) => setCode(t.toUpperCase())}
        placeholder="ABC123"
        autoCapitalize="characters"
        maxLength={6}
      />
      <ErrorText error={accept.error} />
      <Button
        title="Kodu kullan"
        disabled={code.trim().length !== 6}
        loading={accept.isPending}
        onPress={() =>
          accept.mutate(code.trim(), {
            onSuccess: (r) => {
              setCode('');
              if (collapsed) setOpen(false);
              Alert.alert('Hoca eklendi', `${r.trainer.displayName} artık hocanız.`);
            },
          })
        }
      />
      {collapsed ? (
        <Pressable
          hitSlop={8}
          onPress={() => {
            setCode('');
            accept.reset();
            setOpen(false);
          }}
          style={{ alignSelf: 'center', paddingVertical: 4 }}>
          <Txt size={14} color={c.primary}>
            Vazgeç
          </Txt>
        </Pressable>
      ) : null}
    </Card>
  );
}

/** Bekleyen bağlantı isteği: gelen istekte Kabul et / Reddet, gidende bekleme notu. */
export function PendingItem({ r }: { r: Relationship }) {
  const respond = useRespondRelationship();
  const person = r.myRole === 'trainer' ? r.student : r.trainer;
  const roleText = r.myRole === 'trainer' ? 'öğrenciniz olmak' : 'hocanız olmak';
  return (
    <Card>
      <Row style={{ gap: 12 }}>
        <Avatar name={person.displayName} size={40} />
        <Txt bold style={{ flex: 1 }}>
          {person.displayName}
        </Txt>
      </Row>
      {r.canRespond ? (
        <>
          <Txt muted size={13}>
            {r.myRole === 'trainer' ? 'Size öğrenci olarak bağlanmak istiyor.' : `Sizi öğrencisi olarak eklemek istiyor.`}
          </Txt>
          <ErrorText error={respond.error} />
          <Row>
            <View style={{ flex: 1 }}>
              <Button small variant="success" icon="check" title="Kabul et" onPress={() => respond.mutate({ id: r.id, accept: true })} />
            </View>
            <View style={{ flex: 1 }}>
              <Button small variant="secondary" icon="xmark" title="Reddet" onPress={() => respond.mutate({ id: r.id, accept: false })} />
            </View>
          </Row>
        </>
      ) : (
        <Txt muted size={13}>
          {`İsteğiniz gönderildi (${roleText} için). Yanıt bekleniyor.`}
        </Txt>
      )}
    </Card>
  );
}
