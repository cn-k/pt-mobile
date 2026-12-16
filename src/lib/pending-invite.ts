import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Davet linkiyle gelip oturumu açık olmayan kişinin davet kodu. Giriş veya kayıttan sonra
 * davet ekranı bu kodla yeniden açılır, böylece kod kaybolmaz.
 */
const KEY = 'pendingInviteCode';

export function savePendingInvite(code: string) {
  return AsyncStorage.setItem(KEY, code.toUpperCase());
}

/** Kodu okur ve siler (bir kez kullanılır). */
export async function takePendingInvite(): Promise<string | null> {
  const code = await AsyncStorage.getItem(KEY);
  if (code) await AsyncStorage.removeItem(KEY);
  return code;
}
