// Builds every repository for one database.
import { UserRepository, RefreshTokenRepository, VerificationRepository, RateLimitRepository } from "./identity.repositories.mjs";
import {
  AcademicYearRepository,
  SemesterRepository,
  ProgramRepository,
  ProgrammeVersionRepository, ProgrammeDocumentRepository,
  TeachingUnitRepository,
  BatchRepository,
  CourseRepository,
  AssessmentRepository,
} from "./academic.repositories.mjs";
import { StudentRepository } from "./students.repository.mjs";
import { MarkRepository, AuthorisationRepository } from "./marks.repositories.mjs";
import { FinalResultRepository, AttestationRepository } from "./results.repository.mjs";
import { AuditRepository } from "./audit.repository.mjs";
import { NotificationRepository, EnquiryRepository, ReportAttachmentRepository, MailOutboxRepository } from "./communication.repositories.mjs";

export function createRepositories(db, clock) {
  return {
    users: new UserRepository(db, clock),
    refreshTokens: new RefreshTokenRepository(db, clock),
    verifications: new VerificationRepository(db, clock),
    rateLimits: new RateLimitRepository(db, clock),
    years: new AcademicYearRepository(db, clock),
    semesters: new SemesterRepository(db, clock),
    programs: new ProgramRepository(db, clock),
    programmeVersions: new ProgrammeVersionRepository(db, clock),
    programmeDocuments: new ProgrammeDocumentRepository(db, clock),
    teachingUnits: new TeachingUnitRepository(db, clock),
    batches: new BatchRepository(db, clock),
    courses: new CourseRepository(db, clock),
    assessments: new AssessmentRepository(db, clock),
    students: new StudentRepository(db, clock),
    marks: new MarkRepository(db, clock),
    authorisations: new AuthorisationRepository(db, clock),
    finalResults: new FinalResultRepository(db, clock),
    attestations: new AttestationRepository(db, clock),
    audit: new AuditRepository(db, clock),
    notifications: new NotificationRepository(db, clock),
    enquiries: new EnquiryRepository(db, clock),
    reportAttachments: new ReportAttachmentRepository(db, clock),
    mailOutbox: new MailOutboxRepository(db, clock),
  };
}
