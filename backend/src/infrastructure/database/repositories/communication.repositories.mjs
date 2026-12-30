// Communication context repositories.
import { Repository } from "./base.repository.mjs";

export class NotificationRepository extends Repository {
  constructor(db, clock) {
    super(db, "notifications", clock);
  }
  latestOf(studentId) {
    return this.find({ studentId }, { sort: { createdAt: -1 }, limit: 100 });
  }
}

export class EnquiryRepository extends Repository {
  constructor(db, clock) {
    super(db, "enquiries", clock);
  }
}

export class ReportAttachmentRepository extends Repository {
  constructor(db, clock) {
    super(db, "reportAttachments", clock);
  }
}

export class MailOutboxRepository extends Repository {
  constructor(db, clock) {
    super(db, "mailOutbox", clock);
  }
  queue({ id, to, subject, body, details = null, lang = "en" }, options) {
    return this.insert({ _id: id, to, subject, body, lang, ...(details ? { details } : {}), status: "PENDING", attempts: 0 }, options);
  }
  pending(limit = 50) {
    return this.find({ status: "PENDING", attempts: { $lt: 5 } }, { limit });
  }
}
