import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { Keyboard, Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, ErrorText, useColors } from './ui';

/** Ekranın altında sabit duran Kaydet çubuğu; klavye açılınca klavyenin üstüne çıkar. */
export function SaveBar({ count, saving, error, onSave }: { count: number; saving: boolean; error: string | null; onSave: () => void }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const ref = useRef<ComponentRef<typeof View>>(null);
  const [overlap, setOverlap] = useState(0);

  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', (e) => {
      // Ekranın alt kenarı ile klavyenin üst kenarı arasındaki örtüşme; pencere zaten küçüldüyse sıfır çıkar.
      ref.current?.measureInWindow((_x, y, _w, h) => setOverlap(Math.max(0, y + h - e.endCoordinates.screenY)));
    });
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setOverlap(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  return (
    <View ref={ref} style={{ paddingBottom: overlap, backgroundColor: c.card, borderTopWidth: 1, borderTopColor: c.border }}>
      <View style={{ padding: 12, paddingBottom: overlap > 0 ? 12 : insets.bottom + 12, gap: 6 }}>
        {error ? <ErrorText error={error} /> : null}
        <Button
          title={count > 0 ? `Kaydet (${count} set)` : 'Kaydet'}
          icon="check"
          loading={saving}
          disabled={count === 0}
          onPress={() => {
            Keyboard.dismiss();
            onSave();
          }}
        />
      </View>
    </View>
  );
}
