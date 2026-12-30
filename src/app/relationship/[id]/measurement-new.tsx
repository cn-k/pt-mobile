import { router, useLocalSearchParams } from 'expo-router';

import { KIND_OPTIONS, MeasurementForm } from '@/components/measurement-form';
import { HealthConsentNotice, useHealthConsentMissing, usePageRelationship } from '@/components/relationship-parts';
import { ErrorText, Loading, Screen, Txt } from '@/components/ui';
import { type Relationship, useMeasurements } from '@/lib/api';
import { useSubjectProfile } from '@/lib/use-subject-profile';

/** Yeni ölçüm (modal). `kind`: açılışta seçili tip; Ölçümler ekranında hangisi seçiliyse o. */
export default function NewMeasurementScreen() {
  const { id, kind } = useLocalSearchParams<{ id: string; kind?: string }>();
  const { rel } = usePageRelationship(id);
  return <Screen withTopInset={false}>{rel ? <Content rel={rel} kind={kind} /> : <Loading />}</Screen>;
}

function Content({ rel, kind }: { rel: Relationship; kind?: string }) {
  const canAdd = rel.status === 'active' && (rel.canAddMeasurement ?? rel.myRole === 'trainer');
  const list = useMeasurements(rel.id, canAdd);
  const profile = useSubjectProfile(rel);
  const consentMissing = useHealthConsentMissing(rel);

  if (!canAdd) return <Txt muted>Bu öğrenciye ölçüm ekleyemezsin.</Txt>;
  if (consentMissing) return <HealthConsentNotice rel={rel} />;
  if (list.isLoading) return <Loading />;
  return (
    <>
      <ErrorText error={list.error} />
      <MeasurementForm
        rel={rel}
        initialKind={KIND_OPTIONS.find((o) => o.key === kind)?.key ?? 'general'}
        knownHeight={profile?.heightCm ?? list.data?.find((m) => m.heightCm != null)?.heightCm ?? null}
        onSaved={() => router.back()}
      />
    </>
  );
}
