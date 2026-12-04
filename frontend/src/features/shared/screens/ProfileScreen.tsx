// Profile and account security, for every role.
import React from "react";
import { Screen } from "../../../ui/Screen";
import { Body, Button, Card, Heading, Hero, Info, Link, Pair } from "../../../ui/ui";
import { useAuth, useMe } from "../../../core/auth/AuthContext";
import { ROLE_LABEL } from "../../../domain/types";
import { useAction } from "../../../core/hooks/useApi";
import { useNavigation } from "@react-navigation/native";

export function ProfileScreen() {
  const me = useMe();
  const { signOut } = useAuth();
  const navigation = useNavigation();
  const { busy, run } = useAction();
  return (
    <Screen>
      <Hero label={me.user.name} detail={`${ROLE_LABEL[me.user.role]} · Verified institutional identity`} value={me.student?.matricule ?? "Staff account"} />
      <Card>
        <Heading icon="person-circle-outline">Personal information</Heading>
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
