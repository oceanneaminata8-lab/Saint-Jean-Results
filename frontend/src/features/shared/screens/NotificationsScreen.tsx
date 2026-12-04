// Private notifications (publication of marks, finals, positions, replies).
import React from "react";
import { Pressable } from "react-native";
import { Screen } from "../../../ui/Screen";
import { Body, Card, Heading, Info, ui } from "../../../ui/ui";
import { useAuth, useMe } from "../../../core/auth/AuthContext";
import { me as meApi } from "../../../core/api/endpoints";
import { useAction } from "../../../core/hooks/useApi";

export function NotificationsScreen() {
  const me = useMe();
  const { reload } = useAuth();
  const { notice, noticeTone, setNotice, run } = useAction();
  return (
    <Screen onRefresh={reload} notice={notice} noticeTone={noticeTone} onDismissNotice={() => setNotice("")}>
      {me.notifications.length ? (
        me.notifications.map((n) => (
          <Pressable
            key={n.id}
            onPress={() => !n.read && run(() => meApi.readNotification(n.id), "", reload)}
            style={({ pressed }) => [!n.read && ui.rowSelected, pressed && ui.pressFeedback]}
          >
            <Card tone={n.read ? "white" : "soft"}>
              <Heading icon={n.read ? "notifications-outline" : "notifications"}>{n.title}</Heading>
              <Body>{n.body}</Body>
              <Body small>
                {new Date(n.createdAt).toLocaleString()} · {n.read ? "Read" : "Unread · tap to mark as read"}
              </Body>
            </Card>
          </Pressable>
        ))
      ) : (
        <Info title="You’re up to date" text="Publication updates and replies from the academic office will appear here." />
      )}
    </Screen>
  );
}
