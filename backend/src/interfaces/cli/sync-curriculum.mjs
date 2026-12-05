// Synchronizes the official curriculum without resetting students or results.
import { openContext } from "./open.mjs";
import { writeBackup } from "../../infrastructure/backup/backup.mjs";
import { synchronizeOfficialCurriculum } from "../../application/academic/officialCurriculumSync.service.mjs";

const ctx = await openContext();
try {
  const backup = await writeBackup(ctx);
  const result = await synchronizeOfficialCurriculum(ctx);
  console.log(JSON.stringify({ backup, result }, null, 2));
} finally {
  await ctx.client.close();
}
