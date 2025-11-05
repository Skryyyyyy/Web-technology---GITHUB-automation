const mongoose = require("mongoose");

const repoLogSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  repoName: {
    type: String,
    required: true,
  },
  repoFullName: {
    type: String,
    required: true,
  },
  commits: [
    {
      commitId: String,
      message: String,
      author: String,
      date: Date,
      url: String,
    },
  ],
  lastSynced: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model("RepoLog", repoLogSchema);
