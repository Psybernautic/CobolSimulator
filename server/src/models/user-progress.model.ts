import { Schema, model, models } from "mongoose";

const userProgressSchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    completedLessons: [{ type: String }],
    savedLayouts: [{ type: Object }],
    score: { type: Number, default: 0 }
  },
  { timestamps: true }
);

export const UserProgress = models.UserProgress || model("UserProgress", userProgressSchema);
