// Loads the student's enrolled courses and own published results for the
// selected semester (Figure 7: the student id comes from the token).
import { academic, student } from "../../core/api/endpoints";
import type { Course, MyResults } from "../../domain/types";
import { useQuery } from "../../core/hooks/useApi";

export function useStudentSemester(semesterId: string | null) {
  const query = useQuery<{ semesterId: string | null; courses: Course[]; results: MyResults }>(async () => {
    if (!semesterId)
      return {
        semesterId: null,
        courses: [],
        results: { marks: [], finals: [], penalties: [] },
      };
    const [courses, results] = await Promise.all([academic.courses(semesterId), student.results(semesterId)]);
    return { semesterId, courses, results };
  }, [semesterId]);
  const data = query.data?.semesterId === semesterId ? query.data : null;
  const courses = data?.courses ?? [];
  const marks = data?.results.marks ?? [];
  const finals = data?.results.finals ?? [];
  const penalties = data?.results.penalties ?? [];
  const markFor = (courseId: string, assessmentId: string) =>
    marks.find((m) => m.courseId === courseId && m.assessmentId === assessmentId);
  return { ...query, data, loading: query.loading || (!data && !query.error), courses, marks, finals, penalties, markFor };
}

export function useStudentHistory() {
  const query = useQuery(async () => {
    const [courses, results] = await Promise.all([academic.courses(), student.results()]);
    return { courses, results };
  });
  const courses = query.data?.courses ?? [];
  const marks = query.data?.results.marks ?? [];
  const finals = query.data?.results.finals ?? [];
  const markFor = (courseId: string, assessmentId: string) =>
    marks.find((mark) => mark.courseId === courseId && mark.assessmentId === assessmentId);
  return { ...query, courses, marks, finals, markFor };
}
