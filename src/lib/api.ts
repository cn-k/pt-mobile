import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';

import { config } from './config';
import { APP_VERSION, markUpgradeRequired } from './upgrade';
import type { Gender } from './profile';

// ---- Backend'in döndürdüğü tipler ----

/** `email`: sadece bağlantı listesinde ve bağlantı aktifken ya da bekliyorken dolu. */
export type UserRef = {
  id: string;
  displayName: string;
  email?: string | null;
};
/**
 * `isTrainer`: hoca ekranlarını görme tercihi (kayıtta sorulur, Profil'den değişir). Yetki değildir.
 * `acceptsEmailRequests`: başkaları e-posta adresimle bana bağlantı isteği gönderebilir mi (varsayılan kapalı).
 */
export type Me = {
  id: string;
  email: string | null;
  displayName: string;
  isTrainer: boolean;
  acceptsEmailRequests: boolean;
  /** "YYYY-MM-DD" */
  birthDate: string | null;
  gender: Gender | null;
  phone: string | null;
  /** Boyun tek yeri; sağlık verisi rızası gerekir. Eski sunucuda yoktur. */
  heightCm?: number | null;
  /** Onaylanan gizlilik metni sürümü; `PRIVACY_VERSION`'dan farklıysa yeniden onay istenir. */
  privacyAcceptedVersion: string | null;
  /** Vücut ölçümleri için açık rıza. */
  healthDataConsent: boolean;
  /** E-posta adresi doğrulandı mı (Firebase). */
  emailVerified: boolean;
  /** Hoca: atanmış programı olan öğrencilerin derslerine sıradaki antrenman dersten ~24 saat önce otomatik eklensin mi; eski sunucuda yoktur. */
  autoWorkout?: boolean;
  /** Üye olunan salonların yeni ders duyuruları telefona gelsin mi; eski sunucuda yoktur. */
  gymAnnouncements?: boolean;
};

/** Bildirim listesinin satırı; dokununca açılacak yer en fazla bir kimlikle belirtilir. */
export type AppNotification = {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
  sessionId: string | null;
  classId: string | null;
  parqRelationshipId: string | null;
  /** Beslenme hedefi; eski sunucuda yoktur. */
  nutritionRelationshipId?: string | null;
};

export type GymRole = 'manager' | 'trainer' | 'student';

/** Bağlı olduğum salon (şube). `roles`: oradaki rollerim, birden fazla olabilir. */
export type Gym = {
  id: string;
  name: string;
  organizationName: string | null;
  roles: GymRole[];
  /** Eski sunucuda yoktur. */
  address?: string | null;
  phone?: string | null;
  /** Kurumun yöneticisiyim: şube açar, kapatır ve yönetici eklerim. Eski sunucuda yoktur. */
  admin?: boolean;
};

export type ClosedGym = { id: string; name: string; closedAt: string };

/** admin: kurum yöneticisi. gyms: yönettiği açık şubeler. */
export type GymManager = {
  user: UserRef;
  phone: string | null;
  email: string | null;
  admin: boolean;
  gyms: { id: string; name: string }[];
};
export type GymManagers = { managers: GymManager[]; branches: { id: string; name: string }[] };

export type GymInfo = { name: string; phone: string; address: string };


/** Yönetici ve hocanın gördüğü salon ayrıntısı. `students` sadece yöneticiye dolu gelir. */
/** Yeni paketi kim ekler ve yönetir. */
export type PackagesBy = 'trainer' | 'gym';

export type GymDetail = {
  gym: Gym;
  trainers: UserRef[];
  studentCount: number;
  students: UserRef[];
  studentCode: string | null;
  /** Aynı kurumda yönettiğim şubeler, bu şube dahil; hocaya boş gelir. */
  branches: { id: string; name: string }[];
  /** Yönettiğim diğer şubelerde olup burada olmayan hocalar; hocaya boş gelir. */
  otherTrainers: UserRef[];
  /** Eski sunucuda paket alanları yoktur. */
  packagesBy?: PackagesBy;
  /** Hoca kimliği -> o hocanın paketlerini kim girer; hocaya boş gelir. */
  packagesByTrainer?: Record<string, PackagesBy>;
  /** Hoca kimliği -> iletişim bilgisi; hocaya boş gelir. */
  trainerContacts?: Record<string, { phone: string | null; email: string | null }>;
};

/** Hocanın salona görünen birebir ya da ortak dersi; yönetici sadece görür. */
export type GymLesson = {
  id: string;
  gym: { id: string; name: string };
  trainer: UserRef;
  /** Yalnızca o salona görünen öğrenciler. */
  students: UserRef[];
  startsAt: string;
  endsAt: string;
  status: 'scheduled' | 'completed' | 'cancelled' | 'no_show';
};

/** Hocanın salona görünmeyen bir dersi: sadece saati. */
export type GymBusy = { trainer: UserRef; gymIds: string[]; startsAt: string; endsAt: string };

/** Şubenin üyesi; yöneticiye. `work`: salondaki hocalarla, salona görünen çalışması. */
export type GymStudent = {
  student: UserRef;
  joinedAt: string;
  /** Salona görünen son geldiği ders (birebir ya da grup). */
  lastVisitAt: string | null;
  work: {
    relationshipId: string;
    trainer: UserRef;
    /** Hiç paket yoksa null. */
    remaining: number | null;
    packages: Package[];
    packagesBy?: PackagesBy;
    /** false: çalışma bitmiş ya da salona artık bağlı değil; yalnızca salonun sattığı paketler gelir. */
    linked?: boolean;
  }[];
  /** Salondan ayrılmış, ama salonun sattığı paketi sürüyor. */
  former?: boolean;
};

/** `title`: grup dersinin adı, birebir derste null. */
export type GymVisit = {
  id: string;
  title: string | null;
  trainer: UserRef;
  startsAt: string;
  endsAt: string;
  status: 'scheduled' | 'attended' | 'no_show' | 'cancelled';
  /** Antrenmanın adı; yalnızca hoca ve öğrenciye gelir. */
  workout?: string | null;
};

/** classes: hocaya birlikte çalıştıkları salonun, öğrenciye bütün grup dersleri; salon yoksa null. */
export type RelationshipVisits = { lessons: GymVisit[]; classes: GymVisit[] | null };

/** Bir ayın sayıları; yalnızca yapılmış ve salona görünen dersler. `classSeats` / `classCapacity`: grup dersi doluluğu. */
export type GymCounts = {
  lessons: number;
  classes: number;
  cancelled: number;
  noShow: number;
  classSeats: number;
  classCapacity: number;
};

/** Şubenin aylık sayıları; `trainers` şu anki hocalar, ada göre. */
export type GymStats = {
  /** "YYYY-MM" */
  month: string;
  total: GymCounts;
  newMembers: number;
  trainers: { trainer: UserRef; counts: GymCounts }[];
};

/** student: salonda kaydı kalmamış eski üyede null. */
/** gymId: üyenin sayfasının açılacağı şube; şube kapalıysa null. */
export type ReportPerson = { student: UserRef | null; gymId: string | null; trainer: string; amount: number | null };

/** Bir ayın raporu; alanların kuralları sunucuda `GymReportService`. */
export type GymReport = {
  month: string;
  money: {
    collected: number;
    collectedPackages: number;
    soldPackages: number;
    soldAmount: number;
    unpaidAmount: number;
    unpaid: ReportPerson[];
    withoutPrice: number;
    trainerPackages: number;
    trainerAmount: number;
  };
  credits: { sold: number; used: number; burned: number };
  renewals: { ended: number; renewed: number; waiting: ReportPerson[]; lost: ReportPerson[] };
  lessons: GymCounts;
  members: { new: number; attending: number };
  /** gymId: hocanın sayfasının açılacağı şube; artık salonda değilse null. */
  trainers: { trainer: UserRef; gymId: string | null; counts: GymCounts; collected: number; ended: number; renewed: number }[];
  /** Bugünün durumu; yalnızca içinde bulunulan ayda gelir. */
  today: { members: number; openPackages: number; remainingCredits: number; lowCredits: number } | null;
};

/** Yöneticinin öğrenci sayfası; ölçüm, sağlık formu ve antrenman sunucudan hiç gelmez. */
export type GymStudentDetail = {
  student: GymStudent;
  phone: string | null;
  /** Eski sunucuda yoktur. */
  email?: string | null;
  attendedThisMonth: number;
  attended: number;
  noShow: number;
  lessons: GymVisit[];
  classes: GymVisit[];
};

export type GymInvite = { code: string; expiresAt: string | null };

/** Salonun kontenjanlı grup dersi; üyeler kendileri katılır, paketten hak düşmez. */
export type GymClass = {
  id: string;
  title: string;
  description: string | null;
  gym: { id: string; name: string };
  trainer: UserRef;
  startsAt: string;
  endsAt: string;
  status: 'scheduled' | 'completed' | 'cancelled';
  /** İptal edenin yazdığı neden; eski sunucuda yoktur. */
  cancelReason?: string | null;
  capacity: number;
  enrolled: number;
  /** Benim katılımım; katılmıyorsam null. */
  myStatus: 'confirmed' | 'attended' | 'no_show' | null;
  isTrainer: boolean;
  canJoin: boolean;
  canLeave: boolean;
  /** Dersin hocası ya da salon yöneticisi. */
  canManage: boolean;
  canCancel: boolean;
  canMarkAttendance: boolean;
  /** Her hafta tekrarlayan bir serinin dersi. */
  repeats: boolean;
  canEdit: boolean;
  /** Üyeyi elle ekleme ve çıkarma; ders bitene kadar. */
  canEditParticipants: boolean;
  /** Sadece ekleme yanıtında: hocanın başka dersi olduğu için eklenmeyen haftalar. */
  skipped?: string[];
  /** Sadece `canManage` ise dolu. */
  participants: { userId: string; displayName: string; status: 'confirmed' | 'attended' | 'no_show' }[];
};

/** Tekrarlayan derste değişikliğin kapsamı. */
export type ClassScope = 'one' | 'following';

/** Bir bağlantının ders metrikleri (mevcut derslerden hesaplanır). */
export type RelationshipMetrics = {
  completedTotal: number;
  completedThisMonth: number;
  noShowTotal: number;
  lateCancelTotal: number;
  /** 0..1; hiç ders yoksa null */
  attendanceRate: number | null;
  weeklyAverage: number;
  firstSessionAt: string | null;
  lastSessionAt: string | null;
};

/** Hocanın özeti. Satılan paketler ve yapılan dersler döneme göre; kalan hak ve azalanlar bugünün durumu. */
export type TrainerSummary = {
  packagesSold: number;
  revenue: number;
  packagesWithoutPrice: number;
  lessonsCompleted: number;
  creditsUsed: number;
  activeStudents: number;
  remainingCredits: number;
  lowCreditStudents: {
    relationshipId: string;
    studentId: string;
    displayName: string;
    remaining: number;
  }[];
};

/** Karşı tarafın profili; sadece aktif bağlantıda alınabilir. */
export type ContactProfile = {
  id: string;
  displayName: string;
  email: string | null;
  birthDate: string | null;
  gender: Gender | null;
  phone: string | null;
  /** Yalnızca hocaya, öğrencisinin boyu; eski sunucuda yoktur. */
  heightCm?: number | null;
};

