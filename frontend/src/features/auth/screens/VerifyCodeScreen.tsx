// FR3 Institutional email verification (one-time code, 25 minutes, 5 attempts).
import React, { useEffect, useRef, useState } from "react";
import { AppState, Text, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import { tr, useLang } from "../../../core/i18n/i18n";
import { auth } from "../../../core/api/endpoints";
import { useAction } from "../../../core/hooks/useApi";
import { GradientButton, glass } from "../../../ui/auth/AuthKit";
import { AuthScreen, GlassButton, GlassCard, GlassCodeInput, TextLink } from "../../../ui/auth/AuthLayout";
import type { ScreenProps } from "../../../app/navigation/types";

const RESEND_SECONDS = 60;
const CODE_SECONDS = 25 * 60; // matches CODE_MINUTES on the server
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export function VerifyCodeScreen({ navigation, route }: ScreenProps<"VerifyCode">) {
  useLang();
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
  // Live validity counter, restarted whenever a new code is sent (a new challenge).
  const [left, setLeft] = useState(CODE_SECONDS);
  useEffect(() => {
    const end = Date.now() + CODE_SECONDS * 1000;
    setLeft(CODE_SECONDS);
    const t = setInterval(() => setLeft(Math.max(0, Math.round((end - Date.now()) / 1000))), 1000);
    return () => clearInterval(t);
  }, [challenge]);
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
      title={tr("Check your inbox", "Consultez votre boîte de réception")}
      subtitle={tr("Enter the six-digit code we sent to", "Saisissez le code à six chiffres envoyé à")}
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
      <Text
        style={{ fontSize: 13, lineHeight: 19, color: left ? glass.muted : "#C0392B", textAlign: "center", fontVariant: ["tabular-nums"] }}
      >
        {left ? tr(`Code valid for ${clock(left)} · five attempts`, `Code valide pendant ${clock(left)} · cinq tentatives`) : tr("This code has expired. Send a new code.", "Ce code a expiré. Demandez un nouveau code.")}
      </Text>

      <GradientButton label={busy ? tr("Checking…", "Vérification…") : tr("Confirm email", "Confirmer l'adresse e-mail")} icon="checkmark" disabled={busy || code.length !== 6} onPress={confirm} />
      <GlassButton
        label={wait > 0 ? tr(`Send a new code in ${clock(wait)}`, `Renvoyer un code dans ${clock(wait)}`) : tr("Send a new code", "Envoyer un nouveau code")}
        icon={wait > 0 ? "time-outline" : "refresh-outline"}
        disabled={busy || wait > 0}
        onPress={() =>
          run(async () => {
            setChallenge(await auth.requestCode(purpose, email, student));
            setCode("");
            setWait(RESEND_SECONDS);
            setInfo(tr("A new code is on its way. Only the latest code works.", "Un nouveau code est en route. Seul le dernier code est valide."));
          })
        }
      />

      <GlassCard
        icon="help-circle-outline"
        title={tr("No code yet?", "Pas encore de code ?")}
        text={tr("It usually arrives within a minute. Check the spam or junk folder, and make sure the address matches your official record. Never share this code: the school will never ask you for it.", "Il arrive généralement en moins d'une minute. Vérifiez le dossier des courriers indésirables et assurez-vous que l'adresse correspond à votre dossier officiel. Ne communiquez jamais ce code : l'établissement ne vous le demandera jamais.")}
      />
      <TextLink onPress={() => navigation.goBack()}>{tr("Change email address", "Modifier l'adresse e-mail")}</TextLink>
    </AuthScreen>
  );
}
