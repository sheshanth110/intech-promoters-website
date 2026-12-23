import mongoose from "mongoose";

const projectSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 140 },
    location: { type: String, required: true, trim: true, maxlength: 160 },
    type: { type: String, required: true, trim: true, maxlength: 80 },
    status: { type: String, enum: ["Planning", "In progress", "On hold", "Completed"], default: "Planning" },
    progress: { type: Number, min: 0, max: 100, default: 0 },
    startDate: Date,
    targetDate: Date,
    budget: { type: Number, min: 0, default: 0 },
    client: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    isPublic: { type: Boolean, default: false },
    description: { type: String, maxlength: 2000, default: "" },
    image: { type: String, default: "" },
    documents: [{ name: { type: String, required: true }, publicId: { type: String, required: true }, mimetype: { type: String, required: true } }],
    milestones: [{ title: { type: String, required: true }, dueDate: Date, completed: { type: Boolean, default: false } }],
  },
  { timestamps: true },
);

export default mongoose.model("Project", projectSchema);