export type Relationship = {
  id: string;
  trainer: UserRef;
  student: UserRef;
  myRole: 'trainer' | 'student';
  status: 'pending' | 'active' | 'rejected' | 'ended';
  initiatedByMe: boolean;
  canRespond: boolean;
  createdAt: string;
  startedAt: string | null;
  endedAt: string | null;
  /** Kullanılabilir paket hakkı; hiç paket yoksa null. */
  creditsRemaining: number | null;
  /** Hoca paket kullanıyor; eski sunucuda yoktur. */
  trainerUsesPackages?: boolean;
  /** Hocanın bu öğrenciye atadığı program; yoksa veya arşivlendiyse null. */
  /** Atanmış programın adı ve gün adları; öğrenci sadece çalışma sürerken görür. */
  assignedProgram: { id: string; name: string; dayNames: string[] } | null;
  /** Hoca programın ayrıntılarını öğrenciye gösteriyor mu. */
  programShared: boolean;
  /** Hoca, öğrencinin kendi dolu/boş saatlerini görmesine izin veriyor mu; eski sunucuda yoktur. */
  calendarShared?: boolean;
  /** Hoca, ölçümlerdeki hesaplanan değerleri ve renkli aralıkları öğrencinin de görmesine izin veriyor mu; eski sunucuda yoktur. */
  measurementEvalShared?: boolean;
  /** Öğrenci kendi eklediği antrenmanları bu hocaya gösteriyor mu; öğrenci değiştirir, eski sunucuda yoktur. */
  personalShared?: boolean;
  /** Ölçüm ekleme izni sunucudan gelir; eski sunucuda bu alan yoktur. */
  canAddMeasurement?: boolean;
  /** Hocaya: öğrencinin henüz görmediği bir sağlık formu var. */
  parqReviewNeeded?: boolean;
  /** Hocaya: öğrenci sağlık formunu henüz hiç doldurmamış; eski sunucuda yoktur. */
  parqMissing?: boolean;
  /** Hocaya: öğrenci sağlık verileri için açık rıza verdi mi; eski sunucuda yoktur. */
  studentHealthConsent?: boolean | null;
  setPermission?: SetPermission;
  /** Hocaya: öğrencinin set girdiği, henüz bakılmamış dersler; en yenisi ilk. */
  unseenWorkoutSessionIds?: string[];
  /** Dersler, paket ve ücret bu salonun yönetimine görünür; görünmüyorsa null. */
  gym?: { id: string; name: string } | null;
  /** Hocaya: "Özel öğrencim" seçili, hiçbir salona görünmez. */
  gymPrivate?: boolean;
  /** Hocaya: öğrenciyle ortak salonları. */
  sharedGyms?: { id: string; name: string }[];
};

/** Hakkı bitmiş, ya da hocası paket kullandığı halde hiç paketi olmayan öğrenci. */
export const lacksCredit = (r: Relationship) =>
  r.creditsRemaining === 0 || (r.creditsRemaining === null && !!r.trainerUsesPackages);

/** Öğrencinin set girme yetkisi; 'notify': girer, hocaya haber verilir. */
export type SetPermission = 'allow' | 'notify' | 'deny';

export type Invite = { code: string; link: string; expiresAt: string };

export type LocationType = 'gym' | 'online' | 'other';

export type Session = {
  id: string;
  seriesId: string | null;
  startsAt: string;
  endsAt: string;
  status: 'requested' | 'scheduled' | 'completed' | 'cancelled' | 'rejected' | 'no_show';
  location: { type: LocationType; text: string | null };
  trainer: UserRef;
  students: UserRef[];
  myRole: 'trainer' | 'student';
  requestedByMe: boolean;
  canRespond: boolean;
  /** Onaylı derste onay bekleyen yeni saat; eski sunucuda bu alanlar yoktur. */
  proposedStartsAt?: string | null;
  proposedEndsAt?: string | null;
  proposedByMe?: boolean;
  canReschedule?: boolean;
  canRespondReschedule?: boolean;
  isSeriesRequest: boolean;
  relationshipId: string | null;
  workoutName: string | null;
  creditState: CreditState;
  /** Öğrenci şimdi iptal ederse hakkı yanar mı? */
  lateCancelBurnsCredit: boolean;
  canMarkAttendance: boolean;
  /** Grup dersi alanları; eski sunucuda yoktur. */
  isGroup?: boolean;
  /** Hocaya tüm katılımcılar, öğrenciye sadece kendisi. */
  participants?: Participant[];
  /** Öğrenci için: gruptan ayrıldıysa kimin çıkardığı. */
  leftBy?: 'trainer' | 'self' | null;
};

export type Participant = {
  userId: string;
  displayName: string;
  relationshipId: string | null;
  status: 'invited' | 'confirmed' | 'attended' | 'no_show' | 'cancelled';
  creditState: CreditState;
  /** Gruptan ayrılan için kimin çıkardığı; eski sunucuda yoktur. */
  leftBy?: 'trainer' | 'self' | null;
};

export type CreditState = 'none' | 'reserved' | 'consumed' | 'burned';

export type CreditPolicy = {
  cancelWindowHours: number;
  lateCancelBurns: boolean;
  noShowBurns: boolean;
};

export type Package = {
  id: string;
  totalCredits: number;
  adjustments: number;
  reserved: number;
  consumed: number;
  burned: number;
  remaining: number;
  expiresOn: string | null;
  expired: boolean;
  status: 'active' | 'closed';
  price: number | null;
  note: string | null;
  /** Eski sunucuda bu alan yoktur. */
  paid?: boolean;
  /** Ödemenin alındığı gün (YYYY-MM-DD); tahsilat raporda bu aya yazılır. Eski sunucuda yoktur. */
  paidOn?: string | null;
  /** Hakları biten pakette son hareketin günü; eski sunucuda yoktur. */
  finishedOn?: string | null;
  createdAt: string;
  closedAt: string | null;
  /** Paketi satan ve yöneten salon; hoca eklediyse null. Salonun paketinde ücret ve not hocaya gelmez. */
  gym?: { id: string; name: string } | null;
  /** Başka hocadan aktarılmış haklar; ücreti ilk pakettedir. */
  transferred?: boolean;
  /** Kalan hakları başka hocaya geçtiği için kapanmış. */
  moved?: boolean;
};

export type LedgerEntry = {
  id: string;
  packageId: string;
  /** paid/unpaid: ödeme işareti konuldu/kaldırıldı, hakka etkisi yoktur. */
  kind: 'reserve' | 'consume' | 'release' | 'burn' | 'adjust' | 'paid' | 'unpaid';
  amount: number;
  note: string | null;
  sessionId: string | null;
  sessionStartsAt: string | null;
  createdAt: string;
  /** Ödemeyi ya da düzeltmeyi yapan kişi; yalnızca paketi yönetene gelir. */
  actor?: string | null;
};

export type CreditSummary = {
  relationshipId: string;
  myRole: 'trainer' | 'student';
  policy: CreditPolicy;
  remaining: number;
  reserved: number;
  uncoveredUpcoming: number;
  uncoveredPast: number;
  packages: Package[];
  history: LedgerEntry[];
  /** Sadece hocaya: hakka işlenmemiş, son 30 günde yapılmış dersler (kullanılabilir hak varsa). */
  uncoveredPastLessons?: { sessionId: string; startsAt: string }[];
  /** Yeni paketi bu salon ekler; hoca ekliyorsa null. */
  packagesBy?: { id: string; name: string } | null;
};

export type MeasureType = 'weight_reps' | 'reps' | 'time';

export type Exercise = {
  id: string;
  name: string;
  muscleGroup: string | null;
  /** Programda ve derste o satırda geçerli tür. */
  measureType: MeasureType;
  /** Egzersizin kendi türü; eski sunucuda yoktur. */
  defaultMeasureType?: MeasureType;
  custom: boolean;
  /** Set girerken ağırlık alanı var mı; eski sunucuda yoktur. */
  takesWeight?: boolean;
  /** Eski sunucuda etiket alanları yoktur. */
  tagIds?: string[];
  /** Hazır gelen, kaldırılamayan etiketler. */
  fixedTagIds?: string[];
};

export type TagCategory = 'movement' | 'region' | 'chain';

/** category: hocanın kendi etiketinde null. */
export type Tag = { id: string; name: string; category: TagCategory | null; custom: boolean };

export type ProgramSummary = {
  id: string;
  name: string;
  days: { id: string; name: string; exerciseCount: number }[];
  updatedAt: string;
};

export type ProgramExercise = {
  id: string;
  exercise: Exercise;
  position: number;
  sets: number;
  targetReps: number | null;
  targetWeightKg: number | null;
  targetSeconds: number | null;
  notes: string | null;
};

export type Program = {
  id: string;
  name: string;
  notes: string | null;
  days: {
    id: string;
    name: string;
    position: number;
    exercises: ProgramExercise[];
  }[];
  updatedAt: string;
};

/** Öğrenciye atanmış bir program; `endedAt` null ise güncel olan. */
export type ProgramAssignment = {
  id: string;
  name: string;
  dayNames: string[];
  assignedAt: string;
  endedAt: string | null;
};

export type ProgramInput = {
  name: string;
  notes?: string;
  days: {
    /** Düzenlenen programda mevcut günün kimliği; yeni günde yok. */
    id?: string;
    name: string;
    exercises: {
      exerciseId: string;
      sets: number;
      targetReps?: number;
      targetWeightKg?: number;
      targetSeconds?: number;
      measureType?: MeasureType;
      notes?: string;
    }[];
  }[];
};

export type LoggedSet = {
  setIndex: number;
  weightKg: number | null;
  reps: number | null;
  seconds: number | null;
  loggedAt: string;
  /** Sadece hocaya: seti son giren öğrenci. */
  byStudent?: boolean;
};

export type WorkoutExercise = Omit<ProgramExercise, 'position'> & {
  position: number;
  loggedSets: LoggedSet[];
  previous: { sessionStartsAt: string; sets: LoggedSet[] } | null;
};

export type Workout = {
  id: string;
  sessionId: string;
  name: string;
  /** Hoca, hiç set girilmemişken günü değiştirip antrenmanı kaldırabilir. */
  canEditPlan: boolean;
  /** Hoca, set girilmiş olsa bile derse özel egzersiz ekleyip çıkarabilir, hedefleri ve sırayı değiştirebilir. */
  canEditExercises: boolean;
  canLog: boolean;
  /** canLog false ise neden; eski sunucuda yoktur. */
  logLock?: 'status' | 'not_started' | 'denied' | 'expired' | null;
  /** Sadece hocaya: öğrencinin değiştirdiği, görülmemiş setler var. */
  studentChanged?: boolean;
  /** Antrenman programdan otomatik eklendi; hoca değiştirince kalkar. */
  autoAssigned?: boolean;
  exercises: WorkoutExercise[];
};

/** Atanmış programda sıradaki gün; sadece hocaya ve antrenmanı olmayan derste gelir. */
export type SuggestedDay = { programDayId: string; name: string; programName: string };

export type WorkoutEnvelope = { workout: Workout | null; suggestion?: SuggestedDay | null };

export type CreateSessionBody = {
  relationshipId?: string;
  /** Grup dersi: iki veya daha fazla öğrenci. */
  relationshipIds?: string[];
  startsAt: string;
  durationMinutes: number;
  location: { type: LocationType; text?: string };
  repeatWeekly: boolean;
  repeatUntil?: string;
};

export type Goal = 'lose' | 'keep' | 'gain';
export type Activity = 'low' | 'light' | 'medium' | 'high';
export type Meal = 'breakfast' | 'lunch' | 'dinner' | 'snack';

