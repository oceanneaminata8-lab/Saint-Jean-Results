// FR3 Institutional email verification (one-time code, 10 minutes, 5 attempts).
import React, { useEffect, useRef, useState } from "react";
import { AppState, Text, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import { auth } from "../../../core/api/endpoints";
import { useAction } from "../../../core/hooks/useApi";
import { GradientButton, glass } from "../../../ui/auth/AuthKit";
import { AuthScreen, GlassButton, GlassCard, GlassCodeInput, TextLink } from "../../../ui/auth/AuthLayout";
import type { ScreenProps } from "../../../app/navigation/types";

const RESEND_SECONDS = 60;
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export function VerifyCodeScreen({ navigation, route }: ScreenProps<"VerifyCode">) {
  const { purpose, email, student } = route.params;
  const [challenge, setChallenge] = useState(route.params.challenge);
  const [code, setCode] = useState("");
  const [info, setInfo] = useState("");
  const { busy, notice, setNotice, run } = useAction();
  // The server accepts a new code request once a minute.
  const [wait, setWait] = useState(RESEND_SECONDS);
  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);
  // The last code sent to the server: a stale copy of it in the clipboard is never re-filled (attempts are limited).
  const tried = useRef("");
  const confirm = () => {
    if (code.length !== 6 || busy) return;
    tried.current = code;
    run(async () => {
      const { activationToken } = await auth.verify(challenge.challengeId, code);
      navigation.replace("SetPassword", { purpose, challengeId: challenge.challengeId, activationToken });
    });
  };
  // An app cannot read the mailbox, so when the student copies the code in the mail app and comes back, fill it in.
  useEffect(() => {
    const sub = AppState.addEventListener("change", async (state) => {
      if (state !== "active") return;
      try {
        const found = (await Clipboard.getStringAsync()).match(/\b(\d{6})\b/)?.[1];
        if (found && found !== tried.current) setCode(found);
      } catch {}
    });
    return () => sub.remove();
  }, []);
  // Six digits typed, pasted or auto-filled: confirm without another tap.
  useEffect(() => {
    if (code.length === 6) confirm();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  return (
    <AuthScreen
      icon="mail-open-outline"
      title="Check your inbox"
      subtitle="Enter the six-digit code we sent to"
      onBack={() => navigation.goBack()}
      info={info}
      onDismissInfo={() => setInfo("")}
      error={notice}
      onDismissError={() => setNotice("")}
    >
      <View style={{ alignItems: "center", marginTop: -8 }}>
        <Text style={{ fontSize: 16, fontWeight: "700", color: glass.ink, textAlign: "center" }} selectable>
          {email}
        </Text>
      </View>

      <GlassCodeInput
        value={code}
        onChange={(v) => {
          setCode(v);
          if (notice) setNotice("");
        }}
      />
      <Text style={{ fontSize: 13, lineHeight: 19, color: glass.muted, textAlign: "center" }}>The code expires after 10 minutes and allows five attempts.</Text>

      <GradientButton label={busy ? "Checking…" : "Confirm email"} icon="checkmark" disabled={busy || code.length !== 6} onPress={confirm} />
      <GlassButton
        label={wait > 0 ? `Send a new code in ${clock(wait)}` : "Send a new code"}
        icon={wait > 0 ? "time-outline" : "refresh-outline"}
        disabled={busy || wait > 0}
        onPress={() =>
          run(async () => {
            setChallenge(await auth.requestCode(purpose, email, student));
            setCode("");
            setWait(RESEND_SECONDS);
            setInfo("A new code is on its way. Only the latest code works.");
          })
        }
      />

      <GlassCard
        icon="help-circle-outline"
        title="No code yet?"
        text="It usually arrives within a minute. Check the spam or junk folder, and make sure the address matches your official record. Never share this code: the school will never ask you for it."
      />
      <TextLink onPress={() => navigation.goBack()}>Change email address</TextLink>
    </AuthScreen>
  );
}
