// Loads the student's enrolled courses and own published results for the
// selected semester (Figure 7: the student id comes from the token).
import { useAcademic } from "../../core/academic/AcademicContext";
import { academic, student } from "../../core/api/endpoints";
import type { Course, MyResults } from "../../domain/types";
import { useQuery } from "../../core/hooks/useApi";

export function useStudentSemester() {
  const { semester } = useAcademic();
  const semesterId = semester?.id;
  const query = useQuery(async () => {
    if (!semesterId) return { courses: [] as Course[], results: { marks: [], finals: [] } as MyResults };
    const [courses, results] = await Promise.all([academic.courses(semesterId), student.results(semesterId)]);
    return { courses, results };
  }, [semesterId]);
  const courses = query.data?.courses ?? [];
  const marks = query.data?.results.marks ?? [];
  const finals = query.data?.results.finals ?? [];
  const markFor = (courseId: string, assessmentId: string) =>
    marks.find((m) => m.courseId === courseId && m.assessmentId === assessmentId);
  return { ...query, courses, marks, finals, markFor };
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
