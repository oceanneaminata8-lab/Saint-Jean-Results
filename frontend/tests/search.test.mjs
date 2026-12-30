import { test } from "node:test";
import assert from "node:assert/strict";
import { matches } from "../src/domain/search.ts";

test("course search ignores case and accents and needs every word", () => {
  assert.ok(matches("economie", "ECP2034 Économie numérique"));
  assert.ok(matches("prog web", "INP1031 Programmation Web I"));
  assert.ok(matches("inp1031", "INP1031 Programmation Web I"));
  assert.ok(matches("", "anything"));
  assert.ok(!matches("web java", "INP1031 Programmation Web I"));
});
