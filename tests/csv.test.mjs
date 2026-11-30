import { test } from "node:test";
import assert from "node:assert/strict";
import { parseStudentCsv } from "../src/csv.ts";
test("CSV import accepts BOM, CRLF and quoted names containing commas", () => {
  const rows = parseStudentCsv(
    '\uFEFFmatricule,name,email,level\r\nISJ-1,"Ndi, Amina",amina@institutsaintjean.org,3\r\n',
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].name, "Ndi, Amina");
  assert.equal(rows[0].level, 3);
});
test("CSV import supports escaped quotes, multiline values and enrolment lists", () => {
  const rows = parseStudentCsv(
    'matricule,name,email,courseIds\nISJ-1,"Amina ""Ndi""\nStudent",amina@institutsaintjean.org,INP3286;INP3224',
  );
  assert.equal(rows[0].name, 'Amina "Ndi"\nStudent');
  assert.deepEqual(rows[0].courseIds, ["INP3286", "INP3224"]);
});
test("CSV import rejects missing identity headers and unterminated quotes", () => {
  assert.throws(
    () => parseStudentCsv("name,email\nAmina,amina@institutsaintjean.org"),
    /needs matricule/,
  );
  assert.throws(
    () =>
      parseStudentCsv(
        'matricule,name,email\nISJ-1,"Amina,amina@institutsaintjean.org',
      ),
    /unclosed/,
  );
});
test("CSV import rejects invalid levels and ambiguous duplicate headers", () => {
  assert.throws(
    () =>
      parseStudentCsv(
        "matricule,name,email,level\nISJ-1,Amina,amina@institutsaintjean.org,abc",
      ),
    /levels/,
  );
  assert.throws(
    () =>
      parseStudentCsv(
        "matricule,name,name,email\nISJ-1,Amina,Ndi,amina@institutsaintjean.org",
      ),
    /duplicate/,
  );
});
