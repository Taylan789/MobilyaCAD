import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const pagesWorkflow = readFileSync(
  new URL("../workflows/pages.yml", import.meta.url),
  "utf8",
);

function getJobBlock(jobName) {
  const lines = pagesWorkflow.split("\n");
  const start = lines.findIndex((line) => line === "  " + jobName + ":");
  assert.notEqual(start, -1, "Missing Pages job: " + jobName);
  let end = lines.findIndex(
    (line, index) => index > start && line.startsWith("  ") && line.endsWith(":"),
  );
  if (end === -1) end = lines.length;
  return lines.slice(start, end).join("\n");
}

test("every Pages job is restricted to dev/github-work", () => {
  for (const jobName of ["build", "verify", "deploy"]) {
    assert.ok(
      getJobBlock(jobName).includes("dev/github-work") && getJobBlock(jobName).includes("if: github.ref"),
      jobName + " must not run from main or another ref",
    );
  }
});

test("the verification gate validates exact-SHA CI and QA check runs", () => {
  assert.ok(pagesWorkflow.includes("check-runs?per_page=100"));
  assert.ok(pagesWorkflow.includes("check.head_sha === process.env.SHA"));
  assert.ok(pagesWorkflow.includes("check.name === config.checkName"));
  assert.ok(pagesWorkflow.includes("run.workflow_id === config.workflowId"));
  assert.ok(pagesWorkflow.includes("run.head_branch === process.env.BRANCH"));
  assert.ok(pagesWorkflow.includes('run.event === "push"'));
  assert.ok(pagesWorkflow.includes("checks: read"));
  assert.ok(!pagesWorkflow.includes("actions/runs?branch="));
});
