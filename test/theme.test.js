import test from "node:test";
import assert from "node:assert/strict";
import { resolveTheme, toggleThemeState } from "../src/theme.js";

test("the default theme follows the system preference", () => {
  assert.equal(resolveTheme(null, "light"), "light");
  assert.equal(resolveTheme(null, "dark"), "dark");
});

test("a saved theme overrides the system preference", () => {
  assert.equal(resolveTheme("light", "dark"), "light");
  assert.equal(resolveTheme("dark", "light"), "dark");
});

test("switching away from the system theme stores an override", () => {
  assert.deepEqual(toggleThemeState("light", "light"), {
    theme: "dark",
    override: "dark"
  });
});

test("switching back to the system theme clears the override", () => {
  assert.deepEqual(toggleThemeState("dark", "light"), {
    theme: "light",
    override: null
  });
});

test("the toggle works in the opposite direction when the system is dark", () => {
  assert.deepEqual(toggleThemeState("dark", "dark"), {
    theme: "light",
    override: "light"
  });
  assert.deepEqual(toggleThemeState("light", "dark"), {
    theme: "dark",
    override: null
  });
});
