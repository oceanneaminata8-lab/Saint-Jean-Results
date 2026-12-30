// Private notifications (publication of marks, finals, positions, replies). Tapping one opens the update.
import React, { useState } from "react";
import { Pressable } from "react-native";
import { Screen } from "../../../ui/Screen";
import { Body, Card, Chips, Heading, Info, Tag, ui, type IconName } from "../../../ui/ui";
import { useAuth, useMe } from "../../../core/auth/AuthContext";
import { me as meApi } from "../../../core/api/endpoints";
import { useAction } from "../../../core/hooks/useApi";
import { locale, tr, useLang } from "../../../core/i18n/i18n";
import type { Notification, NotificationKind } from "../../../domain/types";
import type { ScreenProps } from "../../../app/navigation/types";

const KIND: Record<NotificationKind, { icon: IconName; label: string }> = {
  RESULT: { icon: "school-outline", get label() { return tr("Course result", "Résultat de cours"); } },
  FINAL: { icon: "ribbon-outline", get label() { return tr("Final result", "Résultat final"); } },
  POSITION: { icon: "podium-outline", get label() { return tr("Class position", "Rang dans la classe"); } },
  ATTESTATION: { icon: "document-text-outline", get label() { return tr("Attestation", "Attestation"); } },
  PROGRAMME: { icon: "book-outline", get label() { return tr("Programme", "Programme"); } },
  REPORT: { icon: "chatbubbles-outline", get label() { return tr("Report reply", "Réponse à un signalement"); } },
};
type Filter = "ALL" | "UNREAD" | "READ";

export function NotificationsScreen({ navigation }: ScreenProps<"Notifications">) {
  useLang();
  const me = useMe();
  const { reload } = useAuth();
  const { notice, noticeTone, setNotice, run } = useAction();
  const [filter, setFilter] = useState<Filter>("ALL");
  const all = me.notifications;
  const unread = all.filter((n) => !n.read).length;
  const shown = all.filter((n) => filter === "ALL" || (filter === "UNREAD") === !n.read);
  const open = (n: Notification) =>
    run(async () => {
      if (!n.read) await meApi.readNotification(n.id);
      // Links come from the server; the navigator ignores a screen it does not have.
      if (n.link?.screen) (navigation.navigate as (screen: string, params?: object) => void)(n.link.screen, n.link.params);
    }, "", reload);
  return (
    <Screen onRefresh={reload} notice={notice} noticeTone={noticeTone} onDismissNotice={() => setNotice("")}>
      <Chips<Filter>
        items={["ALL", "UNREAD", "READ"]}
        labels={{ ALL: tr(`All · ${all.length}`, `Toutes · ${all.length}`), UNREAD: tr(`Unread · ${unread}`, `Non lues · ${unread}`), READ: tr(`Read · ${all.length - unread}`, `Lues · ${all.length - unread}`) }}
        value={filter}
        onChange={setFilter}
      />
      {shown.length ? (
        shown.map((n) => {
          const kind = n.kind ? KIND[n.kind] : null;
          return (
            <Pressable
              key={n.id}
              onPress={() => open(n)}
              accessibilityRole="button"
              accessibilityLabel={`${n.read ? "" : tr("Unread. ", "Non lue. ")}${n.title}${n.link ? tr(". Opens the update", ". Ouvre la mise à jour") : ""}`}
              style={({ pressed }) => [!n.read && ui.rowSelected, pressed && ui.pressFeedback]}
            >
              <Card tone={n.read ? "white" : "soft"}>
                <Heading icon={kind?.icon ?? (n.read ? "notifications-outline" : "notifications")}>{n.title}</Heading>
                <Tag value={n.read ? "PUBLISHED" : "PENDING"} label={`${kind ? `${kind.label} · ` : ""}${n.read ? tr("Read", "Lue") : tr("Unread", "Non lue")}`} />
                <Body>{n.body}</Body>
                <Body small>
                  {new Date(n.createdAt).toLocaleString(locale())} · {n.link ? tr("Tap to open", "Appuyez pour ouvrir") : n.read ? tr("Read", "Lue") : tr("Tap to mark as read", "Appuyez pour marquer comme lue")}
                </Body>
              </Card>
            </Pressable>
          );
        })
      ) : (
        <Info
          title={filter === "UNREAD" ? tr("No unread updates", "Aucune mise à jour non lue") : tr("You’re up to date", "Vous êtes à jour")}
          text={tr("Publication updates and replies from the academic offices will appear here.", "Les mises à jour de publication et les réponses des services académiques apparaîtront ici.")}
        />
      )}
    </Screen>
  );
}
