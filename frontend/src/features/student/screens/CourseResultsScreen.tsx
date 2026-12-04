// Result breakdown of one course: every assessment, published or pending.
import React, { useLayoutEffect } from "react";
import { Screen } from "../../../ui/Screen";
import { Body, Button, Card, Heading, Hero, Info, Pair } from "../../../ui/ui";
import { useStudentHistory } from "../useStudentSemester";
import type { ScreenProps } from "../../../app/navigation/types";

export function CourseResultsScreen({ navigation, route }: ScreenProps<"CourseResults">) {
  const { courses, markFor, loading, error, reload } = useStudentHistory();
  const course = courses.find((c) => c.id === route.params.courseId);
  useLayoutEffect(() => {
    if (course) navigation.setOptions({ title: course.title });
  }, [navigation, course]);
  const marks = course?.assessments.map((a) => ({ a, mark: markFor(course.id, a.id) })) ?? [];
  const firstPublished = marks.find((m) => m.mark);
  return (
    <Screen loading={loading && !course} error={error} onRefresh={reload}>
      {course ? (
        <>
          <Body small>
            {course.code} · coef. {course.coefficient} · {course.teachingUnit.code} {course.teachingUnit.title} ({course.teachingUnit.credits} credits) · S{course.curriculumSemester} · out of {course.maxScore}
          </Body>
          <Hero
            label="Published assessments"
            detail="Published results only"
            value={firstPublished?.mark ? `${firstPublished.mark.score} / ${course.maxScore}` : "Not published"}
            extra={firstPublished?.a.label}
          />
          <Card>
            <Heading icon="clipboard-outline">Assessment breakdown</Heading>
            {marks.map(({ a, mark }) => (
              <Pair key={a.id} label={a.label} value={mark ? `${mark.score} / ${course.maxScore}` : "Not published"} />
            ))}
          </Card>
          <Info yellow title="Results arrive progressively" text="An assessment remains hidden until it has been approved and published." />
          <Button
            secondary
            label="Report a suspected mark error"
            icon="chatbubble-ellipses-outline"
            disabled={!marks.some((m) => m.mark)}
            onPress={() => navigation.navigate("ReportIssue", { markId: marks.find((m) => m.mark)?.mark?.id })}
          />
        </>
      ) : (
        <Info title="Course not found" text="This course is not part of your enrolment for the selected period." />
      )}
    </Screen>
  );
}
