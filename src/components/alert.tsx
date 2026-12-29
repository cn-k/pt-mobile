import { useSyncExternalStore } from 'react';
import { type AlertButton, Modal, Platform, Pressable, ScrollView, Alert as SystemAlert, Text, View } from 'react-native';

import { Txt, useColors } from './ui';

/**
 * Onay ve bilgi pencereleri. iOS'ta sistem penceresi kullanılır. Android'in sistem penceresi uygulamanın koyu temasına
 * uymadığı için orada `AlertHost` çizer. Ekranlar `react-native`'inki yerine bu `Alert`'i kullanır.
 */
type Item = { title: string; message?: string; buttons: AlertButton[] };

let queue: Item[] = [];
const listeners = new Set<() => void>();

function update(next: Item[]) {
  queue = next;
  listeners.forEach((l) => l());
}

export const Alert = {
  alert(title: string, message?: string, buttons?: AlertButton[]) {
    if (Platform.OS === 'ios') return SystemAlert.alert(title, message, buttons);
    update([...queue, { title, message, buttons: buttons?.length ? buttons : [{ text: 'OK' }] }]);
  },
};

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Kök düzende bir kez bulunur; sıradaki pencereyi gösterir. */
export function AlertHost() {
  const c = useColors();
  const item = useSyncExternalStore(subscribe, () => queue[0], () => undefined);
  if (!item) return null;

  // Vazgeç her zaman en sonda; ikiden fazla seçenek ve uzun yazılar alt alta.
  const cancel = item.buttons.find((b) => b.style === 'cancel');
  const actions = item.buttons.filter((b) => b !== cancel);
  const stacked = item.buttons.length > 2 || item.buttons.some((b) => (b.text?.length ?? 0) > 16);
  const ordered = cancel ? (stacked ? [...actions, cancel] : [cancel, ...actions]) : actions;

  function press(button: AlertButton | undefined) {
    update(queue.slice(1));
    button?.onPress?.();
  }
  // Geri tuşu ve dışarı dokunma sadece vazgeçer; seçim gerektiren pencereyi kapatmaz.
  const dismiss = () => {
    if (cancel) press(cancel);
    else if (item.buttons.length === 1) press(item.buttons[0]);
  };

  return (
    <Modal transparent visible animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={dismiss}>
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 }}>
        <Pressable
          accessible={false}
          onPress={dismiss}
          style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(0, 0, 0, 0.6)' }}
        />
        <View
          accessibilityViewIsModal
          style={{
            width: '100%',
            maxWidth: 360,
            maxHeight: '80%',
            backgroundColor: c.card,
            borderColor: c.border,
            borderWidth: 1,
            borderRadius: 20,
            padding: 20,
            gap: 16,
          }}>
          <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 8 }}>
            <Txt bold size={18}>
              {item.title}
            </Txt>
            {item.message ? (
              <Txt muted style={{ lineHeight: 21 }}>
                {item.message}
              </Txt>
            ) : null}
          </ScrollView>
          <View style={{ flexDirection: stacked ? 'column' : 'row', gap: 8 }}>
            {ordered.map((b, i) => {
              const quiet = b === cancel;
              const color = quiet ? c.text : b.style === 'destructive' ? c.danger : c.primary;
              return (
                <Pressable
                  key={i}
                  accessibilityRole="button"
                  onPress={() => press(b)}
                  style={({ pressed }) => ({
                    flex: stacked ? undefined : 1,
                    minHeight: 48,
                    paddingHorizontal: 12,
                    paddingVertical: 12,
                    borderRadius: 12,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: quiet ? c.chip : b.style === 'destructive' ? c.danger + '1F' : c.primaryTint,
                    opacity: pressed ? 0.7 : 1,
                  })}>
                  <Text style={{ color, fontSize: 16, fontWeight: '600', textAlign: 'center' }}>{b.text ?? 'OK'}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </Modal>
  );
}