/** Değerler 100 gram içindir. `mine`: kişinin kendi yemeği ya da hazır yemekte yaptığı düzeltme (`correctionOf`). */
export type Food = {
  id: string;
  name: string;
  category: string | null;
  kcal: number;
  proteinG: number | null;
  carbG: number | null;
  fatG: number | null;
  portions: { id: string; label: string; grams: number }[];
  mine: boolean;
  correctionOf: string | null;
  source: 'usda' | 'usda_similar' | 'recipe' | 'turkomp' | 'user';
};

export type FoodInput = {
  name?: string;
  kcal: number;
  proteinG?: number;
  carbG?: number;
  fatG?: number;
  /** Güncellemede verilmezse porsiyonlar olduğu gibi kalır. */
  portions?: { label: string; grams: number }[];
};

/** Karbonhidrat girilmez; kalan kaloriden hesaplanır. */
export type TargetInput = { kcal: number; proteinG: number; fatG: number };

export type NutritionTarget = TargetInput & {
  id: string;
  carbG: number;
  setBy: 'student' | 'trainer';
  approval: 'none' | 'pending' | 'approved';
  createdAt: string;
  /** Hedef konduğundan beri kilo belirgin değiştiyse farkı (kg). */
  weightChangeKg: number | null;
};

export type Nutrition = {
  active: boolean;
  gender: Gender | null;
  birthDate: string | null;
  heightCm: number | null;
  weight: { weightKg: number; measuredOn: string; enteredByStudent: boolean } | null;
  goal: Goal | null;
  activity: Activity | null;
  /** Hedef verilmeme nedeni. */
  targetBlocked: 'minor' | 'health' | null;
  target: NutritionTarget | null;
  /** Güncel kiloyla sihirbazın önerisi. */
  suggestion: NutritionSuggestion | null;
  /** Takip edebilecek aktif hocalar. */
  trainers: { relationshipId: string; name: string }[];
  /** Takip eden hoca. */
  relationshipId: string | null;
  shareLog: boolean;
};

export type NutritionSetup = {
  goal: Goal;
  activity: Activity;
  healthRisk: boolean;
  heightCm: number;
  /** Yalnızca kişi yeni kilo girdiyse. */
  weightKg?: number;
  confirmWeight?: boolean;
  kcal?: number;
  proteinG?: number;
  fatG?: number;
  relationshipId?: string;
  shareLog?: boolean;
};

export type NutritionSuggestion = TargetInput & { restingKcal: number; maintenanceKcal: number; carbG: number; minKcal: number };

/** Değerler yenen miktar içindir. */
export type FoodLogEntry = {
  id: string;
  meal: Meal;
  /** Yemek silindiyse null. */
  foodId: string | null;
  name: string;
  grams: number;
  portionLabel: string | null;
  portionCount: number | null;
  kcal: number;
  proteinG: number | null;
  carbG: number | null;
  fatG: number | null;
};

export type NutritionTotals = { date: string; kcal: number; proteinG: number; carbG: number; fatG: number; entries: number };
export type NutritionDay = { totals: NutritionTotals; entries: FoodLogEntry[] };

/** Hocanın gördüğü. `days`: son 14 günden kayıt girilenler, en yeni üstte; öğrenci izin vermediyse boş. */
export type StudentNutrition = {
  /** Öğrenci takip yapıyor ve takip eden hoca olarak beni seçti. */
  following: boolean;
  targetBlocked: boolean;
  target: NutritionTarget | null;
  /** Hoca hedef koyup onaylayabilir mi; sunucu ayarıyla kapatılabilir. */
  canSetTarget: boolean;
  minKcal: number | null;
  shareLog: boolean;
  days: NutritionTotals[];
};

/** Gram ya da porsiyon × adet. */
export type FoodAmount = { grams: number } | { portionId: string; count: number };

// ---- İstemci ----

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code: string,
  ) {
    super(message);
  }
}

let tokenProvider: () => Promise<string | null> = async () => null;

export function setTokenProvider(fn: () => Promise<string | null>) {
  tokenProvider = fn;
}

export async function api<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const token = await tokenProvider();
  let response: Response;
  try {
    response = await fetch(`${config.apiUrl}${path}`, {
      method: options.method ?? 'GET',
      headers: {
        'Content-Type': 'application/json',
        'X-App-Version': APP_VERSION,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new ApiError(`Sunucuya ulaşılamadı (${config.apiUrl}). Backend çalışıyor mu, telefon ve bilgisayar aynı ağda mı?`, 0, 'network');
  }
  if (response.status === 426) markUpgradeRequired();
  const text = await response.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    // JSON olmayan yanıt: çoğunlukla backend eski sürümde çalışıyor ve bu adresi tanımıyor.
    if (response.ok) throw new ApiError('Sunucudan beklenmeyen bir yanıt geldi', response.status, 'invalid_response');
    throw new ApiError(
      response.status === 404
        ? 'Sunucu bu işlemi tanımıyor. Backend güncel sürümle yeniden başlatıldı mı?'
        : `Beklenmeyen hata (${response.status})`,
      response.status,
      'invalid_response',
    );
  }
  if (!response.ok) {
    throw new ApiError(data?.error?.message ?? `Beklenmeyen hata (${response.status})`, response.status, data?.error?.code ?? 'unknown');
  }
  return data as T;
}

export function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : 'Beklenmeyen bir hata oluştu';
}

// ---- Sorgular ----

const keys = {
  exercises: ['exercises'] as const,
  tags: ['tags'] as const,
  programs: ['programs'] as const,
  workout: ['workout'] as const,
  me: ['me'] as const,
  relationships: ['relationships'] as const,
  sessions: ['sessions'] as const,
  credits: ['credits'] as const,
  profiles: ['profiles'] as const,
  policy: ['policy'] as const,
  measurements: ['measurements'] as const,
  availability: ['availability'] as const,
  gyms: ['gyms'] as const,
  classes: ['classes'] as const,
  notifications: ['notifications'] as const,
  notes: ['notes'] as const,
  nutrition: ['nutrition'] as const,
  foods: ['foods'] as const,
  personal: ['personal'] as const,
};

export function useMe() {
  return useQuery({ queryKey: keys.me, queryFn: () => api<Me>('/api/me') });
}

/** Takvim ve öğrenci listesi ekrandayken bu aralıkla yenilenir (bildirimi olmayan değişiklikler için). */
const LIVE_REFETCH_MS = 30_000;

/** `profile`: yönetici hesabında seçili profil, diğerlerinde null (bütün bildirimler). */
type NotificationProfile = 'manager' | 'trainer' | null;
const profileQuery = (profile: NotificationProfile) => (profile ? `?profile=${profile}` : '');

export function useNotifications(profile: NotificationProfile) {
  return useQuery({
    queryKey: [...keys.notifications, 'list', profile],
    queryFn: () => api<AppNotification[]>(`/api/me/notifications${profileQuery(profile)}`),
    staleTime: 0,
  });
}

export function useUnreadNotifications(profile: NotificationProfile) {
  return useQuery({
    queryKey: [...keys.notifications, 'unread', profile],
    queryFn: () => api<{ count: number }>(`/api/me/notifications/unread${profileQuery(profile)}`),
    refetchInterval: LIVE_REFETCH_MS,
  });
}

/** Yalnızca sayıyı yeniler: açık listede yeni bildirimler belirgin kalsın. */
export function useMarkNotificationsRead() {
  return useInvalidating(
    ({ until, profile }: { until: string; profile: NotificationProfile }) =>
      api<void>('/api/me/notifications/read', { method: 'POST', body: { until, profile: profile ?? undefined } }),
    [[...keys.notifications, 'unread']],
  );
}

export function useRelationships() {
  return useQuery({
    queryKey: keys.relationships,
    refetchInterval: LIVE_REFETCH_MS,
    queryFn: () => api<Relationship[]>('/api/relationships'),
  });
}

/** En az bir bağlantısında (reddedilenler hariç) hoca mı? Yüklenirken `false` döner. */
export function useHasTrainerRelationship() {
  const rels = useRelationships();
  return rels.data?.some((r) => r.myRole === 'trainer' && r.status !== 'rejected') ?? false;
}

/**
 * Hoca ekranları (Programlar sekmesi, iptal ve gelmeme kuralı) kimlere görünür: hoca özelliğini açanlara
 * ve en az bir bağlantısında hoca olanlara. Rol yetkisi yine ilişkiden belirlenir, bu sadece görünürlüktür.
 */
export function useIsTrainer() {
  const me = useMe();
  const hasTrainerRelationship = useHasTrainerRelationship();
  return (me.data?.isTrainer ?? false) || hasTrainerRelationship;
}

export function useSessions(from: Date, to: Date) {
  const q = `from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}`;
  return useQuery({
    refetchInterval: LIVE_REFETCH_MS,
    queryKey: [...keys.sessions, 'range', from.toISOString(), to.toISOString()],
    queryFn: () => api<Session[]>(`/api/sessions?${q}`),
  });
}

/** Önümüzdeki 60 gün içinde benim yanıtlamam gereken ders istekleri. */
/** Hocanın yanıtlamadığı, saati geçmiş birebir istekler (son 30 gün, kapatılmayanlar). */
export function useUnansweredSessions(enabled: boolean) {
  return useQuery({
    queryKey: [...keys.sessions, 'unanswered'],
    queryFn: () => api<Session[]>('/api/sessions/unanswered'),
    enabled,
    refetchInterval: LIVE_REFETCH_MS,
  });
}

/** Yanıtsız kalan isteği listeden kaldırır; ders takvimde durur. */
export function useDismissUnanswered() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<Session[]>(`/api/sessions/${id}/dismiss-unanswered`, { method: 'POST', body: {} }),
    onSuccess: (data) => qc.setQueryData([...keys.sessions, 'unanswered'], data),
  });
}

export function usePendingSessions() {
  return useQuery({
    refetchInterval: LIVE_REFETCH_MS,
    queryKey: [...keys.sessions, 'pending'],
    queryFn: async () => {
      const from = new Date();
      const to = new Date(from.getTime() + 60 * 24 * 60 * 60 * 1000);
      const q = `from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}`;
      const all = await api<Session[]>(`/api/sessions?${q}`);
      return all.filter((s) => s.canRespond || s.canRespondReschedule);
    },
  });
}

export function useSession(id: string) {
  return useQuery({
    queryKey: [...keys.sessions, 'one', id],
    queryFn: () => api<Session>(`/api/sessions/${id}`),
  });
}

// ---- Değişiklikler ----

function useInvalidating<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>, invalidate: readonly (readonly string[])[]) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => Promise.all(invalidate.map((key) => qc.invalidateQueries({ queryKey: key }))),
  });
}

/**
 * Hesabı siler: kişisel bilgiler ve ölçümler silinir, aktif çalışmalar biter; ad soyad karşı tarafın
 * geçmiş derslerinde "(hesap silindi)" ekiyle kalır. Ardından oturum kapatılmalı.
 */
/** Gizlilik politikası ve aydınlatma metninin verilen sürümünü onaylar. */
export function useAcceptPrivacy() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (version: string) => api<Me>('/api/me/privacy-consent', { method: 'POST', body: { version } }),
    onSuccess: (me) => qc.setQueryData(keys.me, me),
  });
}

export function useSendFeedback() {
  return useMutation({
    mutationFn: (body: { message: string; appVersion?: string; platform?: string }) => api<void>('/api/feedback', { method: 'POST', body }),
  });
}

export function useDeleteAccount() {
  return useMutation({ mutationFn: () => api<void>('/api/me', { method: 'DELETE' }) });
}

