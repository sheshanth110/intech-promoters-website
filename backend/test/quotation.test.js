import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateQuotation } from "../utils/quotation.js";

test("quotation totals round each line and tax to paise", () => {
  const result = calculateQuotation([
    { description: "Structural work", quantity: 2, unit: "lot", unitPrice: 12500.505 },
    { description: "Site preparation", quantity: 1, unit: "lot", unitPrice: 3000 },
  ], 18);

  assert.deepEqual(result.items.map((item) => item.lineTotal), [25001.01, 3000]);
  assert.equal(result.subtotal, 28001.01);
  assert.equal(result.taxAmount, 5040.18);
  assert.equal(result.total, 33041.19);
});
