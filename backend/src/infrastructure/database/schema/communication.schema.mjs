// Communication context: notifications, mark enquiries and the email outbox.
import { collection, str, strOrNull, bool, int, enumOf, dateOrNull, refs, object } from "./types.mjs";

export const notifications = collection({
  name: "notifications",
  description: "Private in-app notifications of a student.",
  required: ["studentId", "title", "body", "read"],
  properties: {
    studentId: str("→ students._id"),
    title: str("Title"),
    body: str("Text"),
    read: bool("Read"),
    kind: enumOf(["RESULT", "FINAL", "POSITION", "ATTESTATION", "PROGRAMME", "REPORT"], "What the update is about"),
    push: enumOf(["PENDING", "DONE"], "Phone push delivery; absent on old rows"),
    link: { bsonType: "object", description: "Screen the notification opens: { screen, params }" },
  },
  indexes: [[{ studentId: 1, createdAt: -1 }]],
});

export const enquiries = collection({
  name: "enquiries",
  description: "A student's report, filed to the office in charge: marks → Results Officer, record → Administrator, course → Course Administrator.",
  required: ["studentId", "message", "status"],
  properties: {
    studentId: str("→ students._id"),
    category: enumOf(["MARK", "RECORD", "COURSE"], "Type of report; absent on old rows = MARK"),
    reference: str("Report number RPT-YYYY-XXXXXX (absent on old rows)"),
    markIds: refs("→ marks._id (MARK reports: one or more)"),
    courseIds: refs("→ courses._id (COURSE reports: one or more, optional)"),
    markId: strOrNull("→ marks._id (old rows)"),
    courseId: strOrNull("→ courses._id (old rows)"),
    attachment: object("Optional proof { fileName, mimeType, size } (bytes in reportAttachments)"),
    message: str("Student's description"),
    status: enumOf(["OPEN", "RESOLVED"], "State"),
    response: strOrNull("Answer of the office in charge"),
    resolvedBy: strOrNull("→ users._id"),
    resolvedAt: dateOrNull("Answer time"),
  },
  indexes: [
    [{ studentId: 1, createdAt: -1 }],
    [{ status: 1, createdAt: -1 }],
    [{ reference: 1 }, { unique: true, partialFilterExpression: { reference: { $type: "string" } } }],
  ],
});

// The proof a student attached to a report (same _id as the report).
export const reportAttachments = collection({
  name: "reportAttachments",
  description: "Optional proof attached to a student report: PDF, JPEG or PNG, up to 5 MB.",
  required: ["fileName", "mimeType", "size", "data"],
  properties: {
    fileName: str("Original file name"),
    mimeType: enumOf(["application/pdf", "image/jpeg", "image/png"], "File type"),
    size: int("Bytes", { minimum: 1 }),
    data: { bsonType: "binData", description: "File bytes" },
  },
});

export const mailOutbox = collection({
  name: "mailOutbox",
  description: "Emails queued inside business transactions, delivered by a background worker.",
  required: ["to", "subject", "body", "status", "attempts"],
  properties: {
    to: str("Recipient"),
    subject: str("Subject"),
    body: str("Text (replaced once delivered)"),
    lang: enumOf(["en", "fr"], "Language of the message (subject, body and template labels)"),
    details: { bsonType: "object", description: "Template data: code expiry and the student's programme (never the code)" },
    status: enumOf(["PENDING", "SENT", "FAILED", "DEVELOPMENT_INBOX"], "Delivery state"),
    attempts: int("Delivery attempts"),
    sentAt: dateOrNull("Delivery time"),
    lastAttemptAt: dateOrNull("Last attempt"),
  },
  indexes: [[{ status: 1, attempts: 1 }], [{ createdAt: -1 }]],
});