export function useUpdateMe() {
  return useInvalidating(
    // birthDate ("YYYY-MM-DD"), gender, phone ve heightCm (cm) için "" alanı temizler.
    (change: {
      displayName?: string;
      isTrainer?: boolean;
      acceptsEmailRequests?: boolean;
      birthDate?: string;
      gender?: Gender | '';
      phone?: string;
      heightCm?: string;
      /** false: rızayı geri alır, ölçümler ve boy silinir. */
      healthDataConsent?: boolean;
      autoWorkout?: boolean;
      gymAnnouncements?: boolean;
    }) => api<Me>('/api/me', { method: 'PATCH', body: change }),
    [keys.me, keys.relationships, keys.sessions, keys.profiles, keys.measurements, keys.nutrition, keys.foods],
  );
}

export function useCreateInvite() {
  return useMutation({
    mutationFn: () => api<Invite>('/api/invites', { method: 'POST' }),
  });
}

/** Sunucunun davet kodu için verdiği kesin ret; ağ hatası ve bu adresi tanımayan eski sunucu sayılmaz. */
const INVITE_REJECTIONS = ['invalid_code', 'not_found', 'invite_used', 'invite_expired'];

/** Davet kodunun hocası; oturum gerekmez. `rejected`: kod kullanılamaz. Ad alınamazsa ekran adsız çalışmaya devam eder. */
export function useInvitePreview(code: string | null) {
  const query = useQuery({
    queryKey: ['invite-preview', code],
    queryFn: () => api<{ trainerName: string }>(`/public/invites/${encodeURIComponent(code ?? '')}`),
    enabled: !!code,
    retry: false,
  });
  const rejected = query.error instanceof ApiError && INVITE_REJECTIONS.includes(query.error.code) ? query.error : null;
  return { trainerName: query.data?.trainerName ?? null, rejected };
}

export function useAcceptInvite() {
  return useInvalidating(
    (code: string) =>
      api<Relationship>('/api/invites/accept', {
        method: 'POST',
        body: { code },
      }),
    [keys.relationships],
  );
}

export function useRequestRelationship() {
  return useInvalidating(
    // Yanıt her durumda aynıdır; hedef hesabın var olup olmadığı anlaşılmaz.
    (vars: { email: string; counterpartRole: 'student' }) =>
      api<{ message: string }>('/api/relationships', {
        method: 'POST',
        body: vars,
      }),
    [keys.relationships],
  );
}

export function useRespondRelationship() {
  return useInvalidating(
    (vars: { id: string; accept: boolean }) =>
      api<Relationship>(`/api/relationships/${vars.id}/respond`, {
        method: 'POST',
        body: { accept: vars.accept },
      }),
    [keys.relationships],
  );
}

/** Hoca öğrenciye program atar; `programId` null ise atamayı kaldırır. */
export function useAssignProgram(relationshipId: string) {
  return useInvalidating(
    (programId: string | null) =>
      api<Relationship>(`/api/relationships/${relationshipId}/program`, {
        method: 'PUT',
        body: { programId },
      }),
    [keys.relationships, keys.programs],
  );
}

/** Hoca, atanmış programın ayrıntılarını öğrenciye gösterir veya gizler. */
export function useSetSetPermission(relationshipId: string) {
  return useInvalidating(
    (permission: SetPermission) =>
      api<Relationship>(`/api/relationships/${relationshipId}/set-permission`, { method: 'PUT', body: { permission } }),
    [keys.relationships, keys.workout],
  );
}

export function useSetProgramSharing(relationshipId: string) {
  return useInvalidating(
    (shared: boolean) =>
      api<Relationship>(`/api/relationships/${relationshipId}/program-sharing`, {
        method: 'PUT',
        body: { shared },
      }),
    [keys.relationships, keys.programs],
  );
}

export function useSetCalendarSharing(relationshipId: string) {
  return useInvalidating(
    (shared: boolean) =>
      api<Relationship>(`/api/relationships/${relationshipId}/calendar-sharing`, {
        method: 'PUT',
        body: { shared },
      }),
    [keys.relationships],
  );
}

/** Hoca, öğrencinin hangi ortak salona görüneceğini seçer ya da onu özel öğrencisi yapar. */
export function useSetRelationshipGym(relationshipId: string) {
  return useInvalidating(
    (body: { private: boolean; gymId?: string }) =>
      api<Relationship>(`/api/relationships/${relationshipId}/gym`, { method: 'PUT', body }),
    [keys.relationships],
  );
}

/** Hoca, ölçümlerdeki hesaplanan değerleri ve renkli aralıkları öğrencinin görmesini açar veya kapatır. */
export function useSetMeasurementEvaluation(relationshipId: string) {
  return useInvalidating(
    (shared: boolean) =>
      api<Relationship>(`/api/relationships/${relationshipId}/measurement-evaluation`, {
        method: 'PUT',
        body: { shared },
      }),
    [keys.relationships],
  );
}

/** Hocanın dolu bir saat aralığı; ders ayrıntısı yoktur. */
export type BusyRange = { startsAt: string; endsAt: string };

/**
 * Hocanın bugünden itibaren dolu saatleri (en çok 60 gün). Hoca her zaman görür; öğrenci sadece hoca
 * takvimini paylaştıysa, aksi hâlde sorgu hiç yapılmaz. `ignore`: saati değiştirilen ders kendini dolu saymasın.
 */
export function useTrainerBusy(rel: Relationship | undefined, days: number, ignore?: string) {
  const allowed = !!rel && rel.status === 'active' && (rel.myRole === 'trainer' || rel.calendarShared === true);
  const from = new Date();
  from.setHours(0, 0, 0, 0);
  const to = new Date(from.getTime() + Math.min(days, 60) * 24 * 3600 * 1000);
  return useQuery({
    queryKey: [...keys.sessions, 'busy', rel?.id, from.toISOString(), to.toISOString(), ignore ?? null],
    queryFn: () =>
      api<BusyRange[]>(
        `/api/relationships/${rel!.id}/busy?from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}` +
          (ignore ? `&ignore=${ignore}` : ''),
      ),
    enabled: allowed,
    staleTime: 30_000,
  });
}

/**
 * Atanmış programın tamamı: hoca her zaman, öğrenci hoca paylaşmışsa ve çalışma sürerken.
 * `assignmentId` verilirse geçmişteki o atamanın içeriği.
 */
export function useAssignedProgram(relationshipId: string, assignmentId?: string) {
  return useQuery({
    queryKey: [...keys.programs, 'assigned', relationshipId, assignmentId ?? 'current'],
    queryFn: () =>
      api<Program>(`/api/relationships/${relationshipId}/${assignmentId ? `programs/${assignmentId}` : 'program'}`),
  });
}

export function useProgramHistory(relationshipId: string) {
  return useQuery({
    queryKey: [...keys.programs, 'history', relationshipId],
    queryFn: () => api<ProgramAssignment[]>(`/api/relationships/${relationshipId}/programs`),
  });
}

export function useEndRelationship() {
  return useInvalidating(
    (id: string) => api<Relationship>(`/api/relationships/${id}/end`, { method: 'POST' }),
    [keys.relationships, keys.sessions, keys.credits, keys.programs],
  );
}

export function useCreateSession() {
  return useInvalidating((body: CreateSessionBody) => api<Session[]>('/api/sessions', { method: 'POST', body }), [keys.sessions]);
}

export function useRespondSession() {
  return useInvalidating(
    (vars: { id: string; accept: boolean; startsAt: string }) =>
      api<Session[]>(`/api/sessions/${vars.id}/respond`, {
        method: 'POST',
        body: { accept: vars.accept, startsAt: vars.startsAt },
      }),
    [keys.sessions, keys.credits, keys.relationships],
  );
}

export function useReschedule() {
  return useInvalidating(
    (vars: { id: string; startsAt: string }) =>
      api<Session[]>(`/api/sessions/${vars.id}/reschedule`, { method: 'POST', body: { startsAt: vars.startsAt } }),
    [keys.sessions, keys.credits, keys.relationships],
  );
}

export function useRespondReschedule() {
  return useInvalidating(
    (vars: { id: string; accept: boolean; startsAt: string }) =>
      api<Session>(`/api/sessions/${vars.id}/reschedule/respond`, {
        method: 'POST',
        body: { accept: vars.accept, startsAt: vars.startsAt },
      }),
    [keys.sessions, keys.credits, keys.relationships],
  );
}

export function useWithdrawReschedule() {
  return useInvalidating(
    (vars: { id: string }) => api<Session>(`/api/sessions/${vars.id}/reschedule`, { method: 'DELETE' }),
    [keys.sessions],
  );
}

export function useCancelSession() {
  return useInvalidating(
    (vars: { id: string; scope: 'this' | 'following'; reason?: string }) =>
      api<Session[]>(`/api/sessions/${vars.id}/cancel`, {
        method: 'POST',
        body: { scope: vars.scope, reason: vars.reason },
      }),
    [keys.sessions, keys.credits, keys.relationships],
  );
}

/** Hoca grup dersine öğrenci ekler ya da ayrılanı yeniden davet eder. */
export function useAddParticipant(sessionId: string) {
  return useInvalidating(
    (relationshipId: string) =>
      api<Session>(`/api/sessions/${sessionId}/participants`, { method: 'POST', body: { relationshipId } }),
    [keys.sessions, keys.credits, keys.relationships],
  );
}

export function useRemoveParticipant(sessionId: string) {
  return useInvalidating(
    (studentId: string) => api<Session>(`/api/sessions/${sessionId}/participants/${studentId}`, { method: 'DELETE' }),
    [keys.sessions, keys.credits, keys.relationships],
  );
}

export function useAttendance() {
  return useInvalidating(
    (vars: { id: string; attended: boolean; studentId?: string }) =>
      api<Session>(`/api/sessions/${vars.id}/attendance`, {
        method: 'POST',
        body: { attended: vars.attended, studentId: vars.studentId },
      }),
    [keys.sessions, keys.credits, keys.relationships],
  );
}

// ---- Paketler ve haklar ----

export function useCounterpartProfile(relationshipId: string, enabled: boolean) {
  return useQuery({
    queryKey: [...keys.profiles, relationshipId],
    queryFn: () => api<ContactProfile>(`/api/relationships/${relationshipId}/profile`),
    enabled,
  });
}

export function useRelationshipMetrics(relationshipId: string) {
  return useQuery({
    queryKey: [...keys.sessions, 'metrics', relationshipId],
    queryFn: () => api<RelationshipMetrics>(`/api/relationships/${relationshipId}/metrics`),
  });
}

/** Hocanın öğrencisi için tuttuğu not; yalnızca hoca okuyabilir (öğrenciye 403). updatedAt: hiç not yoksa null. */
export type TrainerNote = { body: string; updatedAt: string | null };

export function useTrainerNote(relationshipId: string, enabled = true) {
  return useQuery({
    queryKey: [...keys.notes, relationshipId],
    queryFn: () => api<TrainerNote>(`/api/relationships/${relationshipId}/note`),
    enabled,
  });
}

/** Boş metin notu siler. */
export function useSaveTrainerNote(relationshipId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: string) => api<TrainerNote>(`/api/relationships/${relationshipId}/note`, { method: 'PUT', body: { body } }),
    onSuccess: (data) => qc.setQueryData([...keys.notes, relationshipId], data),
  });
}

/** Öğrencinin bu hocayla dersleri ve grup dersleri, durumlarıyla. */
export function useRelationshipVisits(relationshipId: string) {
  return useQuery({
    queryKey: [...keys.sessions, 'visits', relationshipId],
    queryFn: () => api<RelationshipVisits>(`/api/relationships/${relationshipId}/visits`),
  });
}

