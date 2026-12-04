// Academic bounded context — Course composed of Assessments (CA | NORMAL_SESSION)
// whose weights total 100 % (Fig. 9, Table 14, FR6, FR11).
import { requireThat, forbidden } from "../../shared/errors.mjs";
import { ROLES } from "../identity/roles.mjs";

export const ASSESSMENT_TYPES = Object.freeze({ CA: "CA", NORMAL_SESSION: "NORMAL_SESSION" });

export const DEFAULT_ASSESSMENTS = Object.freeze([
  { label: "CA 1", type: "CA", weight: 30 },
  { label: "CA 2", type: "CA", weight: 0 },
  { label: "Normal session", type: "NORMAL_SESSION", weight: 70 },
]);

export const defaultAssessmentsFor = (courseId, idFor) =>
  DEFAULT_ASSESSMENTS.map((a, order) => ({ _id: idFor(order), courseId, order, ...a }));

// FR6 business rule: IF course_id IN teacher.assignedCourses THEN allow ELSE deny.
export function assertCourseAccess(course, user) {
  if (user.role === ROLES.TEACHER && !course.teacherIds.includes(user._id))
    throw forbidden("This course is not assigned to you.");
}

const approx100 = (sum) => Math.abs(sum - 100) < 0.001;

// {label: weight} map, every weight 0..100, total 100 %.
export function checkWeights(weights) {
  requireThat(
    weights &&
      typeof weights === "object" &&
      !Array.isArray(weights) &&
      Object.values(weights).every((w) => typeof w === "number" && Number.isFinite(w) && w >= 0 && w <= 100) &&
      approx100(Object.values(weights).reduce((a, b) => a + b, 0)),
    422,
    "Assessment weights must total 100%.",
    "INVALID_WEIGHTS",
  );
  return weights;
}

export function assertCourseWeights(course, assessments) {
  const total = assessments.reduce((s, a) => s + a.weight, 0);
  requireThat(approx100(total), 422, `Assessment weights of ${course.code} must total 100%.`, "INVALID_WEIGHTS");
}
