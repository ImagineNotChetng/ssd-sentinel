import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";

test("copy feedback follows the latest click on each button, including retries", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const button = (id: string) => ({
    textContent: "Copy",
    getAttribute: () => id,
    click: async () => {},
    addEventListener(_name: string, listener: () => Promise<void>) { this.click = listener; },
  });
  const a = button("first"), b = button("second");
  const code = { first: { textContent: "one" }, second: { textContent: "two" } };
  const writes: string[] = [];
  let rejectCopy = false;
  runInNewContext(readFileSync(new URL("../site/site.js", import.meta.url), "utf8"), {
    document: { documentElement: {}, getElementById: (id: keyof typeof code) => code[id],
      querySelectorAll: () => [a, b] },
    localStorage: { getItem: () => null },
    navigator: { clipboard: { async writeText(value: string) {
      if (rejectCopy) throw new Error("clipboard not available");
      writes.push(value);
    } } },
    setTimeout, clearTimeout,
  });

  await a.click();
  await b.click();
  t.mock.timers.tick(1000);
  await a.click();
  t.mock.timers.tick(600);
  assert.equal(a.textContent, "Copied");
  assert.equal(b.textContent, "Copy");
  t.mock.timers.tick(1000);
  assert.equal(a.textContent, "Copy");

  rejectCopy = true;
  await b.click();
  assert.equal(b.textContent, "Copy manually");
  rejectCopy = false;
  await b.click();
  assert.equal(b.textContent, "Copied");
  t.mock.timers.tick(1600);
  assert.equal(b.textContent, "Copy");
  assert.deepEqual(writes, ["one", "two", "one", "two"]);
});