/** `from` verilmezse tüm zamanlar. */
export function useTrainerSummary(from: Date | null, enabled: boolean) {
  const q = from ? `?from=${encodeURIComponent(from.toISOString())}` : '';
  return useQuery({
    queryKey: [...keys.credits, 'summary', from?.toISOString() ?? 'all'],
    queryFn: () => api<TrainerSummary>(`/api/me/summary${q}`),
    enabled,
  });
}

export type ExerciseProgress = {
  exerciseId: string;
  name: string;
  measureType: 'weight_reps' | 'reps' | 'time';
  workouts: number;
  /** Pencerede egzersizin yapıldığı ilk ve son antrenmandaki en iyi değer: kg, tekrar ya da saniye. */
  first: number;
  last: number;
  best: number;
  firstEst1Rm: number | null;
  lastEst1Rm: number | null;
  lastAt: string;
};

export type TrainingProgress = {
  window: number;
  workoutsInWindow: number;
  volumeRecentKg: number;
  volumePreviousKg: number | null;
  exercises: ExerciseProgress[];
  recentWorkouts: { sessionId: string; startsAt: string; name: string; volumeKg: number; sets: number }[];
};

/** Derslerde girilen setlerden antrenman gelişimi; son `window` antrenman, önceki aynı sayıda antrenmanla karşılaştırılır. */
export function useTrainingProgress(relationshipId: string, window: number, enabled = true) {
  return useQuery({
    queryKey: [...keys.sessions, 'progress', relationshipId, window],
    queryFn: () => api<TrainingProgress>(`/api/relationships/${relationshipId}/progress?window=${window}`),
    enabled,
  });
}

export type ExerciseSessionPoint = {
  sessionId: string;
  startsAt: string;
  maxWeightKg: number;
  est1RmKg: number;
  volumeKg: number;
  maxReps: number;
  totalReps: number;
  maxSeconds: number;
  totalSeconds: number;
  sets: { weightKg: number | null; reps: number | null; seconds: number | null }[];
};

export type ExerciseSeries = {
  /** Seriye özel: aynı hareketin tekrarlı ve süreli yapılanları ayrı seridir. Eski sunucuda yoktur. */
  key?: string;
  exerciseId: string;
  name: string;
  measureType: MeasureType;
  /** Eskiden yeniye. */
  sessions: ExerciseSessionPoint[];
  tags: Pick<Tag, 'id' | 'name' | 'category'>[];
};

/** Atanmış programlardaki bir egzersiz; `key` `ExerciseSeries.key` ile aynıdır. */
export type ProgramExerciseRef = { key: string; exerciseId: string; name: string; measureType: MeasureType; current: boolean };

export type ProgressHistory = {
  weeks: number;
  /** Dönemin ilk günü (pazartesi), YYYY-MM-DD. */
  from: string;
  workouts: { sessionId: string; startsAt: string; volumeKg: number; sets: number }[];
  exercises: ExerciseSeries[];
  /** Güncel ve geçmiş programlardaki egzersizler (yapılmamış olanlar da); eski sunucuda yoktur. */
  programExercises?: ProgramExerciseRef[];
};

/** Son `weeks` haftanın (ya da `'all'`: ilk antrenmandan bugüne) antrenmanları ve egzersiz bazında seyri. */
export function useProgressHistory(relationshipId: string, weeks: number | 'all', enabled = true) {
  return useQuery({
    queryKey: [...keys.sessions, 'progress-history', relationshipId, weeks],
    queryFn: () => api<ProgressHistory>(`/api/relationships/${relationshipId}/progress/history?weeks=${weeks}`),
    enabled,
  });
}

/** Vücut ölçümü; değerler kg, % ya da cm. Girilmeyen değer null. */
export type Measurement = {
  id: string;
  measuredOn: string;
  weightKg: number | null;
  bodyFatPct: number | null;
  /** Yağ oranının kaynağı: elle girilen (device) ya da deri kıvrımından hesaplanan (skinfold); eski sunucuda yoktur. */
  bodyFatSource?: 'device' | 'skinfold' | null;
  musclePct: number | null;
  waistCm: number | null;
  hipCm: number | null;
  chestCm: number | null;
  armCm: number | null;
  thighCm: number | null;
  /** Aşağıdakiler eski sunucuda yoktur. */
  heightCm?: number | null;
  neckCm?: number | null;
  calfCm?: number | null;
  bicepsMm?: number | null;
  tricepsMm?: number | null;
  subscapularMm?: number | null;
  suprailiacMm?: number | null;
  note: string | null;
  recordedByMe: boolean;
  /** Öğrencinin kendi girdiği kilo; eski sunucuda yoktur. */
  byStudent?: boolean;
  createdAt: string;
};

export type MeasurementInput = Partial<Omit<Measurement, 'id' | 'recordedByMe' | 'byStudent' | 'createdAt' | 'note' | 'bodyFatSource'>> & { note?: string };

/** Bağlantının öğrencisine ait ölçümler, en yeniden eskiye. */
export function useMeasurements(relationshipId: string, enabled = true) {
  return useQuery({
    queryKey: [...keys.measurements, relationshipId],
    queryFn: () => api<Measurement[]>(`/api/relationships/${relationshipId}/measurements`),
    enabled,
  });
}

export function useCreateMeasurement(relationshipId: string) {
  return useInvalidating(
    (body: MeasurementInput) =>
      api<Measurement>(`/api/relationships/${relationshipId}/measurements`, {
        method: 'POST',
        body,
      }),
    // İlk boy profile yazılır, kilo beslenmede de kullanılır.
    [keys.measurements, keys.profiles, keys.nutrition],
  );
}

export function useDeleteMeasurement() {
  return useInvalidating((id: string) => api<null>(`/api/measurements/${id}`, { method: 'DELETE' }), [keys.measurements, keys.nutrition]);
}

export type Parq = {
  id: string;
  answers: Record<string, boolean>;
  details: Record<string, string>;
  cleared: boolean;
  createdAt: string;
  expired: boolean;
};

/** history, reviewedId ve reviewNeeded eski sunucuda yoktur. */
export type ParqEnvelope = {
  latest: Parq | null;
  history?: Parq[];
  reviewedId?: string | null;
  reviewNeeded?: boolean;
};

/** Hoca en yeni formu "gördüm" diye işaretler. */
export function useReviewParq(relationshipId: string) {
  return useInvalidating(
    (responseId: string) =>
      api<ParqEnvelope>(`/api/relationships/${relationshipId}/parq/review`, { method: 'POST', body: { responseId } }),
    [keys.measurements, keys.relationships],
  );
}

export function useParq(relationshipId: string, enabled = true) {
  return useQuery({
    queryKey: [...keys.measurements, 'parq', relationshipId],
    queryFn: () => api<ParqEnvelope>(`/api/relationships/${relationshipId}/parq`),
    enabled,
  });
}

export function useSubmitParq(relationshipId: string) {
  return useInvalidating(
    (body: { answers: Record<string, boolean>; details: Record<string, string>; declared: boolean }) =>
      api<Parq>(`/api/relationships/${relationshipId}/parq`, { method: 'POST', body }),
    [keys.measurements],
  );
}

export function useCredits(relationshipId: string) {
  return useQuery({
    queryKey: [...keys.credits, relationshipId],
    queryFn: () => api<CreditSummary>(`/api/relationships/${relationshipId}/credits`),
  });
}

/** Paket işlemleri güncel özeti döndürür; önbelleğe yazılır, ders ve bağlantı listeleri tazelenir. */
/** Sunucu, çalışmanın tarafı olmayan yöneticiye özet döndürmez (null). */
function useCreditMutation<TVars>(relationshipId: string, fn: (vars: TVars) => Promise<CreditSummary | null>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (data) => {
      if (data) qc.setQueryData([...keys.credits, relationshipId], data);
      return Promise.all([
        qc.invalidateQueries({ queryKey: [...keys.credits, relationshipId, ...(data ? ['history'] : [])] }),
        qc.invalidateQueries({ queryKey: keys.gyms }),
        qc.invalidateQueries({ queryKey: keys.sessions }), qc.invalidateQueries({ queryKey: keys.relationships })]);
    },
  });
}

/** Paketten önce (ya da hak yokken) yapılmış dersi şu an paketten düşer. */
export function useChargeUncovered(relationshipId: string) {
  return useCreditMutation(relationshipId, (sessionId: string) =>
    api<CreditSummary>(`/api/relationships/${relationshipId}/uncovered/${sessionId}/charge`, { method: 'POST', body: {} }),
  );
}

/** Hakka işlenmemiş ders hatırlatmasını kapatır. */
export function useDismissUncovered(relationshipId: string) {
  return useCreditMutation(relationshipId, (sessionId: string) =>
    api<CreditSummary>(`/api/relationships/${relationshipId}/uncovered/${sessionId}/dismiss`, { method: 'POST', body: {} }),
  );
}

/** Bir paketin hak ve ödeme hareketleri, eskiden yeniye. */
export function usePackageHistory(relationshipId: string, packageId: string, enabled = true) {
  return useQuery({
    enabled,
    queryKey: [...keys.credits, relationshipId, 'history', packageId],
    queryFn: () => api<LedgerEntry[]>(`/api/packages/${packageId}/history`),
  });
}

/** gymId: paketi salon adına yönetici ekliyor. */
export function useCreatePackage(relationshipId: string, gymId?: string) {
  return useCreditMutation(relationshipId, (body: { credits: number; expiresOn?: string; price?: number; note?: string; paid: boolean; paidOn?: string }) =>
    api<CreditSummary | null>(`/api/${gymId ? `gyms/${gymId}/` : ''}relationships/${relationshipId}/packages`, {
      method: 'POST',
      body,
    }),
  );
}

export function usePackagePayment(relationshipId: string) {
  return useCreditMutation(relationshipId, (vars: { packageId: string; paid: boolean; paidOn?: string }) =>
    api<CreditSummary | null>(`/api/packages/${vars.packageId}/payment`, { method: 'PUT', body: { paid: vars.paid, paidOn: vars.paidOn } }),
  );
}

export function useAdjustPackage(relationshipId: string) {
  return useCreditMutation(relationshipId, (vars: { packageId: string; amount: number; note?: string }) =>
    api<CreditSummary | null>(`/api/packages/${vars.packageId}/adjust`, {
      method: 'POST',
      body: { amount: vars.amount, note: vars.note },
    }),
  );
}

export function useClosePackage(relationshipId: string) {
  return useCreditMutation(relationshipId, (packageId: string) =>
    api<CreditSummary | null>(`/api/packages/${packageId}/close`, {
      method: 'POST',
      body: {},
    }),
  );
}

/** Hocanın haftalık çalışma aralığı. weekday: 1 = Pazartesi ... 7 = Pazar; saatler "HH:mm". */
export type AvailabilitySlot = { weekday: number; start: string; end: string };

export type AvailabilityWeek = { weekStart: string; slots: AvailabilitySlot[] };

/** restricted/override/weeks eski sunucuda yoktur. */
export type Availability = {
  slots: AvailabilitySlot[];
  /** false: saat sınırı yok. true ve slots boş: her saat kapalı. */
  restricted?: boolean;
  /** slots istenen haftaya özel düzen mi? */
  override?: boolean;
  /** Özel düzeni olan haftalar. */
  weeks?: AvailabilityWeek[];
};

