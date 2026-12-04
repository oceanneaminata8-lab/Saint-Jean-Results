import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { meetsPasswordRule, passwordStrength, suggestPassword } from "../src/domain/password.ts";

test("suggested passwords are readable, unique and always accepted by the server rule", () => {
  const seen = new Set();
  for (let i = 0; i < 500; i++) {
    const p = suggestPassword((n) => new Uint8Array(randomBytes(n)));
    assert.match(p, /^[A-Za-z2-9]{4}(-[A-Za-z2-9]{4}){3}$/);
    assert.ok(/[A-Z]/.test(p) && /[a-z]/.test(p) && /\d/.test(p), p);
    assert.doesNotMatch(p, /[0O1lI]/);
    assert.ok(meetsPasswordRule(p));
    assert.equal(passwordStrength(p).label, "Strong");
    seen.add(p);
  }
  assert.equal(seen.size, 500);
});

test("password strength follows the server rule, then length and variety", () => {
  assert.equal(passwordStrength("").label, "");
  assert.equal(passwordStrength("abcdefgh").score, 0); // no digit: refused by the server
  assert.equal(passwordStrength("short1").score, 0);
  assert.ok(passwordStrength("student12").score <= 2);
  assert.ok(passwordStrength("Student123!").score >= 2);
  assert.equal(passwordStrength("Kx7m-Pq4t-Zr9w-Hb2n").score, 4);
  assert.ok(passwordStrength("aaa111aaa111").score < passwordStrength("Kx7mPq4tZr9w").score);
});
