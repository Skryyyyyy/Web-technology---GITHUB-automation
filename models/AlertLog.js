const mongoose = require("mongoose");

const alertLogSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  repoName: {
    type: String,
    required: true,
  },
  commitMessage: {
    type: String,
    required: true,
  },
  commitAuthor: {
    type: String,
    required: true,
  },
  commitId: {
    type: String,
    required: true,
  },
  sentAt: {
    type: Date,
    default: Date.now,
  },
  status: {
    type: String,
    enum: ["success", "failed"],
    default: "success",
  },
});

module.exports = mongoose.model("AlertLog", alertLogSchema);