/** week (pazartesi, YYYY-MM-DD) verilirse o haftada geçerli düzen. */
export function useMyAvailability(week?: string) {
  return useQuery({
    queryKey: [...keys.availability, 'me', week ?? 'default'],
    queryFn: () => api<Availability>(`/api/me/availability${week ? `?week=${week}` : ''}`),
  });
}

/** week verilirse sadece o haftayı, verilmezse kalıcı düzeni değiştirir. */
export function useUpdateAvailability() {
  return useInvalidating(
    (body: { slots: AvailabilitySlot[]; restricted: boolean; week?: string }) =>
      api<Availability>('/api/me/availability', { method: 'PUT', body }),
    [keys.availability],
  );
}

/** Haftaya özel düzeni siler; kalıcı düzene dönülür. */
export function useResetAvailabilityWeek() {
  return useInvalidating(
    (week: string) => api<Availability>(`/api/me/availability/weeks/${week}`, { method: 'DELETE' }),
    [keys.availability],
  );
}

/** Hocanın bildirim ayarları: ders hatırlatmasının zamanı ve paket uyarısı eşiği. */
export type NotificationSettings = {
  /** evening: dersten önceki akşam `eveningHour`'da; hours: dersten `hoursBefore` saat önce; off: yok. */
  reminderMode: 'evening' | 'hours' | 'off';
  eveningHour: number;
  hoursBefore: number;
  /** Kalan hak bu sayıya düşünce haber verilir; 0 = sadece hak bitince. */
  lowCreditThreshold: number;
};

export function useNotificationSettings() {
  return useQuery({
    queryKey: ['notification-settings'],
    queryFn: () => api<NotificationSettings>('/api/me/notification-settings'),
  });
}

export function useUpdateNotificationSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (change: Partial<NotificationSettings>) =>
      api<NotificationSettings>('/api/me/notification-settings', { method: 'PUT', body: change }),
    onSuccess: (data) => qc.setQueryData(['notification-settings'], data),
  });
}

/** Bağlantıdaki hocanın çalışma saatleri (öğrencinin ders isteği için). */
export function useRelationshipAvailability(relationshipId: string | undefined) {
  return useQuery({
    queryKey: [...keys.availability, relationshipId],
    queryFn: () => api<Availability>(`/api/relationships/${relationshipId}/availability`),
    enabled: !!relationshipId,
  });
}

export function usePolicy() {
  return useQuery({
    queryKey: keys.policy,
    queryFn: () => api<CreditPolicy>('/api/me/policy'),
  });
}

export function useUpdatePolicy() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Partial<CreditPolicy>) => api<CreditPolicy>('/api/me/policy', { method: 'PUT', body }),
    onSuccess: (data) => {
      qc.setQueryData(keys.policy, data);
      return qc.invalidateQueries({ queryKey: keys.credits });
    },
  });
}

// ---- Programlar ve antrenman ----

export function useExercises() {
  return useQuery({
    queryKey: keys.exercises,
    queryFn: () => api<Exercise[]>('/api/exercises'),
    staleTime: 5 * 60_000,
  });
}

export function useCreateExercise() {
  return useInvalidating(
    (body: { name: string; measureType: MeasureType; tagIds: string[] }) => api<Exercise>('/api/exercises', { method: 'POST', body }),
    [keys.exercises],
  );
}

export function useTags() {
  return useQuery({
    queryKey: keys.tags,
    queryFn: () => api<Tag[]>('/api/tags'),
    staleTime: 5 * 60_000,
  });
}

export function useCreateTag() {
  return useInvalidating((name: string) => api<Tag>('/api/tags', { method: 'POST', body: { name } }), [keys.tags]);
}

export function useDeleteTag() {
  return useInvalidating((id: string) => api<null>(`/api/tags/${id}`, { method: 'DELETE' }), [keys.tags, keys.exercises]);
}

export function useSetExerciseTags() {
  return useInvalidating(
    (vars: { exerciseId: string; tagIds: string[] }) =>
      api<Exercise>(`/api/exercises/${vars.exerciseId}/tags`, { method: 'PUT', body: { tagIds: vars.tagIds } }),
    [keys.exercises],
  );
}

export function usePrograms() {
  return useQuery({
    queryKey: keys.programs,
    queryFn: () => api<ProgramSummary[]>('/api/programs'),
  });
}

export function useProgram(id: string | null) {
  return useQuery({
    queryKey: [...keys.programs, 'one', id],
    queryFn: () => api<Program>(`/api/programs/${id}`),
    enabled: !!id,
  });
}

export function useSaveProgram() {
  return useInvalidating(
    (vars: { id: string | null; body: ProgramInput }) =>
      vars.id
        ? api<Program>(`/api/programs/${vars.id}`, {
            method: 'PUT',
            body: vars.body,
          })
        : api<Program>('/api/programs', { method: 'POST', body: vars.body }),
    [keys.programs],
  );
}

/** Bu programdan eklenmiş, henüz başlamamış derslerdeki antrenman ve öğrenci sayısı. */
export function fetchUpcomingFromProgram(programId: string) {
  return api<{ workouts: number; students: number }>(`/api/programs/${programId}/upcoming`);
}

/** Gelecek derslerin antrenmanlarını programın güncel gününden yeniler (derse özel değişiklikler dahil). */
export function useRefreshUpcomingWorkouts() {
  return useInvalidating(
    (programId: string) => api<{ updated: number }>(`/api/programs/${programId}/refresh-upcoming`, { method: 'POST', body: {} }),
    [keys.sessions, keys.workout],
  );
}

export function useArchiveProgram() {
  return useInvalidating((id: string) => api<null>(`/api/programs/${id}`, { method: 'DELETE' }), [keys.programs]);
}

/** Grup dersinde hocanın hangi öğrencinin antrenmanıyla çalıştığı. */
const forStudent = (studentId?: string, allStudents?: boolean) =>
  studentId ? `?studentId=${studentId}${allStudents ? '&allStudents=true' : ''}` : '';
const workoutKey = (sessionId: string, studentId?: string) => [...keys.workout, sessionId, studentId ?? ''];

export function useWorkout(sessionId: string, studentId?: string) {
  return useQuery({
    queryKey: workoutKey(sessionId, studentId),
    queryFn: () => api<WorkoutEnvelope>(`/api/sessions/${sessionId}/workout${forStudent(studentId)}`),
  });
}

/** Hoca, öğrencinin girdiği setleri gördüğünü işaretler. */
export function useReviewWorkout(sessionId: string, studentId?: string) {
  return useInvalidating(
    () => api<WorkoutEnvelope>(`/api/sessions/${sessionId}/workout/review${forStudent(studentId)}`, { method: 'POST' }),
    [keys.workout, keys.relationships],
  );
}

/** Antrenman değişikliklerinde sunucunun döndürdüğü güncel antrenmanı önbelleğe yazar. */
function useWorkoutMutation<TVars>(sessionId: string, studentId: string | undefined, fn: (vars: TVars) => Promise<WorkoutEnvelope>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (data) => {
      qc.setQueryData(workoutKey(sessionId, studentId), data);
      return Promise.all([
        qc.invalidateQueries({ queryKey: keys.sessions }),
        // Herkese verilen antrenman diğer öğrencilerinkini de değiştirir; sıradaki gün önerisi diğer derslerde de değişir.
        qc.invalidateQueries({
          queryKey: keys.workout,
          predicate: (q) => q.queryKey[1] !== sessionId || q.queryKey[2] !== (studentId ?? ''),
        }),
      ]);
    },
  });
}

export function useAttachWorkout(sessionId: string, studentId?: string) {
  return useWorkoutMutation(sessionId, studentId, ({ programDayId, allStudents }: { programDayId: string; allStudents?: boolean }) =>
    api<WorkoutEnvelope>(`/api/sessions/${sessionId}/workout${forStudent(studentId)}`, {
      method: 'PUT',
      body: { programDayId, allStudents },
    }),
  );
}

/** Programsız, boş antrenman; egzersizler derste tek tek eklenir. */
export function useStartEmptyWorkout(sessionId: string, studentId?: string) {
  return useWorkoutMutation(sessionId, studentId, ({ name, allStudents }: { name?: string; allStudents?: boolean }) =>
    api<WorkoutEnvelope>(`/api/sessions/${sessionId}/workout${forStudent(studentId)}`, { method: 'PUT', body: { empty: true, name, allStudents } }),
  );
}

export type WorkoutExerciseTargets = {
  sets: number;
  targetReps?: number | null;
  targetWeightKg?: number | null;
  targetSeconds?: number | null;
  /** Verilmezse değişmez. */
  measureType?: MeasureType;
  notes?: string | null;
};

/** Derse özel antrenmana egzersiz ekler (programın kendisi değişmez). */
export function useAddWorkoutExercise(sessionId: string, studentId?: string, allStudents?: boolean) {
  return useWorkoutMutation(sessionId, studentId, (vars: { exerciseId: string } & WorkoutExerciseTargets) =>
    api<WorkoutEnvelope>(`/api/sessions/${sessionId}/workout/exercises${forStudent(studentId, allStudents)}`, { method: 'POST', body: vars }),
  );
}

export function useUpdateWorkoutExercise(sessionId: string, studentId?: string, allStudents?: boolean) {
  return useWorkoutMutation(sessionId, studentId, ({ id, ...body }: { id: string } & WorkoutExerciseTargets) =>
    api<WorkoutEnvelope>(`/api/sessions/${sessionId}/workout/exercises/${id}${forStudent(studentId, allStudents)}`, { method: 'PUT', body }),
  );
}

export function useRemoveWorkoutExercise(sessionId: string, studentId?: string, allStudents?: boolean) {
  return useWorkoutMutation(sessionId, studentId, (id: string) =>
    api<WorkoutEnvelope>(`/api/sessions/${sessionId}/workout/exercises/${id}${forStudent(studentId, allStudents)}`, { method: 'DELETE' }),
  );
}

export function useMoveWorkoutExercise(sessionId: string, studentId?: string, allStudents?: boolean) {
  return useWorkoutMutation(sessionId, studentId, (vars: { id: string; direction: 'up' | 'down' }) =>
    api<WorkoutEnvelope>(`/api/sessions/${sessionId}/workout/exercises/${vars.id}/move${forStudent(studentId, allStudents)}`, {
      method: 'POST',
      body: { direction: vars.direction },
    }),
  );
}

export function useDetachWorkout(sessionId: string, studentId?: string) {
  return useWorkoutMutation(sessionId, studentId, () =>
    api<WorkoutEnvelope>(`/api/sessions/${sessionId}/workout${forStudent(studentId)}`, {
      method: 'DELETE',
    }),
  );
}

export function useLogSet(sessionId: string, studentId?: string) {
  return useWorkoutMutation(
    sessionId,
    studentId,
    (vars: { exerciseId: string; setIndex: number; weightKg?: number; reps?: number; seconds?: number }) =>
      api<WorkoutEnvelope>(`/api/sessions/${sessionId}/workout/exercises/${vars.exerciseId}/sets/${vars.setIndex}${forStudent(studentId)}`, {
        method: 'PUT',
        body: {
          weightKg: vars.weightKg,
          reps: vars.reps,
          seconds: vars.seconds,
        },
      }),
  );
}

export function useDeleteSet(sessionId: string, studentId?: string) {
  return useWorkoutMutation(sessionId, studentId, (vars: { exerciseId: string; setIndex: number }) =>
    api<WorkoutEnvelope>(`/api/sessions/${sessionId}/workout/exercises/${vars.exerciseId}/sets/${vars.setIndex}${forStudent(studentId)}`, {
      method: 'DELETE',
    }),
  );
}

