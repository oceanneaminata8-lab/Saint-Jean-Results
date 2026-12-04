// Profile and account security, for every role.
import React from "react";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import { View } from "react-native";
import { Screen } from "../../../ui/Screen";
import { Body, Button, Card, Heading, Hero, Info, Link, Pair } from "../../../ui/ui";
import { useAuth, useMe } from "../../../core/auth/AuthContext";
import { ROLE_LABEL } from "../../../domain/types";
import { useAction } from "../../../core/hooks/useApi";
import { useNavigation } from "@react-navigation/native";
import { me as meApi } from "../../../core/api/endpoints";
import { ProfileAvatar } from "../../../ui/ProfileAvatar";

export function ProfileScreen() {
  const me = useMe();
  const { signOut, reload } = useAuth();
  const navigation = useNavigation();
  const { busy, run } = useAction();
  const updatePhoto = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) throw Error("Allow photo-library access to choose a profile photo.");
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.6,
    });
    if (result.canceled) return;
    const asset = result.assets[0];
    if (!asset?.uri) throw Error("The selected photo could not be processed.");
    const processed = await ImageManipulator.manipulateAsync(
      asset.uri,
      [{ resize: { width: 256, height: 256 } }],
      { compress: 0.65, format: ImageManipulator.SaveFormat.JPEG, base64: true },
    );
    if (!processed.base64) throw Error("The selected photo could not be processed.");
    await meApi.updateProfilePicture(`data:image/jpeg;base64,${processed.base64}`);
    await reload();
  };
  return (
    <Screen>
      <Hero label={me.user.name} detail={`${ROLE_LABEL[me.user.role]} · Verified institutional identity`} value={me.student?.matricule ?? "Staff account"} />
      <Card>
        <Heading icon="person-circle-outline">Personal information</Heading>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
          <ProfileAvatar name={me.user.name} picture={me.user.profilePicture} size={72} />
          <View style={{ flex: 1, gap: 4 }}>
            <Body>{me.user.name}</Body>
            <Body small>Profile photo shown to administrators who manage your account.</Body>
          </View>
        </View>
        <Button
          secondary
          label={me.user.profilePicture ? "Change profile photo" : "Add profile photo"}
          icon="camera-outline"
          disabled={busy}
          onPress={() => run(updatePhoto, "Profile photo updated.", reload)}
        />
        {me.user.profilePicture && (
          <Button
            secondary
            label="Remove profile photo"
            icon="trash-outline"
            disabled={busy}
            onPress={() => run(() => meApi.updateProfilePicture(null), "Profile photo removed.", reload)}
          />
        )}
        <Pair label="Full name" value={me.user.name} />
        <Body small>{me.user.email}</Body>
        {me.student && <Pair label="Level" value={String(me.student.level)} />}
      </Card>
      <Card>
        <Heading icon="shield-checkmark-outline">Account security</Heading>
        <Pair label="Email verification" value={me.user.verified ? "Verified" : "Pending"} />
        <Pair label="Account status" value={me.user.status} />
        <Link onPress={() => navigation.navigate("ChangePassword")}>Change password</Link>
      </Card>
      <Info title="Need to correct your records?" text="Contact the academic office to update your identity or institutional email." />
      <Button secondary label="Sign out" icon="log-out-outline" onPress={() => run(signOut)} disabled={busy} />
    </Screen>
  );
}
