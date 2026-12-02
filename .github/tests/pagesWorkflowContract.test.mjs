import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const pagesWorkflow = readFileSync(
  new URL("../workflows/pages.yml", import.meta.url),
  "utf8",
);

function getJobBlock(jobName) {
  const lines = pagesWorkflow.split(/\r?\n/);
  const start = lines.findIndex((line) => line === `  ${jobName}:`);
  assert.notEqual(start, -1, `Missing Pages job: ${jobName}`);
  let end = lines.findIndex(
    (line, index) => index > start && /^  [a-z0-9_-]+:$/.test(line),
  );
  if (end === -1) end = lines.length;
  return lines.slice(start, end).join("\n");
}

test("every Pages job is restricted to dev/github-work", () => {
  for (const jobName of ["build", "verify", "deploy"]) {
    assert.match(
      getJobBlock(jobName),
      /^    if: github\.ref == 'refs\/heads\/dev\/github-work'$/m,
      `${jobName} must not run from main or another ref`,
    );
  }
});

test("the verification gate discovers branch runs and matches the exact pushed SHA", () => {
  assert.match(pagesWorkflow, /actions\/runs\?branch=/);
  assert.match(pagesWorkflow, /run\.head_sha === process\.env\.SHA/);
  assert.match(pagesWorkflow, /run\.head_branch === process\.env\.BRANCH/);
  assert.match(pagesWorkflow, /run\.event === 'push'/);
  assert.doesNotMatch(pagesWorkflow, /actions\/runs\?head_sha=/);
});