// ---- Kişisel antrenman: kişinin takvimine kendisinin eklediği, dersten bağımsız ----

export type PersonalWorkout = {
  id: string;
  name: string;
  startsAt: string;
  endsAt: string;
  durationMinutes: number;
  doneAt: string | null;
  /** Sahibi, antrenmanın gününden itibaren set girebilir ve "Yaptım" diyebilir. */
  canLog: boolean;
  /** Programdan eklendiyse günü. */
  programDayId?: string | null;
  exercises: WorkoutExercise[];
};

export type PersonalWorkoutBody = {
  startsAt: string;
  durationMinutes: number;
  /** Ya kendi programından bir gün ya da egzersizler. */
  programDayId?: string;
  exercises?: ProgramInput['days'][number]['exercises'];
};

export function usePersonalWorkouts(from: Date, to: Date, enabled: boolean) {
  const q = `from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}`;
  return useQuery({
    queryKey: [...keys.personal, 'range', from.toISOString(), to.toISOString()],
    queryFn: () => api<PersonalWorkout[]>(`/api/personal-workouts?${q}`),
    enabled,
  });
}

export function usePersonalWorkout(id: string) {
  return useQuery({ queryKey: [...keys.personal, 'one', id], queryFn: () => api<PersonalWorkout>(`/api/personal-workouts/${id}`) });
}

export function useCreatePersonalWorkout() {
  return useInvalidating((body: PersonalWorkoutBody) => api<PersonalWorkout>('/api/personal-workouts', { method: 'POST', body }), [keys.personal]);
}

export function useDeletePersonalWorkout(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api<void>(`/api/personal-workouts/${id}`, { method: 'DELETE' }),
    // Silinenin kendisi yeniden istenmesin.
    onSuccess: () => qc.invalidateQueries({ queryKey: [...keys.personal, 'range'] }),
  });
}

function usePersonalMutation<TVars>(id: string, fn: (vars: TVars) => Promise<PersonalWorkout>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (data) => {
      qc.setQueryData([...keys.personal, 'one', id], data);
      return qc.invalidateQueries({ queryKey: [...keys.personal, 'range'] });
    },
  });
}

export function useMovePersonalWorkout(id: string) {
  return usePersonalMutation(id, (body: { startsAt: string; durationMinutes: number }) =>
    api<PersonalWorkout>(`/api/personal-workouts/${id}`, { method: 'PUT', body }),
  );
}

/** Set girilmemişse sunucu hedefleri yapılmış sayar. */
export function usePersonalWorkoutDone(id: string) {
  return usePersonalMutation(id, (done: boolean) =>
    api<PersonalWorkout>(`/api/personal-workouts/${id}/done`, { method: 'POST', body: { done } }),
  );
}

export function useLogPersonalSet(id: string) {
  return usePersonalMutation(id, ({ exerciseId, setIndex, ...body }: { exerciseId: string; setIndex: number; weightKg?: number; reps?: number; seconds?: number }) =>
    api<PersonalWorkout>(`/api/personal-workouts/${id}/exercises/${exerciseId}/sets/${setIndex}`, { method: 'PUT', body }),
  );
}

export function useDeletePersonalSet(id: string) {
  return usePersonalMutation(id, ({ exerciseId, setIndex }: { exerciseId: string; setIndex: number }) =>
    api<PersonalWorkout>(`/api/personal-workouts/${id}/exercises/${exerciseId}/sets/${setIndex}`, { method: 'DELETE' }),
  );
}

/** Hocaya: öğrencinin kendi antrenmanları (son 30, gelecek 14 gün), yalnızca öğrenci gösteriyorsa. */
export function useStudentPersonalWorkouts(relationshipId: string) {
  return useQuery({
    queryKey: [...keys.personal, 'student', relationshipId],
    queryFn: () => api<{ shared: boolean; workouts: PersonalWorkout[] }>(`/api/relationships/${relationshipId}/personal-workouts`),
  });
}

export function useSetPersonalSharing(relationshipId: string) {
  return useInvalidating(
    (shared: boolean) => api<Relationship>(`/api/relationships/${relationshipId}/personal-sharing`, { method: 'PUT', body: { shared } }),
    [keys.relationships],
  );
}

// ---- Salon ve grup dersleri ----

export function useGyms() {
  return useQuery({ queryKey: keys.gyms, queryFn: () => api<Gym[]>('/api/gyms') });
}

/** Grup dersi açabildiğim salonlar: yöneticisi ya da hocası olduklarım. */
export function useStaffGyms(): Gym[] {
  return (useGyms().data ?? []).filter((g) => g.roles.some((r) => r !== 'student'));
}

/** Sadece salonun yöneticisi ve hocası açabilir. */
export function useGymDetail(id: string | undefined) {
  return useQuery({
    queryKey: [...keys.gyms, id],
    queryFn: () => api<GymDetail>(`/api/gyms/${id}`),
    enabled: !!id,
  });
}

/** Verilen şubelerin hocaları, ada göre ve tekrarsız. */
export function useGymTrainers(gymIds: string[]): UserRef[] {
  const details = useQueries({
    queries: gymIds.map((id) => ({ queryKey: [...keys.gyms, id], queryFn: () => api<GymDetail>(`/api/gyms/${id}`) })),
  });
  const byId = new Map(details.flatMap((d) => d.data?.trainers ?? []).map((t) => [t.id, t]));
  return [...byId.values()].sort((a, b) => a.displayName.localeCompare(b.displayName, 'tr'));
}

/** Yöneticinin aynı kuruma yeni şube açması. */
export function useCreateGym() {
  return useInvalidating(
    (body: GymInfo & { fromGymId: string }) => api<Gym>('/api/gyms', { method: 'POST', body }),
    [keys.gyms, keys.classes],
  );
}

export function useUpdateGym(gymId: string) {
  return useInvalidating(
    (body: GymInfo) => api<Gym>(`/api/gyms/${gymId}`, { method: 'PUT', body }),
    [keys.gyms, keys.classes, keys.relationships],
  );
}

/** Kurumun yöneticileri; sadece kurum yöneticisi açabilir. */
export function useGymManagers(gymId: string) {
  return useQuery({
    queryKey: [...keys.gyms, gymId, 'managers'],
    queryFn: () => api<GymManagers>(`/api/gyms/${gymId}/managers`),
  });
}

export function useInviteManager(gymId: string) {
  return useMutation({
    mutationFn: (body: { admin: boolean; gymIds: string[] }) =>
      api<GymInvite>(`/api/gyms/${gymId}/manager-invites`, { method: 'POST', body }),
  });
}

export function useSetManager(gymId: string) {
  return useInvalidating(
    ({ userId, ...body }: { userId: string; admin: boolean; gymIds: string[] }) =>
      api<void>(`/api/gyms/${gymId}/managers/${userId}`, { method: 'PUT', body }),
    [keys.gyms, keys.classes],
  );
}

export function useRemoveManager(gymId: string) {
  return useInvalidating(
    (userId: string) => api<void>(`/api/gyms/${gymId}/managers/${userId}`, { method: 'DELETE' }),
    [keys.gyms, keys.classes],
  );
}

/** Kurum yöneticisinin kapalı şubeleri; geri açılabilir, raporlarda da seçilebilir. */
export function useClosedGyms() {
  return useQuery({ queryKey: [...keys.gyms, 'closed'], queryFn: () => api<ClosedGym[]>('/api/gyms/closed') });
}

export function useCloseGym() {
  return useInvalidating((id: string) => api<void>(`/api/gyms/${id}/close`, { method: 'POST' }), [
    keys.gyms,
    keys.classes,
    keys.relationships,
  ]);
}

export function useReopenGym() {
  return useInvalidating((id: string) => api<Gym>(`/api/gyms/${id}/reopen`, { method: 'POST' }), [
    keys.gyms,
    keys.classes,
    keys.relationships,
  ]);
}

/** Bağlanılan şubeleri döndürür; hoca kodu birden fazla şube için olabilir. Telefon profile de yazılır. */
export function useJoinGym() {
  return useInvalidating(
    (body: { code: string; phone: string }) => api<Gym[]>('/api/gyms/join', { method: 'POST', body }),
    [keys.gyms, keys.classes, keys.relationships, keys.me],
  );
}

export function useLeaveGym() {
  return useInvalidating(
    (vars: { id: string; role: GymRole }) => api<void>(`/api/gyms/${vars.id}/leave`, { method: 'POST', body: { role: vars.role } }),
    [keys.gyms, keys.classes, keys.relationships],
  );
}

/** Yöneticinin "Ders de veriyorum" seçimi; `gymIds` verilmezse yönettiği bütün şubeler. */
export function useSetTeaching() {
  return useInvalidating(
    (body: { teaching: boolean; gymIds?: string[] }) => api<Gym[]>('/api/gyms/teaching', { method: 'PUT', body }),
    [keys.gyms, keys.me, keys.classes, keys.relationships],
  );
}

/** Hoca için tek kullanımlık, 7 gün geçerli kod; `otherGymIds` ile aynı kod başka şubelere de bağlar. */
export function useInviteGymTrainer(gymId: string) {
  return useMutation({
    mutationFn: (otherGymIds: string[]) =>
      api<GymInvite>(`/api/gyms/${gymId}/trainer-invites`, { method: 'POST', body: { otherGymIds } }),
  });
}

/** Yönettiğim başka bir şubenin hocasını kodsuz ekler. */
export function useAddGymTrainer(gymId: string) {
  return useInvalidating(
    (userId: string) => api<void>(`/api/gyms/${gymId}/trainers`, { method: 'POST', body: { userId } }),
    [keys.gyms],
  );
}

/** Öğrencilerin ortak kodunu oluşturur ya da yeniler; eski kod çalışmaz olur. */
export function useRenewStudentCode(gymId: string) {
  return useInvalidating(
    () => api<GymInvite>(`/api/gyms/${gymId}/student-code`, { method: 'POST', body: {} }),
    [keys.gyms],
  );
}

/** Paketleri kimin gireceği: trainerId verilmezse bütün şube, verilirse yalnızca o hoca. */
export function useSetPackagesBy(gymId: string) {
  return useInvalidating(
    (vars: { by: PackagesBy; trainerId?: string }) =>
      api<void>(`/api/gyms/${gymId}/${vars.trainerId ? `trainers/${vars.trainerId}/` : ''}packages-by`, {
        method: 'PUT',
        body: { by: vars.by },
      }),
    [keys.gyms, keys.credits],
  );
}

/** Salonun paketindeki kalan hakları aynı üyenin başka hocasına geçirir. */
export function useTransferPackage() {
  return useInvalidating(
    (vars: { packageId: string; relationshipId: string }) =>
      api<void>(`/api/packages/${vars.packageId}/transfer`, { method: 'POST', body: { relationshipId: vars.relationshipId } }),
    [keys.gyms, keys.credits, keys.sessions, keys.relationships],
  );
}

export function useRemoveGymMember(gymId: string) {
  return useInvalidating(
    (vars: { userId: string; role: 'trainer' | 'student' }) =>
      api<void>(`/api/gyms/${gymId}/members/${vars.userId}?role=${vars.role}`, { method: 'DELETE' }),
    [keys.gyms, keys.classes],
  );
}

/** Salonlarımdaki ve benim katıldığım / verdiğim grup dersleri. Salonu olmayanda istek atılmaz. */
export function useClasses(from: Date, to: Date) {
  const gyms = useGyms();
  const q = `from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}`;
  return useQuery({
    refetchInterval: LIVE_REFETCH_MS,
    queryKey: [...keys.classes, 'range', from.toISOString(), to.toISOString()],
    queryFn: () => api<GymClass[]>(`/api/classes?${q}`),
    enabled: (gyms.data?.length ?? 0) > 0,
  });
}

