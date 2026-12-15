import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Alert, Pressable, View } from "react-native";

import { counterpartName } from "@/components/session-row";
import {
  Button,
  Card,
  ErrorText,
  Field,
  Loading,
  Row,
  Screen,
  StatusBadge,
  Txt,
  useColors,
} from "@/components/ui";
import { WorkoutSection } from "@/components/workout-section";
import {
  errorMessage,
  useAttendance,
  useCancelSession,
  useRespondSession,
  useSession,
} from "@/lib/api";
import { CREDIT_LABELS } from "@/lib/credits";
import { formatDayLong, formatTime } from "@/lib/dates";

const LOCATION_LABELS = {
  gym: "Salon",
  online: "Online",
  other: "Diğer",
} as const;

export default function SessionDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const session = useSession(id);
  const respond = useRespondSession();
  const cancel = useCancelSession();
  const attendance = useAttendance();
  const [reason, setReason] = useState("");
  const [cancelOpen, setCancelOpen] = useState(false);
  const colors = useColors();

  if (session.isLoading) return <Loading />;
  if (session.error || !session.data) {
    return (
      <Screen withTopInset={false}>
        <ErrorText error={session.error ?? new Error("Ders bulunamadı")} />
      </Screen>
    );
  }

  const s = session.data;
  const cancellable =
    (s.status === "requested" || s.status === "scheduled") &&
    new Date(s.startsAt) > new Date();

  function confirmCancel(scope: "this" | "following") {
    Alert.alert(
      scope === "this" ? "Dersi iptal et" : "Bu ve sonraki dersleri iptal et",
      (scope === "this"
        ? "Sadece bu ders iptal edilecek."
        : "Bu ders ve serideki sonraki tüm dersler iptal edilecek, tekrar burada sona erecek.") +
        (s.lateCancelBurnsCredit
          ? "\n\nGeç iptal: hocanızın kuralı gereği bu dersin hakkı yanacak."
          : ""),
      [
        { text: "Vazgeç", style: "cancel" },
        {
          text: "İptal et",
          style: "destructive",
          onPress: () =>
            cancel.mutate(
              { id: s.id, scope, reason: reason.trim() || undefined },
              {
                onSuccess: () => router.back(),
                onError: (e) => Alert.alert("Hata", errorMessage(e)),
              },
            ),
        },
      ],
    );
  }

  const showCredit =
    s.status === "scheduled" ||
    s.status === "completed" ||
    s.status === "no_show" ||
    s.creditState !== "none";
  const details = [
    LOCATION_LABELS[s.location.type] +
      (s.location.text ? ` · ${s.location.text}` : ""),
    s.seriesId ? "Her hafta" : null,
  ].filter(Boolean);

  return (
    <Screen
      withTopInset={false}
      refreshing={session.isRefetching}
      onRefresh={() => session.refetch()}
    >
      {/* What, when, where. */}
      <View style={{ gap: 4 }}>
        <Txt bold size={22}>
          {counterpartName(s)}
        </Txt>
        <Txt muted size={13}>
          {s.myRole === "trainer" ? "Öğrenciniz" : "Hocanız"}
        </Txt>
        <Txt size={16} style={{ marginTop: 6 }}>
          {formatDayLong(s.startsAt)} · {formatTime(s.startsAt)}-
          {formatTime(s.endsAt)}
        </Txt>
        <Txt muted>{details.join(" · ")}</Txt>
        {s.status !== "scheduled" ? (
          <View style={{ marginTop: 4 }}>
            <StatusBadge status={s.status} requestedByMe={s.requestedByMe} />
          </View>
        ) : null}
      </View>

      {/* The one thing to do now, if any. */}
      {s.canRespond ? (
        <Card>
          <Txt bold>Bu isteği yanıtlayın</Txt>
          {s.isSeriesRequest ? (
            <Txt muted size={13}>
              Her hafta tekrarlayan bir seri. Yanıtınız tüm seriye uygulanır.
            </Txt>
          ) : null}
          <ErrorText error={respond.error} />
          <Row>
            <View style={{ flex: 1 }}>
              <Button
                title="Kabul et"
                loading={respond.isPending && respond.variables?.accept}
                onPress={() => respond.mutate({ id: s.id, accept: true })}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Button
                variant="secondary"
                title="Reddet"
                onPress={() =>
                  respond.mutate(
                    { id: s.id, accept: false },
                    { onSuccess: () => router.back() },
                  )
                }
              />
            </View>
          </Row>
        </Card>
      ) : null}

      {s.canMarkAttendance ? (
        <Card>
          <Txt bold>Öğrenci geldi mi?</Txt>
          {s.status === "no_show" ? (
            <Txt muted size={13}>
              Gelmedi olarak işaretlendi. Yanlışsa düzeltebilirsiniz.
            </Txt>
          ) : null}
          <ErrorText error={attendance.error} />
          <Row>
            {s.status !== "completed" ? (
              <View style={{ flex: 1 }}>
                <Button
                  small
                  title="Geldi"
                  loading={
                    attendance.isPending && attendance.variables?.attended
                  }
                  onPress={() =>
                    attendance.mutate({ id: s.id, attended: true })
                  }
                />
              </View>
            ) : null}
            {s.status !== "no_show" ? (
              <View style={{ flex: 1 }}>
                <Button
                  small
                  variant="secondary"
                  title="Gelmedi"
                  loading={
                    attendance.isPending &&
                    attendance.variables?.attended === false
                  }
                  onPress={() =>
                    attendance.mutate({ id: s.id, attended: false })
                  }
                />
              </View>
            ) : null}
          </Row>
        </Card>
      ) : null}

      <WorkoutSection session={s} />

      {s.relationshipId ? (
        <Pressable
          onPress={() =>
            router.push({
              pathname: "/relationship/[id]",
              params: { id: s.relationshipId! },
            })
          }
          style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
        >
          <Card style={{ flexDirection: "row", alignItems: "center" }}>
            <View style={{ flex: 1, gap: 2 }}>
              <Txt bold>Paket</Txt>
              <Txt muted size={13}>
                {showCredit
                  ? CREDIT_LABELS[s.creditState]
                  : "Paket ve kalan haklar"}
              </Txt>
            </View>
            <Txt muted size={20}>
              ›
            </Txt>
          </Card>
        </Pressable>
      ) : null}

      {cancellable ? (
        cancelOpen ? (
          <Card>
            <Txt bold>Dersi iptal et</Txt>
            {s.lateCancelBurnsCredit ? (
              <Txt size={13} color={colors.warning}>
                Hocanızın iptal süresi geçti. Şimdi iptal ederseniz bu dersin
                hakkı yanar.
              </Txt>
            ) : null}
            <Field
              label="Neden (isteğe bağlı)"
              value={reason}
              onChangeText={setReason}
              placeholder="Örn. hastayım"
            />
            <Button
              variant="danger"
              title={s.seriesId ? "Sadece bu dersi iptal et" : "İptal et"}
              loading={cancel.isPending}
              onPress={() => confirmCancel("this")}
            />
            {s.seriesId ? (
              <Button
                variant="danger"
                title="Bu ve sonraki dersleri iptal et"
                onPress={() => confirmCancel("following")}
              />
            ) : null}
            <Button
              variant="secondary"
              title="Vazgeç"
              onPress={() => setCancelOpen(false)}
            />
          </Card>
        ) : (
          <Pressable
            onPress={() => setCancelOpen(true)}
            hitSlop={8}
            style={{ alignSelf: "center", paddingVertical: 12 }}
          >
            <Txt color={colors.danger}>Dersi iptal et</Txt>
          </Pressable>
        )
      ) : null}
    </Screen>
  );
}
