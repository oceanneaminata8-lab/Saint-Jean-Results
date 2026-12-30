// Phone push notifications through the Expo push service. Only the title leaves the server:
// marks, averages and ranks stay in the app, behind the sign-in.
const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
const MAX_MESSAGES = 100; // per request (Expo limit)
const RETRY_MS = 60 * 60 * 1000;

const BODY = { en: "Open Saint Jean Results to read it.", fr: "Ouvrez Saint Jean Résultats pour en savoir plus." };

let running = null;
export function kickPush(ctx) {
  running ??= deliverPush(ctx)
    .catch((error) => console.error("Push delivery failed:", error.message))
    .finally(() => (running = null));
  return running;
}

export async function deliverPush(ctx, send = fetch) {
  const { notifications, users } = ctx.repos;
  const rows = await notifications.find({ push: "PENDING" }, { sort: { createdAt: 1 }, limit: MAX_MESSAGES });
  if (!rows.length) return;
  const owners = await users.find(
    { studentId: { $in: rows.map((r) => r.studentId) }, status: "ACTIVE", "pushTokens.0": { $exists: true } },
    { projection: { studentId: 1, pushTokens: 1, language: 1 } },
  );
  const messages = rows.flatMap((row) => {
    const owner = owners.find((u) => u.studentId === row.studentId);
    return (owner?.pushTokens ?? []).map((to) => ({ to, title: row.title, body: BODY[owner.language] ?? BODY.en, sound: "default" }));
  });
  const done = (ids) => notifications.updateMany({ _id: { $in: ids } }, { $set: { push: "DONE" } });
  try {
    for (let i = 0; i < messages.length; i += MAX_MESSAGES) {
      const chunk = messages.slice(i, i + MAX_MESSAGES);
      const response = await send(EXPO_PUSH_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(chunk),
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) throw Error(`Expo push service answered ${response.status}`);
      const { data = [] } = await response.json();
      // The app was uninstalled or the phone changed: forget the device.
      const gone = chunk.filter((_, n) => data[n]?.details?.error === "DeviceNotRegistered").map((m) => m.to);
      if (gone.length) await users.updateMany({ pushTokens: { $in: gone } }, { $pull: { pushTokens: { $in: gone } } });
    }
  } catch (error) {
    // Kept for the next run, but an old update is no longer worth a buzz.
    await done(rows.filter((r) => ctx.clock() - r.createdAt.getTime() > RETRY_MS).map((r) => r._id));
    throw error;
  }
  await done(rows.map((r) => r._id));
}
