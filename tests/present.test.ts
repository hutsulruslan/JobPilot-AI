import { expect, test } from "vitest";
import { countBriefly, countResults, isLongText, nameDay, parseSourceUrl } from "@/lib/vacancies/present";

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
  const counted = (matches: number, gaps: number, uncertainties: number) => ({
    matches: Array(matches),
    gaps: Array(gaps),
    uncertainties: Array(uncertainties),
  });
  expect(countResults(counted(3, 2, 2))).toBe("3 requirements supported, 2 gaps, 2 questions to ask");
  expect(countResults(counted(1, 1, 1))).toBe("1 requirement supported, 1 gap, 1 question to ask");
  expect(countResults(counted(0, 0, 0))).toBe("No requirement supported, no gaps");
  expect(countBriefly(counted(3, 2, 1))).toBe("3 supported, 2 gaps, 1 question");
  expect(countBriefly(counted(0, 1, 0))).toBe("None supported, 1 gap");
});

test("a recent day has a name", () => {
  const now = new Date(2027, 0, 8, 0, 30);
  expect(nameDay(new Date(2027, 0, 8, 0, 1), now)).toBe("today");
  expect(nameDay(new Date(2027, 0, 7, 23, 59), now)).toBe("yesterday");
  expect(nameDay(new Date(2027, 0, 2, 12), now)).toBe("6 days ago");
  expect(nameDay(new Date(2027, 0, 1, 12), now)).toBe("on 1 Jan 2027");
  expect(nameDay(new Date(2027, 0, 9), now)).toBe("on 9 Jan 2027");
});

test("a text is long when it needs more than 12 lines", () => {
  expect(isLongText("a".repeat(960))).toBe(false);
  expect(isLongText("a".repeat(961))).toBe(true);
  expect(isLongText("a\n".repeat(11))).toBe(false);
  expect(isLongText("a\n\n".repeat(7))).toBe(true);
});
