import mongoose from "mongoose";

const inventoryItemSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    category: { type: String, required: true, trim: true, maxlength: 80 },
    quantity: { type: Number, min: 0, required: true },
    unit: { type: String, required: true, trim: true, maxlength: 30 },
    reorderLevel: { type: Number, min: 0, default: 0 },
    unitCost: { type: Number, min: 0, default: 0 },
    supplier: { type: String, maxlength: 120, default: "" },
    location: { type: String, maxlength: 120, default: "" },
  },
  { timestamps: true },
);

export default mongoose.model("InventoryItem", inventoryItemSchema);
