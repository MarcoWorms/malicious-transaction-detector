function normalizeAddressList(listInput) {
  if (!listInput) {
    return new Set();
  }

  const values = Array.isArray(listInput)
    ? listInput
    : String(listInput)
        .split(",")
        .map((value) => value.trim())
        .filter(Boolean);

  return new Set(values.map((value) => value.toLowerCase()));
}

function toBooleanOrNull(value) {
  if (value === true || value === false) {
    return value;
  }

  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (["true", "yes", "y", "1"].includes(normalized)) {
      return true;
    }
    if (["false", "no", "n", "0"].includes(normalized)) {
      return false;
    }
  }

  return null;
}

function toNumberOrNull(value) {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function calculateMultiplier(before, after) {
  if (!Number.isFinite(before) || !Number.isFinite(after)) {
    return null;
  }

  if (before <= 0 || after < 0) {
    return null;
  }

  return after / before;
}

module.exports = {
  calculateMultiplier,
  normalizeAddressList,
  toBooleanOrNull,
  toNumberOrNull
};
