// Communication context: notifications, mark enquiries and the email outbox.
import { collection, str, strOrNull, bool, int, enumOf, dateOrNull } from "./types.mjs";

export const notifications = collection({
  name: "notifications",
  description: "Private in-app notifications of a student.",
  required: ["studentId", "title", "body", "read"],
  properties: { studentId: str("→ students._id"), title: str("Title"), body: str("Text"), read: bool("Read") },
  indexes: [[{ studentId: 1, createdAt: -1 }]],
});

export const enquiries = collection({
  name: "enquiries",
  description: "A student's report of a suspected error on one of their published marks.",
  required: ["studentId", "markId", "message", "status"],
  properties: {
    studentId: str("→ students._id"),
    markId: str("→ marks._id"),
    message: str("Student's description"),
    status: enumOf(["OPEN", "RESOLVED"], "State"),
    response: strOrNull("Results Officer's answer"),
    resolvedBy: strOrNull("→ users._id"),
    resolvedAt: dateOrNull("Answer time"),
  },
  indexes: [[{ studentId: 1, createdAt: -1 }], [{ status: 1, createdAt: -1 }]],
});

export const mailOutbox = collection({
  name: "mailOutbox",
  description: "Emails queued inside business transactions, delivered by a background worker.",
  required: ["to", "subject", "body", "status", "attempts"],
  properties: {
    to: str("Recipient"),
    subject: str("Subject"),
    body: str("Text (replaced once delivered)"),
    status: enumOf(["PENDING", "SENT", "FAILED", "DEVELOPMENT_INBOX"], "Delivery state"),
    attempts: int("Delivery attempts"),
    sentAt: dateOrNull("Delivery time"),
    lastAttemptAt: dateOrNull("Last attempt"),
  },
  indexes: [[{ status: 1, attempts: 1 }], [{ createdAt: -1 }]],
});
