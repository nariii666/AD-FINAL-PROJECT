const LEGACY_STORAGE_KEY = "swapora-item-history";

function storageKey(username = "seller") {
  return `swapora-item-history:${encodeURIComponent(username.trim().toLowerCase() || "seller")}`;
}

function isValidTransaction(value) {
  return (
    value &&
    typeof value === "object" &&
    typeof value.id === "string" &&
    typeof value.itemId === "string" &&
    typeof value.itemName === "string" &&
    typeof value.seller === "string" &&
    value.type === "swapped" &&
    typeof value.completedAt === "string" &&
    !Number.isNaN(Date.parse(value.completedAt))
  );
}

export function readTransactionHistory(username = "seller") {
  try {
    const stored =
      localStorage.getItem(storageKey(username)) ||
      (username.toLowerCase() === "seller"
        ? localStorage.getItem(LEGACY_STORAGE_KEY)
        : null);
    if (!stored) return [];

    const records = JSON.parse(stored);
    if (!Array.isArray(records)) {
      throw new TypeError("Saved item history must be an array.");
    }

    const validRecords = records.filter(isValidTransaction);
    if (validRecords.length !== records.length) {
      console.error("Some invalid Swapora history records were ignored.");
    }
    return validRecords;
  } catch (error) {
    console.error("Could not load Swapora item history.", error);
    return [];
  }
}

export function saveTransactionHistory(records, username = "seller") {
  try {
    localStorage.setItem(storageKey(username), JSON.stringify(records));
    return true;
  } catch (error) {
    console.error("Could not save Swapora item history.", error);
    return false;
  }
}
