// Snapshot of the "Supplies & Reorders" tab in the Sticker Stock Warehouse Tracker sheet.
// Used when SUPPLIES_CSV_URL is not set or the sheet can't be reached.
export const SUPPLIES_SNAPSHOT = {
  asOf: "2026-12-12",
  sheet: "https://docs.google.com/spreadsheets/d/15Zo6jOddmFFhyLt452Fbd9o2-DaQiLwkzr_WO5Bprx4/edit#gid=4",
  csv: [
    ["Item", "Category", "Supplier", "Unit cost ($)", "Tax ($)", "Total ($)", "On hand", "Reorder at", "Status"],
    ["HP latex ink", "Ink", "HP", "145.00", "14.14", "159.14", "", "", "Set counts"],
    ["Vinyl, high tack", "Substrate", "Substance", "379.95", "37.05", "417.00", "143.8 ft", "30.0 ft", "OK"],
    ["Vinyl, standard tack", "Substrate", "Substance", "209.95", "20.47", "230.42", "18.0 ft", "30.0 ft", "Reorder"],
    ["Laminate", "Laminate", "Substance", "199.95", "19.50", "219.45", "37.5 ft", "30.0 ft", "OK"],
  ],
};
