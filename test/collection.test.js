"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { isIssueKey, validateCollectionPayload } = require("../lib/collection");

test("reconnaît exactement les 599 numéros recensés", () => {
  const ranges = {
    1928: [1, 9], 1929: [10, 60], 1930: [1, 52], 1931: [1, 53],
    1932: [1, 52], 1933: [1, 52], 1934: [1, 52], 1935: [1, 52],
    1936: [1, 52], 1937: [1, 52], 1938: [1, 51], 1939: [1, 52],
    1940: [1, 19]
  };
  const keys = [];
  for (const [year, [first, last]] of Object.entries(ranges)) {
    for (let issue = first; issue <= last; issue++) {
      const key = year + "-" + String(issue).padStart(2, "0");
      assert.equal(isIssueKey(key), true, key);
      keys.push(key);
    }
  }
  assert.equal(keys.length, 599);
  assert.equal(new Set(keys).size, 599);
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