/** Yöneticiye: yönettiği bütün şubelerde hocaların salona görünen dersleri ve diğer dolu saatleri. */
export function useGymSchedule(from: Date, to: Date) {
  const q = `from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}`;
  return useQuery({
    refetchInterval: LIVE_REFETCH_MS,
    queryKey: [...keys.classes, 'schedule', from.toISOString(), to.toISOString()],
    queryFn: () => api<{ lessons: GymLesson[]; busy: GymBusy[] }>(`/api/gym-schedule?${q}`),
  });
}

/** Yöneticiye: şubenin ve hocalarının aylık sayıları. */
export function useGymStats(gymId: string, month: string, enabled = true) {
  return useQuery({
    queryKey: [...keys.gyms, gymId, 'stats', month],
    queryFn: () => api<GymStats>(`/api/gyms/${gymId}/stats?month=${month}`),
    enabled,
  });
}

/** Ay kartları, en yeni ay ilk. gymId null: yönetilen bütün şubeler. */
export function useGymReportMonths(gymId: string | null) {
  return useQuery({
    queryKey: [...keys.gyms, 'reports', gymId, 'months'],
    queryFn: () =>
      api<{ month: string; collected: number; lessons: number }[]>(`/api/gym-reports/months${gymId ? `?gymId=${gymId}` : ''}`),
  });
}

export function useGymReport(gymId: string | null, month: string) {
  return useQuery({
    queryKey: [...keys.gyms, 'reports', gymId, month],
    queryFn: () => api<GymReport>(`/api/gym-reports?month=${month}${gymId ? `&gymId=${gymId}` : ''}`),
  });
}

/** Yöneticiye: şubenin bütün üyeleri. */
export function useGymStudents(gymId: string, enabled = true) {
  return useQuery({
    enabled,
    queryKey: [...keys.gyms, gymId, 'students'],
    queryFn: () => api<GymStudent[]>(`/api/gyms/${gymId}/students`),
  });
}

export function useGymStudent(gymId: string, studentId: string) {
  return useQuery({
    queryKey: [...keys.gyms, gymId, 'students', studentId],
    queryFn: () => api<GymStudentDetail>(`/api/gyms/${gymId}/students/${studentId}`),
  });
}

export function useClass(id: string) {
  return useQuery({
    refetchInterval: LIVE_REFETCH_MS,
    queryKey: [...keys.classes, 'one', id],
    queryFn: () => api<GymClass>(`/api/classes/${id}`),
  });
}

export function useCreateClass() {
  return useInvalidating(
    (vars: { gymId: string; title: string; description?: string; startsAt: string; durationMinutes: number; capacity: number; trainerId?: string; repeat?: { weekdays: number[]; until?: string }; announce?: boolean }) => {
      const { gymId, ...body } = vars;
      return api<GymClass>(`/api/gyms/${gymId}/classes`, { method: 'POST', body });
    },
    [keys.classes],
  );
}

/** Başlamamış dersi değiştirir; bütün alanlar gönderilir. */
export function useUpdateClass(id: string) {
  return useInvalidating(
    (body: {
      title: string;
      description: string;
      startsAt: string;
      durationMinutes: number;
      capacity: number;
      trainerId: string;
      scope: ClassScope;
    }) => api<GymClass>(`/api/classes/${id}`, { method: 'PUT', body }),
    [keys.classes],
  );
}

/** Derse elle eklenebilecek üyeler: yöneticiye hepsi, hocaya kendi öğrencileri ve daha önce dersine katılanlar. */
export function useClassCandidates(id: string) {
  return useQuery({
    queryKey: [...keys.classes, 'one', id, 'candidates'],
    queryFn: () => api<UserRef[]>(`/api/classes/${id}/candidates`),
  });
}

/** Derse katılma, ayrılma, iptal, yoklama, üye ekleme ve çıkarma. Hata olsa da liste yenilenir (ör. kontenjan bu arada dolduysa). */
export function useClassAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      vars:
        | { id: string; action: 'join' | 'leave' }
        | { id: string; action: 'cancel'; scope: ClassScope; reason?: string }
        | { id: string; action: 'participants' | 'remove'; studentId: string }
        | { id: string; action: 'attendance'; studentId: string; attended: boolean },
    ) => {
      if (vars.action === 'remove') {
        return api<GymClass>(`/api/classes/${vars.id}/participants/${vars.studentId}`, { method: 'DELETE' });
      }
      const { id, action, ...body } = vars;
      return api<GymClass>(`/api/classes/${id}/${action}`, { method: 'POST', body });
    },
    onSettled: () => qc.invalidateQueries({ queryKey: keys.classes }),
  });
}

// ---- Beslenme ----

export function useNutrition() {
  return useQuery({ queryKey: [...keys.nutrition, 'overview'], queryFn: () => api<Nutrition>('/api/nutrition') });
}

/** Özeti döndüren işlemler: yanıt önbelleğe yazılır. */
function useNutritionMutation<TVars>(fn: (vars: TVars) => Promise<Nutrition>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (data) => {
      qc.setQueryData([...keys.nutrition, 'overview'], data);
      // Boy profile, kilo ölçümlere yazılır.
      qc.invalidateQueries({ queryKey: keys.me });
      qc.invalidateQueries({ queryKey: keys.measurements });
    },
  });
}

export function useCalculateNutrition() {
  return useMutation({
    mutationFn: (body: NutritionSetup) => api<NutritionSuggestion>('/api/nutrition/calculate', { method: 'POST', body }),
  });
}

export const useSetupNutrition = () =>
  useNutritionMutation((body: NutritionSetup) => api<Nutrition>('/api/nutrition', { method: 'PUT', body }));

/** Sihirbazı yeniden açmadan hedefi elle değiştirir. */
export const useSetNutritionTarget = () =>
  useNutritionMutation((body: TargetInput) => api<Nutrition>('/api/nutrition/target', { method: 'PUT', body }));

/** Hedefi ve hocanın görmesini kapatır; geçmiş kayıtlar silinmez. */
export const useStopNutrition = () => useNutritionMutation((_: void) => api<Nutrition>('/api/nutrition', { method: 'DELETE' }));

export const useNutritionSharing = () =>
  useNutritionMutation((body: { relationshipId?: string; shareLog?: boolean }) =>
    api<Nutrition>('/api/nutrition/sharing', { method: 'PUT', body }),
  );

/** Öncekinden 10 kg ya da daha farklıysa `confirm_weight` hatası döner; kişi doğrularsa `confirm` ile yeniden gönderilir. */
export const useAddNutritionWeight = () =>
  useNutritionMutation((body: { weightKg: number; confirm?: boolean }) =>
    api<Nutrition>('/api/nutrition/weight', { method: 'POST', body }),
  );

/** Kilo değişse de hedefi aynı bırakır. */
export const useKeepNutritionTarget = () =>
  useNutritionMutation((_: void) => api<Nutrition>('/api/nutrition/target/keep', { method: 'POST', body: {} }));

/** date: "YYYY-MM-DD" */
export function useNutritionDay(date: string, enabled = true) {
  return useQuery({
    queryKey: [...keys.nutrition, 'day', date],
    queryFn: () => api<NutritionDay>(`/api/nutrition/days/${date}`),
    enabled,
  });
}

/** Son yenen farklı yemekler, en yeni üstte. */
export function useRecentFoods() {
  return useQuery({ queryKey: [...keys.nutrition, 'recent'], queryFn: () => api<FoodLogEntry[]>('/api/nutrition/recent') });
}

export function useLogFood() {
  return useInvalidating(
    ({ amount, ...body }: { date: string; meal: Meal; foodId: string; amount: FoodAmount }) =>
      api<FoodLogEntry>('/api/nutrition/log', { method: 'POST', body: { ...body, ...amount } }),
    [keys.nutrition],
  );
}

export function useUpdateFoodLog() {
  return useInvalidating(
    ({ id, meal, amount }: { id: string; meal: Meal; amount?: FoodAmount }) =>
      api<FoodLogEntry>(`/api/nutrition/log/${id}`, { method: 'PUT', body: { meal, ...amount } }),
    [keys.nutrition],
  );
}

export function useDeleteFoodLog() {
  return useInvalidating((id: string) => api<void>(`/api/nutrition/log/${id}`, { method: 'DELETE' }), [keys.nutrition]);
}

export function useCopyNutritionDay() {
  return useInvalidating(
    ({ date, from }: { date: string; from: string }) =>
      api<NutritionDay>(`/api/nutrition/days/${date}/copy`, { method: 'POST', body: { from } }),
    [keys.nutrition],
  );
}

/** Hocaya: öğrencinin beslenmesi. */
export function useStudentNutrition(relationshipId: string, enabled = true) {
  return useQuery({
    queryKey: [...keys.nutrition, 'student', relationshipId],
    queryFn: () => api<StudentNutrition>(`/api/relationships/${relationshipId}/nutrition`),
    enabled,
  });
}

export function useStudentNutritionDay(relationshipId: string, date: string) {
  return useQuery({
    queryKey: [...keys.nutrition, 'student', relationshipId, date],
    queryFn: () => api<NutritionDay>(`/api/relationships/${relationshipId}/nutrition/days/${date}`),
  });
}

function useStudentTargetMutation<TVars>(relationshipId: string, method: string, path: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: TVars) =>
      api<StudentNutrition>(`/api/relationships/${relationshipId}/nutrition/target${path}`, { method, body: body ?? {} }),
    onSuccess: (data) => qc.setQueryData([...keys.nutrition, 'student', relationshipId], data),
    // Öğrenci hedefini bu arada değiştirdiyse yeni hali görünsün.
    onError: () => qc.invalidateQueries({ queryKey: [...keys.nutrition, 'student', relationshipId] }),
  });
}

export const useSetStudentTarget = (relationshipId: string) =>
  useStudentTargetMutation<TargetInput>(relationshipId, 'PUT', '');

/** Yalnızca ekranda görülen hedef onaylanır; değiştiyse 409. */
export const useApproveStudentTarget = (relationshipId: string) =>
  useStudentTargetMutation<{ targetId: string }>(relationshipId, 'POST', '/approve');

/** Öğrencinin kilosu değişse de hocanın koyduğu hedef aynı kalır. */
export const useKeepStudentTarget = (relationshipId: string) => useStudentTargetMutation<void>(relationshipId, 'POST', '/keep');

/** Hazır yemekler ve kişinin kendi yemekleri, ada göre sıralı. */
export function useFoods() {
  return useQuery({ queryKey: keys.foods, queryFn: () => api<Food[]>('/api/foods'), staleTime: 10 * 60_000 });
}

/** `id` verilirse günceller; hazır yemekte kişiye özel düzeltme oluşur (yeni kimlikle döner). */
export function useSaveFood() {
  return useInvalidating(
    ({ id, ...body }: FoodInput & { id?: string }) =>
      api<Food>(id ? `/api/foods/${id}` : '/api/foods', { method: id ? 'PUT' : 'POST', body }),
    [keys.foods],
  );
}

/** Kendi yemeğini siler; düzeltme silinince hazır değerler geri gelir. */
export function useDeleteFood() {
  return useInvalidating((id: string) => api<void>(`/api/foods/${id}`, { method: 'DELETE' }), [keys.foods, keys.nutrition]);
}
