import { id, passwordHash } from "./security.mjs";
export async function seed(store) {
  const credentials = [
    [
      "amina",
      "Amina Ndi",
      "amina.ndi@institutsaintjean.org",
      "Student",
      "Student123!",
    ],
    [
      "daniel",
      "Daniel Foba",
      "daniel.foba@institutsaintjean.org",
      "Student",
      "Student123!",
    ],
    [
      "teacher",
      "Dr. Paul Meka",
      "paul.meka@institutsaintjean.org",
      "Teacher",
      "Teacher123!",
    ],
    [
      "officer",
      "Results Office",
      "results@institutsaintjean.org",
      "Results Officer",
      "Officer123!",
    ],
    [
      "admin",
      "Academic Administrator",
      "admin@institutsaintjean.org",
      "Administrator",
      "Admin123!",
    ],
  ];
  const hashes = await Promise.all(credentials.map((c) => passwordHash(c[4])));
  return store.transaction((state) => {
    if (state.users.length) return { seeded: false };
    const titles = [
      ["INP3286", "Software engineering", 6],
      ["INP3224", "Database systems", 5],
      ["INP3206", "Computer networks", 4],
      ["MAT3222", "Applied mathematics", 4],
      ["INP3216", "Operating systems", 5],
      ["COM3204", "Professional communication", 3],
    ];
    state.courses = titles.map(([id, name, credits], i) => ({
      id,
      name,
      credits,
      year: "2026–2027",
      semester: 1,
      programme: "Software engineering",
      level: 3,
      teacherIds: i < 3 ? ["teacher"] : [],
      maxScore: 20,
    }));
    state.students = [
      ["amina", "Amina Ndi", "ISJ26-SE-0142"],
      ["daniel", "Daniel Foba", "ISJ26-SE-0143"],
      ["sarah", "Sarah Etame", "ISJ26-SE-0144"],
      ["kevin", "Kevin Abena", "ISJ26-SE-0145"],
    ].map(([id, name, matricule]) => ({
      id,
      name,
      matricule,
      email: `${name.toLowerCase().replace(" ", ".")}@institutsaintjean.org`,
      programme: "Software engineering",
      level: 3,
      batch: "SE-L3",
      enrolmentStatus: "ACTIVE",
      statusPublished: true,
      courseIds: titles.map((c) => c[0]),
    }));
    state.users = credentials.map(([userId, name, email, role], i) => ({
      id: userId,
      name,
      email,
      role,
      passwordHash: hashes[i],
      status: "ACTIVE",
      verified: true,
      studentId: role === "Student" ? userId : null,
      createdAt: new Date().toISOString(),
    }));
    for (const [ci, course] of state.courses.entries())
      for (const [si, student] of state.students.entries())
        for (const assessment of ["CA 1", "CA 2", "Normal session"])
          state.marks.push({
            id: id(),
            course: course.id,
            studentId: student.id,
            student: student.matricule,
            assessment,
            year: course.year,
            semester: 1,
            score:
              assessment === "CA 2"
                ? null
                : Math.min(
                    20,
                    12 + ((ci + si * 2 + (assessment === "CA 1" ? 4 : 2)) % 7),
                  ),
            stage: assessment === "CA 2" ? "DRAFT" : "PUBLISHED",
            everSubmitted: assessment !== "CA 2",
            version: 1,
            enteredBy: "teacher",
            updatedAt: new Date().toISOString(),
          });
    state.settings = [
      {
        id: "academic",
        years: ["2026–2027", "2025–2026"],
        currentYear: "2026–2027",
        currentSemester: 1,
        weights: { "CA 1": 30, "CA 2": 0, "Normal session": 70 },
        passMark: 10,
        tieRule: "competition",
      },
    ];
    state.audit.push({
      id: id(),
      actorId: "system",
      actorName: "Local setup",
      role: "System",
      action: "FICTIONAL_DATA_SEEDED",
      resource: "development",
      before: null,
      after: { students: 4, courses: 6 },
      createdAt: new Date().toISOString(),
    });
    return { seeded: true };
  });
}
