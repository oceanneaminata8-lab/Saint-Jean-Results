// Whether the server sends real email (smtp) or keeps it in the developer
// mailbox. Development helpers (test records, shown codes) are hidden as soon
// as real email is on. Fetched once and shared by every screen.
import { useEffect, useState } from "react";
import { system } from "../api/endpoints";

type Mode = "development" | "smtp" | "unknown";
let cached: Mode = "unknown";
let pending: Promise<Mode> | null = null;

export function useEmailMode(): Mode {
  const [mode, setMode] = useState<Mode>(cached);
  useEffect(() => {
    if (cached !== "unknown") return;
    pending ??= system.health().then(
      (h) => (cached = h.emailMode),
      () => {
        pending = null;
        return "unknown" as Mode;
      },
    );
    let live = true;
    pending.then((m) => live && setMode(m));
    return () => {
      live = false;
    };
  }, []);
  return mode;
}
