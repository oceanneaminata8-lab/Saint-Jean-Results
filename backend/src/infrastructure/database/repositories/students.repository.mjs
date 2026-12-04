// Students context repository.
import { Repository } from "./base.repository.mjs";

export class StudentRepository extends Repository {
  constructor(db, clock) {
    super(db, "students", clock);
  }
  findByMatricule(matricule, options) {
    return this.findOne({ matricule }, options);
  }
  findByEmail(email, options) {
    return this.findOne({ email }, options);
  }
  // FR2 + FR3: the matricule/email pair of an ACTIVE official record.
  findActiveIdentity(matricule, email, options) {
    return this.findOne({ matricule, email, enrolmentStatus: "ACTIVE" }, options);
  }
  findEnrolledIn(courseId, options) {
    return this.find(
      { courseIds: courseId, enrolmentStatus: "ACTIVE" },
      { projection: { matricule: 1, name: 1, email: 1 }, sort: { matricule: 1 }, ...options },
    );
  }
  findActiveInBatch(batchId, options) {
    return this.find({ batchId, enrolmentStatus: "ACTIVE" }, options);
  }
}
