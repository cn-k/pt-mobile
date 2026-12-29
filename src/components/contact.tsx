import { Linking, View } from 'react-native';

import { ActionButton, Txt } from './ui';

export const callPhone = (phone: string) => Linking.openURL(`tel:${phone.replace(/[^+0-9]/g, '')}`);
const sendMail = (email: string) => Linking.openURL(`mailto:${email}`);

type Contact = { phone?: string | null; email?: string | null };

/** Yöneticinin gördüğü kişi kartında telefon ve e-posta; telefon yoksa girilmediği yazar. */
export function ContactLines({ phone, email }: Contact) {
  return (
    <View style={{ gap: 2 }}>
      <Txt muted size={14}>
        {phone ?? 'Telefon girilmemiş'}
      </Txt>
      {email ? (
        <Txt muted size={14} numberOfLines={1}>
          {email}
        </Txt>
      ) : null}
    </View>
  );
}

/** Karttaki "Ara" ve "E-posta" düğmeleri; bir `Row` içinde kullanılır. */
export function ContactActions({ phone, email }: Contact) {
  return (
    <>
      <ActionButton icon="phone" label="Ara" disabled={!phone} onPress={() => phone && callPhone(phone)} />
      <ActionButton icon="mail" label="E-posta" disabled={!email} onPress={() => email && sendMail(email)} />
    </>
  );
}
