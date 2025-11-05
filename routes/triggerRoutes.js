const express = require("express");
const router = express.Router();
const axios = require("axios");
const Workflow = require("../models/Workflow");
const Log = require("../models/Log");
const User = require("../models/User");

// Middleware to check authentication
const isAuthenticated = (req, res, next) => {
  if (req.session.userId && req.session.accessToken) {
    next();
  } else {
    res.status(401).json({ error: "Unauthorized" });
  }
};

/**
 * Execute a workflow action
 * This function handles the actual execution of workflow actions
 */
async function executeWorkflowAction(workflow, eventData, userId) {
  const startTime = Date.now();
  let status = "success";
  let result = "";
  let error = "";

  try {
    const actionType = workflow.action.type;
    const actionConfig = workflow.action.config;

    switch (actionType) {
      case "discord_alert":
        // Send Discord webhook
        const webhookUrl =
          process.env.DISCORD_WEBHOOK_URL || actionConfig.get("webhookUrl");

        if (!webhookUrl || webhookUrl.includes("your_discord_webhook")) {
          throw new Error("Discord webhook URL not configured");
        }

        const embed = {
          title: "🤖 Automation Triggered",
          color: 5814783,
          fields: [
            {
              name: "📋 Workflow",
              value: workflow.name,
              inline: true,
            },
            {
              name: "⚡ Trigger",
              value: workflow.trigger.type,
              inline: true,
            },
            {
              name: "📦 Repository",
              value: eventData.repository || "N/A",
              inline: false,
            },
          ],
          timestamp: new Date().toISOString(),
          footer: {
            text: "GitHub Automation Platform",
          },
        };

        // Add event-specific fields
        if (eventData.message) {
          embed.fields.push({
            name: "💬 Message",
            value: eventData.message.substring(0, 200),
            inline: false,
          });
        }

        if (eventData.author) {
          embed.fields.push({
            name: "👤 Author",
            value: eventData.author,
            inline: true,
          });
        }

        if (eventData.commitId) {
          embed.fields.push({
            name: "🔗 Commit ID",
            value: eventData.commitId.substring(0, 7),
            inline: true,
          });
        }

        await axios.post(webhookUrl, { embeds: [embed] });
        result = "Discord alert sent successfully";
        break;

      case "email":
        // Placeholder for email action
        result = "Email action not yet implemented";
        status = "skipped";
        break;

      case "webhook":
        // Custom webhook call
        const customWebhookUrl = actionConfig.get("url");
        if (customWebhookUrl) {
          await axios.post(customWebhookUrl, {
            workflow: workflow.name,
            trigger: workflow.trigger.type,
            event: eventData,
            timestamp: new Date().toISOString(),
          });
          result = "Custom webhook called successfully";
        } else {
          throw new Error("Webhook URL not configured");
        }
        break;

      case "slack":
        // Placeholder for Slack action
        result = "Slack action not yet implemented";
        status = "skipped";
        break;

      default:
        result = "Unknown action type";
        status = "skipped";
    }
  } catch (err) {
    console.error("Error executing workflow action:", err);
    status = "failed";
    error = err.message;
    result = "Action execution failed";
  }

  const executionTime = Date.now() - startTime;

  // Create log entry
  const log = new Log({
    userId,
    workflowId: workflow._id,
    workflowName: workflow.name,
    eventType: eventData.type || "commit",
    eventData,
    actionType: workflow.action.type,
    status,
    result,
    error,
    executionTime,
  });

  await log.save();

  // Update workflow execution stats
  workflow.executionCount += 1;
  workflow.lastExecuted = new Date();
  await workflow.save();

  return { status, result, error, executionTime };
}

/**
 * POST /api/trigger/github
 * Simulate a GitHub webhook event
 * This endpoint triggers matching workflows
 */
