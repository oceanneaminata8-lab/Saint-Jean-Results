// Data hooks for screens: useQuery loads (and reloads when the screen regains
// focus); useAction runs a mutation with a busy flag and a user-facing notice.
import { useCallback, useEffect, useRef, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import { useLang } from "../i18n/i18n";

export function useQuery<T>(load: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const loader = useRef(load);
  loader.current = load;
  const generation = useRef(0);
  // Server texts (official titles, descriptions) follow the language: reload when it changes.
  const { lang } = useLang();

  const reload = useCallback(async () => {
    const run = ++generation.current;
    setLoading(true);
    try {
      const next = await loader.current();
      if (run === generation.current) {
        setData(next);
        setError("");
      }
    } catch (e) {
      if (run === generation.current) setError((e as Error).message);
    } finally {
      if (run === generation.current) setLoading(false);
    }
  }, []);

  // Reload when the inputs change (the initial load comes from the focus effect).
  const mounted = useRef(false);
  useEffect(() => {
    if (mounted.current) reload();
    mounted.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, lang]);
  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );
  return { data, error, loading, reload, setData };
}

export function useAction() {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [noticeTone, setNoticeTone] = useState<"success" | "error" | "info">("info");
  const setNoticeMessage = useCallback((message: string, tone: "success" | "error" | "info" = "info") => {
    setNotice(message);
    setNoticeTone(message ? tone : "info");
  }, []);
  const run = useCallback(
    async (action: () => Promise<unknown>, success = "", after?: () => unknown) => {
      if (busy) return false;
      setBusy(true);
      setNoticeMessage("");
      try {
        await action();
        // An empty success message keeps a notice the action set itself.
        if (success) setNoticeMessage(success, "success");
        await after?.();
        return true;
      } catch (e) {
        setNoticeMessage((e as Error).message, "error");
        return false;
      } finally {
        setBusy(false);
      }
    },
    [busy, setNoticeMessage],
  );
  return { busy, notice, noticeTone, setNotice: setNoticeMessage, run };
}
