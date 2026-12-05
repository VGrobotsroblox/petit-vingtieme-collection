"use strict";

const ISSUE_RANGES = Object.freeze({
  1928: [1, 9], 1929: [10, 60], 1930: [1, 52], 1931: [1, 53],
  1932: [1, 52], 1933: [1, 52], 1934: [1, 52], 1935: [1, 52],
  1936: [1, 52], 1937: [1, 52], 1938: [1, 51], 1939: [1, 52],
  1940: [1, 19]
});

function isIssueKey(value) {
  if (typeof value !== "string") return false;
  const match = /^(19\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const range = ISSUE_RANGES[Number(match[1])];
  const issue = Number(match[2]);
  return Boolean(range && issue >= range[0] && issue <= range[1]);
}

function validateCollectionPayload(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, error: "Données de collection invalides." };
  }
  if (!Array.isArray(body.owned_issues)) {
    return { ok: false, error: "La liste des numéros possédés est invalide." };
  }
  const owned = body.owned_issues;
  if (owned.length > 599) return { ok: false, error: "La collection dépasse 599 numéros." };
  if (owned.some(key => !isIssueKey(key))) {
    return { ok: false, error: "Un numéro de la collection est invalide." };
  }
  if (new Set(owned).size !== owned.length) {
    return { ok: false, error: "La collection contient des numéros en double." };
  }

  const details = body.issue_details === undefined ? {} : body.issue_details;
  if (!details || typeof details !== "object" || Array.isArray(details)) {
    return { ok: false, error: "Les détails de collection sont invalides." };
  }
  const detailKeys = Object.keys(details);
  if (detailKeys.length > 599 || detailKeys.some(key => !isIssueKey(key))) {
    return { ok: false, error: "Un détail de numéro est invalide." };
  }
  for (const key of detailKeys) {
    const detail = details[key];
    if (!detail || typeof detail !== "object" || Array.isArray(detail)) {
      return { ok: false, error: "Un détail de numéro est invalide." };
    }
    if (detail.quantity !== undefined &&
        (!Number.isInteger(Number(detail.quantity)) || Number(detail.quantity) < 1 || Number(detail.quantity) > 999)) {
      return { ok: false, error: "Une quantité doit être comprise entre 1 et 999." };
    }
    if (detail.copyPrices !== undefined &&
        (!Array.isArray(detail.copyPrices) || detail.copyPrices.length > 999 ||
         detail.copyPrices.some(value => value !== null &&
           !["string", "number"].includes(typeof value)))) {
      return { ok: false, error: "Les prix des exemplaires sont invalides." };
    }
  }
  if (JSON.stringify(details).length > 80000) {
    return { ok: false, error: "Les détails de collection sont trop volumineux." };
  }
  return { ok: true, owned, details };
}

module.exports = { isIssueKey, validateCollectionPayload };
