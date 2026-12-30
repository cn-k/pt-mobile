import Constants from 'expo-constants';
import { isRunningInExpoGo } from 'expo';
import { router } from 'expo-router';
import { Platform } from 'react-native';

import { api } from './api';
import { setProfileMode } from './profile-mode';

/**
 * Push bildirimleri. Expo Go'da uzaktan bildirim desteklenmediği için hiçbir şey yapılmaz; paket de yüklenmez
 * (yüklenince Expo Go'da uyarı verir). Uygulamanın kendi sürümünde (EAS build) cihaz sunucuya kaydedilir.
 * Bildirim adresi için EAS proje kimliği gerekir (`eas init` app.json'a `extra.eas.projectId` yazar).
 */
export const pushSupported = !isRunningInExpoGo() && Platform.OS !== 'web';

let registeredToken: string | null = null;
let handlersReady = false;
let received: (() => void) | null = null;

/** Uygulama açıkken bildirim gelince çağrılacak işlev (ör. listeleri yenilemek için). */
export function onPushReceived(listener: (() => void) | null) {
  received = listener;
}

async function notifications() {
  return import('expo-notifications');
}

/** Bildirimin ilgili ekranını açar; telefondaki bildirim ve uygulamadaki liste ortak kullanır. */
export function openNotification(data: {
  sessionId?: unknown;
  classId?: unknown;
  parqRelationshipId?: unknown;
  nutritionRelationshipId?: unknown;
}) {
  const { sessionId: id, classId, parqRelationshipId: rel, nutritionRelationshipId: nutrition } = data;
  // Birebir ders, sağlık formu ve beslenme yönetici hesabında hoca profiline aittir.
  if (typeof id === 'string' || typeof rel === 'string' || typeof nutrition === 'string') setProfileMode('trainer');
  if (typeof id === 'string') router.push({ pathname: '/session/[id]', params: { id } });
  if (typeof classId === 'string') router.push({ pathname: '/class/[id]', params: { id: classId } });
  if (typeof rel === 'string') router.push({ pathname: '/relationship/[id]/parq', params: { id: rel } });
  if (typeof nutrition === 'string') router.push({ pathname: '/relationship/[id]/nutrition', params: { id: nutrition } });
}

/** Ön planda gelen bildirimi göster; bildirime dokununca ilgili ders açılsın. */
async function setUpHandlers() {
  if (handlersReady) return;
  handlersReady = true;
  const N = await notifications();
  N.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
  const open = (response: { notification: { request: { content: { data?: Record<string, unknown> } } } } | null) => {
    const data = response?.notification.request.content.data;
    if (data) openNotification(data);
  };
  N.addNotificationResponseReceivedListener(open);
  N.addNotificationReceivedListener(() => received?.());
  // Uygulama kapalıyken bildirime dokunularak açıldıysa.
  open(await N.getLastNotificationResponseAsync());
}

/** Oturum açılınca çağrılır: izin ister, cihazın bildirim adresini alır ve sunucuya kaydeder. Hata uygulamayı durdurmaz. */
export async function registerForPush() {
  if (!pushSupported) return;
  try {
    const N = await notifications();
    await setUpHandlers();
    if (Platform.OS === 'android') {
      await N.setNotificationChannelAsync('default', { name: 'Dersler ve paketler', importance: N.AndroidImportance.HIGH });
    }
    let { status } = await N.getPermissionsAsync();
    if (status !== 'granted') status = (await N.requestPermissionsAsync()).status;
    if (status !== 'granted') return;
    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    if (!projectId) {
      console.warn('Push: EAS proje kimliği yok (eas init çalıştırılmalı), bildirim kaydı atlandı');
      return;
    }
    const { data: token } = await N.getExpoPushTokenAsync({ projectId });
    await api('/api/me/push-token', { method: 'PUT', body: { token, platform: Platform.OS } });
    registeredToken = token;
  } catch (e) {
    console.warn('Push kaydı başarısız', e);
  }
}

/** Çıkıştan önce çağrılır: bu cihaz artık bu hesaba bildirim almasın. */
export async function unregisterPush() {
  if (!registeredToken) return;
  const token = registeredToken;
  registeredToken = null;
  try {
    await api('/api/me/push-token', { method: 'DELETE', body: { token } });
  } catch {
    // Sunucuya ulaşılamazsa adres, hesap değişince ya da cihaz kaydı silinince zaten temizlenir.
  }
}
