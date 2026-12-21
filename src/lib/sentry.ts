import * as Sentry from '@sentry/react-native';

/**
 * Canlıdaki hataları ve çökmeleri Sentry'ye bildirir. DSN gizli değildir (uygulamaya gömülür).
 * Geliştirmede kapalıdır; kişisel veri (e-posta, ad, IP) gönderilmez, istek gövdeleri ve sağlık verileri kayda girmez.
 */
const DSN =
  process.env.EXPO_PUBLIC_SENTRY_DSN ??
  'https://59f8f7c2d8f30275abe0a567423e4362@o4512168950366208.ingest.de.sentry.io/4512635844821072';

export function initSentry() {
  if (__DEV__ || !DSN) return;
  // Yerel Sentry kodu olmayan eski bir derlemeye (kod güncellemesiyle) gelindiğinde uygulama açılışta çökmesin.
  try {
    Sentry.init({
      dsn: DSN,
      sendDefaultPii: false,
      // Sağlık verisi tuttuğumuz için oturum kaydı ve ekran görüntüsü kapalı; performans izleme de gerekmiyor.
      tracesSampleRate: 0,
      attachScreenshot: false,
      attachViewHierarchy: false,
      beforeBreadcrumb: (breadcrumb) => (breadcrumb.category === 'console' ? null : breadcrumb),
    });
  } catch {
    // Sentry kapalı kalır; uygulama normal çalışır.
  }
}

export { Sentry };
