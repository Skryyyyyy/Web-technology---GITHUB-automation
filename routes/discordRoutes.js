const express = require("express");
const router = express.Router();
const axios = require("axios");
const AlertLog = require("../models/AlertLog");

// Middleware to check authentication
const isAuthenticated = (req, res, next) => {
  if (req.session.userId && req.session.accessToken) {
    next();
  } else {
    res.status(401).json({ error: "Unauthorized" });
  }
};

// Send Discord webhook notification
router.post("/discord", isAuthenticated, async (req, res) => {
  try {
    const {
      repoName,
      commitMessage,
      commitAuthor,
      commitId,
      commitUrl,
      timestamp,
    } = req.body;

    if (
      !process.env.DISCORD_WEBHOOK_URL ||
      process.env.DISCORD_WEBHOOK_URL === "your_discord_webhook_url_here"
    ) {
      return res
        .status(400)
        .json({ error: "Discord webhook URL not configured" });
    }

    // Create Discord embed message
    const embed = {
      title: "🚀 New Commit Detected",
      color: 5814783, // Blue color
      fields: [
        {
          name: "📦 Repository",
          value: repoName,
          inline: true,
        },
        {
          name: "👤 Author",
          value: commitAuthor,
          inline: true,
        },
        {
          name: "💬 Commit Message",
          value:
            commitMessage.length > 200
              ? commitMessage.substring(0, 200) + "..."
              : commitMessage,
          inline: false,
        },
        {
          name: "🔗 Commit ID",
          value: commitId.substring(0, 7),
          inline: true,
        },
        {
          name: "🕒 Timestamp",
          value: new Date(timestamp).toLocaleString(),
          inline: true,
        },
      ],
      url: commitUrl,
      timestamp: new Date(timestamp).toISOString(),
      footer: {
        text: "GitHub Automation Bot",
      },
    };

    // Send webhook
    await axios.post(process.env.DISCORD_WEBHOOK_URL, {
      embeds: [embed],
    });

    // Log alert to database
    const alertLog = new AlertLog({
      userId: req.session.userId,
      repoName,
      commitMessage,
      commitAuthor,
      commitId,
      status: "success",
    });
    await alertLog.save();

    res.json({ success: true, message: "Discord alert sent successfully" });
  } catch (error) {
    console.error(
      "Error sending Discord webhook:",
      error.response?.data || error.message
    );

    // Log failed alert
    try {
      const alertLog = new AlertLog({
        userId: req.session.userId,
        repoName: req.body.repoName || "unknown",
        commitMessage: req.body.commitMessage || "unknown",
        commitAuthor: req.body.commitAuthor || "unknown",
        commitId: req.body.commitId || "unknown",
        status: "failed",
      });
      await alertLog.save();
    } catch (dbError) {
      console.error("Error logging failed alert:", dbError);
    }

    res.status(500).json({ error: "Failed to send Discord alert" });
  }
});

// Get alert logs
router.get("/alerts", isAuthenticated, async (req, res) => {
  try {
    const userId = req.session.userId;
    const alerts = await AlertLog.find({ userId })
      .sort({ sentAt: -1 })
      .limit(50);

    res.json({ alerts });
  } catch (error) {
    console.error("Error fetching alerts:", error);
    res.status(500).json({ error: "Failed to fetch alert logs" });
  }
});

// Test Discord webhook
router.get("/discord/test", isAuthenticated, async (req, res) => {
  try {
    if (
      !process.env.DISCORD_WEBHOOK_URL ||
      process.env.DISCORD_WEBHOOK_URL === "your_discord_webhook_url_here"
    ) {
      return res
        .status(400)
        .json({ error: "Discord webhook URL not configured" });
    }

    const embed = {
      title: "✅ Test Alert",
      description: "This is a test message from GitHub Automation Bot",
      color: 3066993, // Green color
      timestamp: new Date().toISOString(),
      footer: {
        text: "GitHub Automation Bot - Test Message",
      },
    };

    await axios.post(process.env.DISCORD_WEBHOOK_URL, {
      embeds: [embed],
    });

    res.json({ success: true, message: "Test alert sent successfully" });
  } catch (error) {
    console.error(
      "Error sending test webhook:",
      error.response?.data || error.message
    );
    res.status(500).json({ error: "Failed to send test alert" });
  }
});

module.exports = router;
