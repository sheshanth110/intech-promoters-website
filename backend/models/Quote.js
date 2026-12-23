import mongoose from "mongoose";

const quoteSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, required: true, trim: true, maxlength: 30 },
    service: { type: String, required: true, trim: true, maxlength: 100 },
    location: { type: String, required: true, trim: true, maxlength: 160 },
    area: { type: Number, min: 0 },
    budget: { type: String, maxlength: 60, default: "" },
    details: { type: String, maxlength: 3000, default: "" },
    status: { type: String, enum: ["New", "Contacted", "Site visit", "Quoted", "Accepted", "Declined"], default: "New" },
    quoteNumber: { type: String, unique: true, sparse: true },
    items: [{
      description: { type: String, required: true, trim: true, maxlength: 180 },
      quantity: { type: Number, required: true, min: 0.01 },
      unit: { type: String, required: true, trim: true, maxlength: 30 },
      unitPrice: { type: Number, required: true, min: 0 },
      lineTotal: { type: Number, required: true, min: 0 },
    }],
    subtotal: { type: Number, min: 0 },
    taxRate: { type: Number, min: 0, max: 28 },
    taxAmount: { type: Number, min: 0 },
    total: { type: Number, min: 0 },
    validUntil: Date,
    quotationNotes: { type: String, maxlength: 2000, default: "" },
    quotationPreparedAt: Date,
    quotationPreparedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

export default mongoose.model("Quote", quoteSchema);
