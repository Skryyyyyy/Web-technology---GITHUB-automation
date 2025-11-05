const mongoose = require("mongoose");

/**
 * Workflow Schema
 * Stores automation workflows created by users
 * Each workflow has a trigger (GitHub event) and an action (Discord, Email, etc.)
 */
const workflowSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  name: {
    type: String,
    required: true,
    trim: true,
  },
  description: {
    type: String,
    default: "",
  },
  // Trigger configuration
  trigger: {
    type: {
      type: String,
      enum: [
        "commit",
        "push",
        "pull_request",
        "issue",
        "release",
        "star",
        "fork",
      ],
      required: true,
    },
    repository: {
      type: String, // Repository full name (owner/repo)
      required: true,
    },
    branch: {
      type: String,
      default: "main",
    },
    conditions: {
      type: Map,
      of: String,
      default: {},
    },
  },
  // Action configuration
  action: {
    type: {
      type: String,
      enum: ["discord_alert", "email", "webhook", "slack", "custom"],
      required: true,
    },
    config: {
      type: Map,
      of: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  // Visual workflow representation
  nodes: [
    {
      id: String,
      type: String,
      position: {
        x: Number,
        y: Number,
      },
      data: mongoose.Schema.Types.Mixed,
    },
  ],
  connections: [
    {
      source: String,
      target: String,
      sourceHandle: String,
      targetHandle: String,
    },
  ],
  // Workflow status
  enabled: {
    type: Boolean,
    default: true,
  },
  executionCount: {
    type: Number,
    default: 0,
  },
  lastExecuted: {
    type: Date,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
  updatedAt: {
    type: Date,
    default: Date.now,
  },
});

// Update the updatedAt timestamp before saving
workflowSchema.pre("save", function (next) {
  this.updatedAt = Date.now();
  next();
});

module.exports = mongoose.model("Workflow", workflowSchema);
