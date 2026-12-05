"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { isIssueKey, validateCollectionPayload } = require("../lib/collection");

test("accepte les 599 numéros recensés", () => {
  assert.equal(isIssueKey("1928-01"), true);
  assert.equal(isIssueKey("1929-60"), true);
  assert.equal(isIssueKey("1940-19"), true);
  assert.equal(isIssueKey("1940-20"), false);
  assert.equal(isIssueKey("1928-10"), false);
});

test("accepte une collection et ses détails valides", () => {
  const result = validateCollectionPayload({
    owned_issues: ["1928-01", "1940-19"],
    issue_details: { "1928-01": { date: "05/12/2026", quantity: 2, copyPrices: ["12", "15"] } }
  });
  assert.equal(result.ok, true);
  assert.equal(result.owned.length, 2);
});

test("refuse les collections absentes ou mal formées sans les vider", () => {
  assert.equal(validateCollectionPayload({ issue_details: {} }).ok, false);
  assert.equal(validateCollectionPayload({ owned_issues: "1928-01" }).ok, false);
  assert.equal(validateCollectionPayload({ owned_issues: ["1928-10"] }).ok, false);
  assert.equal(validateCollectionPayload({ owned_issues: ["1928-01", "1928-01"] }).ok, false);
});

test("refuse les quantités et prix invalides", () => {
  assert.equal(validateCollectionPayload({
    owned_issues: ["1928-01"], issue_details: { "1928-01": { quantity: 1000 } }
  }).ok, false);
  assert.equal(validateCollectionPayload({
    owned_issues: ["1928-01"], issue_details: { "1928-01": { copyPrices: "12" } }
  }).ok, false);
});
