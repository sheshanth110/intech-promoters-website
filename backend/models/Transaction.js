import mongoose from "mongoose";

const transactionSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ["income", "expense"], required: true },
    category: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, required: true, trim: true, maxlength: 180 },
    amount: { type: Number, min: 0.01, required: true },
    date: { type: Date, required: true },
    project: { type: mongoose.Schema.Types.ObjectId, ref: "Project" },
    reference: { type: String, maxlength: 80, default: "" },
  },
  { timestamps: true },
);

export default mongoose.model("Transaction", transactionSchema);
