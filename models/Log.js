const mongoose = require("mongoose");

/**
 * Log Schema
 * Stores execution logs for automation workflows
 * Tracks when workflows are triggered and their results
 */
const logSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  workflowId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Workflow",
  },
  workflowName: {
    type: String,
    default: "Unknown",
  },
  // Event that triggered the workflow
  eventType: {
    type: String,
    enum: [
      "commit",
      "push",
      "pull_request",
      "issue",
      "release",
      "star",
      "fork",
      "manual",
      "test",
    ],
    required: true,
  },
  // Event details
  eventData: {
    repository: String,
    branch: String,
    author: String,
    message: String,
    commitId: String,
    url: String,
  },
  // Action executed
  actionType: {
    type: String,
    enum: ["discord_alert", "email", "webhook", "slack", "custom"],
    required: true,
  },
  // Execution result
  status: {
    type: String,
    enum: ["success", "failed", "pending", "skipped"],
    default: "pending",
  },
  result: {
    type: String,
    default: "",
  },
  error: {
    type: String,
    default: "",
  },
  // Execution timing
  executionTime: {
    type: Number, // milliseconds
    default: 0,
  },
  timestamp: {
    type: Date,
    default: Date.now,
    index: true,
  },
});

// Index for faster queries
logSchema.index({ userId: 1, timestamp: -1 });
logSchema.index({ workflowId: 1, timestamp: -1 });

module.exports = mongoose.model("Log", logSchema);
