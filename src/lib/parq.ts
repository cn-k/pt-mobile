/**
 * 2020 PAR-Q+ (Physical Activity Readiness Questionnaire for Everyone), © PAR-Q+ Collaboration.
 * Metin, NASM bitirme ödevindeki Türkçe çeviriden alındı; yazım hataları düzeltildi, İngilizce kalan yerler çevrildi.
 * Yayından önce resmî formla karşılaştırılmalı: anket değiştirilmeden kullanılmalıdır. Sunucu sadece anahtarları bilir.
 */
export const PARQ_INTRO =
  'Düzenli fiziksel aktivitenin sağlık faydaları açıktır ve aktiviteye katılmak çoğu kişi için güvenlidir. Bu anket, daha aktif olmadan önce ' +
  'bir doktora ya da egzersiz uzmanına başvurman gerekip gerekmediğini gösterir. Soruları dikkatle okuyup dürüstçe yanıtla.';

export type ParqQuestion = { key: string; text: string; detail?: string };

export const PARQ_GENERAL: ParqQuestion[] = [
  { key: 'g1', text: 'Doktorunuz kalbinizde bir sorun olduğunu VEYA yüksek tansiyonunuz olduğunu hiç söyledi mi?' },
  { key: 'g2', text: 'Dinlenirken, günlük aktiviteler sırasında YA DA fiziksel aktivite sırasında göğsünüzde ağrı hisseder misiniz?' },
  {
    key: 'g3',
    text:
      'Baş dönmesine bağlı dengenizi yitirir misiniz YA DA son 12 ay içerisinde bilincinizi yitirdiniz mi? ' +
      '(Baş dönmesi aşırı hızlı solunuma, yoğun egzersiz dahil, bağlıysa HAYIR işaretleyin.)',
  },
  { key: 'g4', text: 'Başka bir kronik durum tanısı aldınız mı (kalp veya tansiyon dışında)?', detail: 'Lütfen belirtin' },
  { key: 'g5', text: 'Kronik bir sağlık durumuna yönelik halen bir ilaç kullanıyor musunuz?', detail: 'Durumu ve ilaçları belirtin' },
  {
    key: 'g6',
    text:
      'Fiziksel aktivite artışıyla kötüleşebilecek kemik, eklem ya da yumuşak doku problemi şu anda var mı (ya da son 12 ay içinde oldu mu)? ' +
      '(Geçmişte olan ama bugün hareket kabiliyetinizi etkilemeyen bir durumsa HAYIR işaretleyin.)',
    detail: 'Lütfen belirtin',
  },
  { key: 'g7', text: 'Doktorunuz fiziksel aktiviteyi sadece gözetim altında yapabileceğinizi söyledi mi?' },
];

