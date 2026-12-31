import { expect, test } from "vitest";
import { countResults, isLongText, parseSourceUrl } from "@/lib/vacancies/present";

test.each([
  "javascript:alert(1)",
  " JaVaScRiPt:alert(1)",
  "java\nscript:alert(1)",
  "data:text/html,<script>alert(1)</script>",
  "file:///etc/passwd",
  "//jobs.example.test",
  "https://",
  "",
  null,
])("%j never becomes a link", (address) => {
  expect(parseSourceUrl(address)).toBeNull();
});

test("a link names the host that it really opens", () => {
  expect(parseSourceUrl("https://jobs.example.test/1?a=b")?.host).toBe("jobs.example.test");
  expect(parseSourceUrl("https://jobs.example.test@evil.example/")?.host).toBe("evil.example");
  // A Cyrillic "а", which looks like the Latin one.
  expect(parseSourceUrl("https://ex\u0430mple.test/")?.host).toMatch(/^xn--/);
});

test("results are counted in words", () => {
  expect(countResults(3, 2)).toBe("3 requirements supported, 2 gaps");
  expect(countResults(1, 1)).toBe("1 requirement supported, 1 gap");
  expect(countResults(0, 0)).toBe("No requirement supported, no gaps");
});

test("a text is long when it needs more than 12 lines", () => {
  expect(isLongText("a".repeat(960))).toBe(false);
  expect(isLongText("a".repeat(961))).toBe(true);
  expect(isLongText("a\n".repeat(11))).toBe(false);
  expect(isLongText("a\n\n".repeat(7))).toBe(true);
});