router.post("/trigger/github", isAuthenticated, async (req, res) => {
  try {
    const userId = req.session.userId;
    const { repository, eventType, eventData } = req.body;

    if (!repository || !eventType) {
      return res
        .status(400)
        .json({ error: "Repository and eventType are required" });
    }

    // Find all enabled workflows that match this trigger
    const matchingWorkflows = await Workflow.find({
      userId,
      enabled: true,
      "trigger.type": eventType,
      "trigger.repository": repository,
    });

    if (matchingWorkflows.length === 0) {
      return res.json({
        success: true,
        message: "No matching workflows found",
        triggered: 0,
      });
    }

    // Execute all matching workflows
    const results = [];
    for (const workflow of matchingWorkflows) {
      const result = await executeWorkflowAction(
        workflow,
        {
          type: eventType,
          repository,
          ...eventData,
        },
        userId
      );

      results.push({
        workflowId: workflow._id,
        workflowName: workflow.name,
        ...result,
      });
    }

    res.json({
      success: true,
      message: `Triggered ${matchingWorkflows.length} workflow(s)`,
      triggered: matchingWorkflows.length,
      results,
    });
  } catch (error) {
    console.error("Error triggering workflows:", error);
    res.status(500).json({ error: "Failed to trigger workflows" });
  }
});

/**
 * POST /api/execute/:id
 * Manually execute a specific workflow
 */
router.post("/execute/:id", isAuthenticated, async (req, res) => {
  try {
    const userId = req.session.userId;
    const workflowId = req.params.id;
    const { eventData } = req.body;

    const workflow = await Workflow.findOne({ _id: workflowId, userId });

    if (!workflow) {
      return res.status(404).json({ error: "Workflow not found" });
    }

    if (!workflow.enabled) {
      return res.status(400).json({ error: "Workflow is disabled" });
    }

    // Execute the workflow
    const result = await executeWorkflowAction(
      workflow,
      {
        type: "manual",
        repository: workflow.trigger.repository,
        ...eventData,
      },
      userId
    );

    res.json({
      success: true,
      message: "Workflow executed successfully",
      workflowName: workflow.name,
      ...result,
    });
  } catch (error) {
    console.error("Error executing workflow:", error);
    res.status(500).json({ error: "Failed to execute workflow" });
  }
});

/**
 * GET /api/logs
 * Get execution logs for the authenticated user
 */
router.get("/logs", isAuthenticated, async (req, res) => {
  try {
    const userId = req.session.userId;
    const limit = parseInt(req.query.limit) || 50;
    const skip = parseInt(req.query.skip) || 0;

    const logs = await Log.find({ userId })
      .sort({ timestamp: -1 })
      .limit(limit)
      .skip(skip);

    const totalLogs = await Log.countDocuments({ userId });

    res.json({
      success: true,
      logs: logs.map((log) => ({
        id: log._id,
        workflowId: log.workflowId,
        workflowName: log.workflowName,
        eventType: log.eventType,
        eventData: log.eventData,
        actionType: log.actionType,
        status: log.status,
        result: log.result,
        error: log.error,
        executionTime: log.executionTime,
        timestamp: log.timestamp,
      })),
      total: totalLogs,
      limit,
      skip,
    });
  } catch (error) {
    console.error("Error fetching logs:", error);
    res.status(500).json({ error: "Failed to fetch logs" });
  }
});

/**
 * GET /api/logs/workflow/:id
 * Get logs for a specific workflow
 */
router.get("/logs/workflow/:id", isAuthenticated, async (req, res) => {
  try {
    const userId = req.session.userId;
    const workflowId = req.params.id;
    const limit = parseInt(req.query.limit) || 50;

    const logs = await Log.find({ userId, workflowId })
      .sort({ timestamp: -1 })
      .limit(limit);

    res.json({
      success: true,
      logs: logs.map((log) => ({
        id: log._id,
        eventType: log.eventType,
        eventData: log.eventData,
        actionType: log.actionType,
        status: log.status,
        result: log.result,
        error: log.error,
        executionTime: log.executionTime,
        timestamp: log.timestamp,
      })),
    });
  } catch (error) {
    console.error("Error fetching workflow logs:", error);
    res.status(500).json({ error: "Failed to fetch logs" });
  }
});

/**
 * DELETE /api/logs
 * Clear all logs for the authenticated user
 */
router.delete("/logs", isAuthenticated, async (req, res) => {
  try {
    const userId = req.session.userId;
    await Log.deleteMany({ userId });

    res.json({
      success: true,
      message: "All logs cleared successfully",
    });
  } catch (error) {
    console.error("Error clearing logs:", error);
    res.status(500).json({ error: "Failed to clear logs" });
  }
});

module.exports = router;
