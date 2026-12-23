export function calculateQuotation(items, taxRate) {
  const pricedItems = items.map((item) => ({
    ...item,
    lineTotal: Math.round(item.quantity * item.unitPrice * 100) / 100,
  }));
  const subtotal = Math.round(pricedItems.reduce((sum, item) => sum + item.lineTotal, 0) * 100) / 100;
  const taxAmount = Math.round(subtotal * taxRate) / 100;
  return {
    items: pricedItems,
    subtotal,
    taxAmount,
    total: Math.round((subtotal + taxAmount) * 100) / 100,
  };
}
