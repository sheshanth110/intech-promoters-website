import mongoose from "mongoose";

const companyProfileSchema = new mongoose.Schema(
  {
    key: { type: String, unique: true, default: "company" },
    stats: [{
      label: { type: String, required: true, trim: true, maxlength: 60 },
      value: { type: String, trim: true, maxlength: 40, default: "" },
    }],
  },
  { timestamps: true },
);

export default mongoose.model("CompanyProfile", companyProfileSchema);
