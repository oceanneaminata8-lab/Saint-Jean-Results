// Audit context: append-only audit trail (FR16, NFR9).
import { collection, str, strOrNull, enumOf, date } from "./types.mjs";

export const auditLogs = collection({
  name: "auditLogs",
  description: "Append-only record of every sensitive operation. Readable by Administrators only.",
  required: ["userId", "role", "action", "resourceId", "timestamp", "result"],
  properties: {
    userId: str("→ users._id, or 'system'"),
    userName: strOrNull("Name at the time of the action"),
    role: str("Role at the time of the action"),
    action: str("e.g. MARK_PUBLISHED"),
    resourceId: str("Affected record"),
    oldValue: {},
    newValue: {},
    timestamp: date("When"),
    result: enumOf(["SUCCESS", "DENIED"], "Outcome"),
  },
  indexes: [[{ timestamp: -1 }], [{ resourceId: 1, timestamp: -1 }], [{ userId: 1, timestamp: -1 }], [{ action: 1, timestamp: -1 }]],
});
