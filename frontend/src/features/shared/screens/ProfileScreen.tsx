// Profile and account security, for every role.
import React from "react";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Screen } from "../../../ui/Screen";
import { Body, Card, Chips, Heading, Info, colors } from "../../../ui/ui";
import { useAuth, useMe } from "../../../core/auth/AuthContext";
import { ROLE_LABEL, type Role } from "../../../domain/types";
import { useAction, useQuery } from "../../../core/hooks/useApi";
import { useNavigation } from "@react-navigation/native";
import { me as meApi, student as studentApi } from "../../../core/api/endpoints";
import { setActingRole } from "../../../core/api/client";
import { tr, useLang, type Lang } from "../../../core/i18n/i18n";
import { Ionicons } from "@expo/vector-icons";
import { SignOutLink } from "../../../ui/SignOutLink";
import { StudentIdCard } from "../../../ui/StudentIdCard";
import { ProfileAvatar } from "../../../ui/ProfileAvatar";

export function ProfileScreen() {
  const me = useMe();
  const { reload } = useAuth();
  const { lang, setLang } = useLang();
  const navigation = useNavigation();
  const { busy, notice, noticeTone, setNotice, run } = useAction();
  // Batch, section and programme come from the student status, not from the sign-in record.
  const { data: status } = useQuery(async () => (me.student ? studentApi.status() : null));
  // A new photo is previewed on the card and saved only after the student confirms it.
  const [pending, setPending] = React.useState<string | null>(null);
  const updatePhoto = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) throw Error(tr("Allow photo-library access to choose a profile photo.", "Autorisez l'accès à la photothèque pour choisir une photo de profil."));
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.6,
    });
    if (result.canceled) return null;
    const asset = result.assets[0];
    if (!asset?.uri) throw Error(tr("The selected photo could not be processed.", "La photo sélectionnée n'a pas pu être traitée."));
    const processed = await ImageManipulator.manipulateAsync(
      asset.uri,
      [{ resize: { width: 256, height: 256 } }],
      { compress: 0.65, format: ImageManipulator.SaveFormat.JPEG, base64: true },
    );
    if (!processed.base64) throw Error(tr("The selected photo could not be processed.", "La photo sélectionnée n'a pas pu être traitée."));
    return `data:image/jpeg;base64,${processed.base64}`;
  };
  const savePending = () =>
    run(async () => {
      await meApi.updateProfilePicture(pending);
      setPending(null);
    }, tr("Profile photo updated.", "Photo de profil mise à jour."), reload);
  // Same quiet photo control for every role: preview first, then Save or Cancel.
  const photoActions = pending ? (
    <View style={st.mini}>
      <Pressable onPress={savePending} disabled={busy} hitSlop={10} accessibilityRole="button">
        <Text style={[st.miniText, st.miniOn]}>{tr("Save", "Enregistrer")}</Text>
      </Pressable>
      <Pressable onPress={() => setPending(null)} disabled={busy} hitSlop={10} accessibilityRole="button">
        <Text style={st.miniText}>{tr("Cancel", "Annuler")}</Text>
      </Pressable>
    </View>
  ) : (
    <Pressable
      onPress={() => run(async () => { const photo = await updatePhoto(); if (photo) setPending(photo); })}
      disabled={busy}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={tr("Change profile photo", "Changer la photo de profil")}
      style={st.mini}
    >
      <Ionicons name="camera-outline" size={13} color="#1E4FD6" />
      <Text style={[st.miniText, st.miniOn]}>{tr("Change", "Modifier")}</Text>
    </Pressable>
  );
  const active = me.user.status === "ACTIVE";
  return (
    <Screen notice={notice} noticeTone={noticeTone} onDismissNotice={() => setNotice("")}>
      {me.student ? (
        <StudentIdCard
          year={status?.intake ?? "…"}
          matricule={me.student.matricule}
          name={me.user.name}
          filiere={status?.degree ?? "…"}
          specialite={status?.program ?? "…"}
          level={status?.level ? String(status.level) : String(me.student.level)}
          section={status?.language ?? "UNASSIGNED"}
          sex={status?.sex}
          birthDate={status?.birthDate}
          birthPlace={status?.birthPlace}
          picture={pending ?? me.user.profilePicture}
          photoActions={photoActions}
        />
      ) : (
        <Card tone="blue">
          <View style={st.identity}>
            <View style={{ alignItems: "center", gap: 8 }}>
              <ProfileAvatar name={me.user.name} picture={pending ?? me.user.profilePicture} size={88} />
              <View style={st.onBlue}>{photoActions}</View>
            </View>
            <View style={{ flex: 1, gap: 8 }}>
              <Text style={st.name} numberOfLines={2}>{me.user.name}</Text>
              <View style={st.pills}>
                <Text style={st.pill}>{ROLE_LABEL[me.user.role]}</Text>
                <Text style={st.pill}>Saint Jean Ingénieur</Text>
              </View>
            </View>
          </View>
        </Card>
      )}
      {(me.user.roles?.length ?? 0) > 1 && (
        <Card>
          <Heading icon="swap-horizontal-outline">{tr("Act as", "Agir en tant que")}</Heading>
          <Body small>{tr("This account holds several roles. The tabs follow the role you choose.", "Ce compte détient plusieurs rôles. Les onglets suivent le rôle que vous choisissez.")}</Body>
          <Chips
            items={me.user.roles!}
            labels={Object.fromEntries(me.user.roles!.map((r: Role) => [r, ROLE_LABEL[r]]))}
            value={me.user.role}
            onChange={(role) => {
              setActingRole(role === me.user.roles![0] ? null : role);
              run(reload);
            }}
          />
        </Card>
      )}
      <Card>
        <Heading icon="language-outline">{tr("Language", "Langue")}</Heading>
        <Body small>{tr("The app, emails and notifications use this language.", "L'application, les e-mails et les notifications utilisent cette langue.")}</Body>
        <Chips<Lang>
          items={["en", "fr"]}
          labels={{ en: "English", fr: "Français" }}
          value={lang}
          onChange={(next) => {
            setLang(next);
            run(() => meApi.setLanguage(next));
          }}
        />
      </Card>
      <Body small>{tr("Your photo is visible to the administrators who manage your account, never to other students.", "Votre photo est visible des administrateurs qui gèrent votre compte, jamais des autres étudiants.")}</Body>
      <Card>
        <Heading icon="settings-outline">{tr("Account", "Compte")}</Heading>
        <Row icon="mail-outline" label={tr("Email", "E-mail")} value={me.user.email} />
        <Row icon="shield-checkmark-outline" label={tr("Email verification", "Vérification de l'e-mail")} value={me.user.verified ? tr("Verified", "Vérifiée") : tr("Pending", "En attente")} tone={me.user.verified ? "ok" : "warn"} />
        <Row icon="person-circle-outline" label={tr("Account status", "Statut du compte")} value={active ? tr("Active", "Actif") : tr("Disabled", "Désactivé")} tone={active ? "ok" : "warn"} />
        <Row icon="key-outline" label={tr("Password", "Mot de passe")} value={tr("Change", "Modifier")} onPress={() => navigation.navigate("ChangePassword")} last />
      </Card>
      <Info title={tr("Need to correct your records?", "Une information à corriger dans votre dossier ?")} text={tr("Contact the academic office to update your identity or institutional email.", "Contactez le service de la scolarité pour mettre à jour votre identité ou votre e-mail institutionnel.")} />
      <SignOutLink />
    </Screen>
  );
}

