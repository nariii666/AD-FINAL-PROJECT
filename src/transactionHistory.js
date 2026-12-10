const STORAGE_KEY = "swapora-item-history";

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

export function readTransactionHistory() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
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

export function saveTransactionHistory(records) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
}
