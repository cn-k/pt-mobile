import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Davet linkiyle gelip oturumu açık olmayan kişinin davet kodu. Giriş veya kayıttan sonra
 * davet ekranı bu kodla yeniden açılır, böylece kod kaybolmaz.
 *
 * Kodun kime ait olduğu girişe kadar bilinmez. Yarım bırakılan davet telefonda sonra giriş yapan başka hesaba
 * çıkmasın diye kod kısa süre saklanır; giriş ekranı da bekleyen daveti gösterir ve vazgeçilebilir.
 */
const KEY = 'pendingInviteCode';
const VALID_MS = 60 * 60 * 1000;

export function savePendingInvite(code: string) {
  return AsyncStorage.setItem(KEY, JSON.stringify({ code: code.toUpperCase(), savedAt: Date.now() }));
}

/** Bekleyen kodu silmeden okur; süresi geçmişse ya da eski biçimdeyse (tarihsiz) null döner. */
export async function readPendingInvite(): Promise<string | null> {
  const raw = await AsyncStorage.getItem(KEY);
  if (!raw) return null;
  try {
    const saved = JSON.parse(raw) as { code?: unknown; savedAt?: unknown } | null;
    if (typeof saved?.code !== 'string' || typeof saved.savedAt !== 'number') return null;
    const age = Date.now() - saved.savedAt;
    return age >= 0 && age < VALID_MS ? saved.code : null;
  } catch {
    return null;
  }
}

export function clearPendingInvite() {
  return AsyncStorage.removeItem(KEY);
}

/** Kodu okur ve siler (bir kez kullanılır). */
export async function takePendingInvite(): Promise<string | null> {
  const code = await readPendingInvite();
  await clearPendingInvite();
  return code;
}