// One line of the account list: icon, label, value (a status badge when `tone` is set), chevron when it opens a screen.
function Row({ icon, label, value, tone, onPress, last = false }: { icon: React.ComponentProps<typeof Ionicons>["name"]; label: string; value: string; tone?: "ok" | "warn"; onPress?: () => void; last?: boolean }) {
  const body = (
    <View style={[st.row, !last && st.rowLine]}>
      <Ionicons name={icon} size={19} color="#3A5BA8" />
      <Text style={st.rowLabel}>{label}</Text>
      {tone ? (
        <Text style={[st.badge, tone === "ok" ? st.badgeOk : st.badgeWarn]}>{value}</Text>
      ) : (
        <Text style={[st.rowValue, onPress && { color: "#1E4FD6" }]} numberOfLines={1}>{value}</Text>
      )}
      {onPress && <Ionicons name="chevron-forward" size={16} color="#8A99B8" />}
    </View>
  );
  return onPress ? (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${label}: ${value}`} style={({ pressed }) => pressed && { opacity: 0.6 }}>
      {body}
    </Pressable>
  ) : (
    body
  );
}

const st = StyleSheet.create({
  mini: { flexDirection: "row", alignItems: "center", gap: 8 },
  miniText: { fontSize: 12, fontWeight: "700", color: "#5A6B58" },
  miniOn: { color: "#1E4FD6" },
  identity: { flexDirection: "row", alignItems: "center", gap: 16 },
  name: { color: "#FFFFFF", fontSize: 22, fontWeight: "800", letterSpacing: -0.3 },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  pill: { color: "#FFFFFF", fontSize: 12, fontWeight: "800", paddingVertical: 4, paddingHorizontal: 10, borderRadius: 12, overflow: "hidden", backgroundColor: "rgba(255,255,255,0.2)" },
  onBlue: { backgroundColor: "rgba(255,255,255,0.92)", borderRadius: 12, paddingVertical: 3, paddingHorizontal: 10 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48, paddingVertical: 8 },
  rowLine: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: "rgba(120,140,180,0.35)" },
  rowLabel: { fontSize: 14, fontWeight: "600", color: "#4A5E82" },
  rowValue: { flex: 1, textAlign: "right", fontSize: 14, fontWeight: "700", color: colors.ink },
  badge: { marginLeft: "auto", fontSize: 12, fontWeight: "800", paddingVertical: 3, paddingHorizontal: 10, borderRadius: 10, overflow: "hidden" },
  badgeOk: { color: "#0B6B3A", backgroundColor: "#D7F5E4" },
  badgeWarn: { color: "#8A5A00", backgroundColor: "#FFF1CC" },
});