/** Genel sorulardan biri "evet" ise sorulan hastalık grupları. */
export const PARQ_FOLLOW_UPS: (ParqQuestion & { questions: ParqQuestion[] })[] = [
  {
    key: 'f1',
    text: 'Artrit, osteoporoz ya da bel probleminiz var mı?',
    questions: [
      {
        key: '1a',
        text: 'Durumunuzu doktorun önerdiği ilaç ve tedavilerle kontrol altında tutmakta zorlanıyor musunuz? (Şu an tedavi ya da ilaç yoksa HAYIR.)',
      },
      {
        key: '1b',
        text:
          'Ağrılı eklem problemi, osteoporoz ya da kansere bağlı kırık, omurlarda kayma (spondilolistezis) ve/veya ' +
          'spondiloliz / pars defekti (omurganın arkasındaki kemik kısımda çatlak) var mı?',
      },
      { key: '1c', text: '3 aydan uzun süre steroid kullandınız mı ya da iğne yaptırdınız mı?' },
    ],
  },
  {
    key: 'f2',
    text: 'Şu an herhangi bir tür kanser hastalığınız var mı?',
    questions: [
      { key: '2a', text: 'Tanınız şunlardan biri mi: akciğer/bronş, multipl miyelom (plazma hücresi kanseri), baş ve/veya boyun?' },
      { key: '2b', text: 'Şu anda kanser tedavisi (kemoterapi ya da radyoterapi gibi) görüyor musunuz?' },
    ],
  },
  {
    key: 'f3',
    text: 'Herhangi bir kardiyovasküler sorununuz var mı?',
    questions: [
      {
        key: '3a',
        text: 'İlaç veya doktorun önerdiği tedaviye rağmen durumunuzu kontrol altında tutmakta zorlanıyor musunuz? (Tedavi ya da ilaç yoksa HAYIR.)',
      },
      { key: '3b', text: 'Tıbbi ilgi gerektiren bir kalp atım düzensizliği (ör. atriyal fibrilasyon, erken ventriküler kasılma) var mı?' },
      { key: '3c', text: 'Kronik kalp yetersizliği var mı?' },
      { key: '3d', text: 'Koroner arter hastalığınız var ve son 2 ay içinde fiziksel aktiviteye katılmadınız mı?' },
    ],
  },
  {
    key: 'f4',
    text: 'Şu dönemde yüksek tansiyonunuz var mı?',
    questions: [
      {
        key: '4a',
        text: 'İlaç veya doktorun önerdiği tedavilerle durumunuzu kontrol altına almakta zorlanıyor musunuz? (İlaç ya da tedavi yoksa HAYIR.)',
      },
      { key: '4b', text: 'Dinlenik tansiyonunuz ilaçla ya da ilaçsız 160/90 mmHg üzerinde mi? (Bilmiyorsanız EVET.)' },
    ],
  },
  {
    key: 'f5',
    text: 'Metabolik bir hastalığınız (Tip 1 veya Tip 2 diyabet, prediyabet) var mı?',
    questions: [
      { key: '5a', text: 'Beslenme, ilaç ve diğer hekim önerilerine rağmen kan şekerinizi kontrol altında tutmakta zorlanıyor musunuz?' },
      {
        key: '5b',
        text:
          'Egzersiz ya da günlük aktiviteler sırasında sık sık hipoglisemi sorunu yaşar mısınız? (Belirtiler: baş dönmesi, huzursuzluk, ' +
          'titreme, anormal terleme, uyku hali, zihin karışıklığı, konuşma güçlüğü, halsizlik.)',
      },
      {
        key: '5c',
        text: 'Kalp ve damar hastalığı ya da gözleriniz, böbrekleriniz veya ayak parmaklarınızdaki his gibi diyabet komplikasyonları var mı?',
      },
      { key: '5d', text: 'Gebelik diyabeti, böbrek ya da karaciğer sorunu gibi başka bir sorununuz var mı?' },
      { key: '5e', text: 'Yakın gelecekte sizin için yüksek olabilecek yoğunlukta egzersiz yapmayı planlıyor musunuz?' },
    ],
  },
  {
    key: 'f6',
    text: 'Zihinsel veya psikolojik bir probleminiz (psikoz, demans, yeme bozukluğu, depresyon vb.) var mı?',
    questions: [
      {
        key: '6a',
        text: 'İlaç ya da doktorun önerdiği tedavilere rağmen durumunuzu kontrol etmekte zorlanıyor musunuz? (İlaç ya da tedavi yoksa HAYIR.)',
      },
      { key: '6b', text: 'Down sendromu ve sırtı ve kasları etkileyen sinir problemleri var mı?' },
    ],
  },
  {
    key: 'f7',
    text: 'Pulmoner bir probleminiz (kronik obstrüktif akciğer hastalığı, astım, yüksek pulmoner tansiyon) var mı?',
    questions: [
      {
        key: '7a',
        text: 'İlaç ya da doktorun önerdiği tedavilere rağmen kontrol etmekte zorlanıyor musunuz? (Tedavi ya da ilaç yoksa HAYIR.)',
      },
      {
        key: '7b',
        text:
          'Doktorunuz dinlenme ya da egzersiz sırasında kan oksijeninizin düşük olduğunu ve/veya oksijen tedavisi almanız gerektiğini söyledi mi?',
      },
      {
        key: '7c',
        text:
          'Astımlıysanız: göğüste sıkışma, hırıltı, nefes darlığı, sürekli öksürük (haftada 2 günden fazla) şikayetiniz var mı ya da ' +
          'geçen hafta acil ilacınızı ikiden fazla kullandınız mı?',
      },
      { key: '7d', text: 'Doktorunuz akciğer damarlarınızda yüksek kan basıncı olduğunu hiç söyledi mi?' },
    ],
  },
  {
    key: 'f8',
    text: 'Omurilik yaralanması (parapleji, tetrapleji gibi) var mı?',
    questions: [
      {
        key: '8a',
        text: 'İlaç veya doktorun önerdiği tedavilere rağmen durumu kontrol etmekte zorlanıyor musunuz? (Tedavi ya da ilaç yoksa HAYIR.)',
      },
      { key: '8b', text: 'Baş dönmesi, sersemlik ya da bayılmaya neden olacak kadar düşük tansiyon yaşar mısınız?' },
      { key: '8c', text: 'Doktorunuz ani kan basıncı yükselmeleri (otonom disrefleksi) yaşadığınızı söyledi mi?' },
    ],
  },
  {
    key: 'f9',
    text: 'İnme geçirdiniz mi? (Geçici iskemik atak veya serebrovasküler olay dahil.)',
    questions: [
      {
        key: '9a',
        text: 'İlaç veya doktorun önerdiği tedavilere rağmen durumunuzu kontrol altına almakta zorlanıyor musunuz? (İlaç ya da tedavi yoksa HAYIR.)',
      },
      { key: '9b', text: 'Yürüyüşünüzde ya da hareketliliğinizde bir kayıp var mı?' },
      { key: '9c', text: 'Son 6 ay içinde bir inme veya kas kaybı yaşadınız mı?' },
    ],
  },
  {
    key: 'f10',
    text: 'Yukarıda listelenmeyen bir tıbbi durumunuz ya da birden fazla durumunuz var mı?',
    questions: [
      {
        key: '10a',
        text:
          'Son 12 ayda bir kafa yaralanmasına bağlı bilincinizi yitirdiniz ya da bayıldınız mı YA DA son 12 ayda beyin sarsıntısı tanısı aldınız mı?',
      },
      { key: '10b', text: 'Liste dışında bir tıbbi durumunuz (epilepsi, nörolojik durum, böbrek problemi gibi) var mı?' },
      { key: '10c', text: 'Şu an iki veya daha fazla tıbbi durumla mı yaşıyorsunuz?' },
    ],
  },
];

export const PARQ_POSTPONE = [
  'Soğuk algınlığı ya da yüksek ateş gibi geçici bir rahatsızlığın varsa iyileşmeyi bekle.',
  'Hamileysen doktorunla ya da yetkin bir egzersiz uzmanıyla görüş.',
  'Sağlık durumun değişirse devam etmeden önce doktorunla ya da yetkin bir egzersiz uzmanıyla görüş.',
];

export const PARQ_DECLARATION =
  'Bu anketi anladım ve yanıtladım. Fiziksel aktiviteye uygunluk onayının formun tamamlanmasından itibaren 12 ay geçerli olduğunu ve ' +
  'durumum değiştiğinde geçersiz olacağını biliyorum. Bu formun bir nüshasının kayıt için saklanmasını kabul ediyorum.';
