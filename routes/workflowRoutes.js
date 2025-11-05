const express = require("express");
const router = express.Router();
const Workflow = require("../models/Workflow");
const Log = require("../models/Log");

// Middleware to check authentication
const isAuthenticated = (req, res, next) => {
  if (req.session.userId && req.session.accessToken) {
    next();
  } else {
    res.status(401).json({ error: "Unauthorized" });
  }
};

/**
 * GET /api/workflows
 * Fetch all workflows for the authenticated user
 */
router.get("/workflows", isAuthenticated, async (req, res) => {
  try {
    const userId = req.session.userId;
    const workflows = await Workflow.find({ userId }).sort({ createdAt: -1 });

    res.json({
      success: true,
      workflows: workflows.map((w) => ({
        id: w._id,
        name: w.name,
        description: w.description,
        trigger: w.trigger,
        action: w.action,
        enabled: w.enabled,
        executionCount: w.executionCount,
        lastExecuted: w.lastExecuted,
        createdAt: w.createdAt,
        updatedAt: w.updatedAt,
        nodes: w.nodes,
        connections: w.connections,
      })),
    });
  } catch (error) {
    console.error("Error fetching workflows:", error);
    res.status(500).json({ error: "Failed to fetch workflows" });
  }
});

/**
 * POST /api/workflows
 * Create a new automation workflow
 */
router.post("/workflows", isAuthenticated, async (req, res) => {
  try {
    const userId = req.session.userId;
    const { name, description, trigger, action, nodes, connections, enabled } =
      req.body;

    // Validate required fields
    if (!name || !trigger || !action) {
      return res
        .status(400)
        .json({ error: "Name, trigger, and action are required" });
    }

    // Create new workflow
    const workflow = new Workflow({
      userId,
      name,
      description: description || "",
      trigger,
      action,
      nodes: nodes || [],
      connections: connections || [],
      enabled: enabled !== undefined ? enabled : true,
    });

    await workflow.save();

    // Log workflow creation
    const log = new Log({
      userId,
      workflowId: workflow._id,
      workflowName: workflow.name,
      eventType: "manual",
      actionType: action.type,
      status: "success",
      result: "Workflow created successfully",
      eventData: {
        repository: trigger.repository,
      },
    });
    await log.save();

    res.json({
      success: true,
      message: "Workflow created successfully",
      workflow: {
        id: workflow._id,
        name: workflow.name,
        description: workflow.description,
        trigger: workflow.trigger,
        action: workflow.action,
        enabled: workflow.enabled,
        nodes: workflow.nodes,
        connections: workflow.connections,
      },
    });
  } catch (error) {
    console.error("Error creating workflow:", error);
    res.status(500).json({ error: "Failed to create workflow" });
  }
});

/**
 * PUT /api/workflows/:id
 * Update an existing workflow
 */
router.put("/workflows/:id", isAuthenticated, async (req, res) => {
  try {
    const userId = req.session.userId;
    const workflowId = req.params.id;
    const updates = req.body;

    const workflow = await Workflow.findOne({ _id: workflowId, userId });

    if (!workflow) {
      return res.status(404).json({ error: "Workflow not found" });
    }

    // Update fields
    if (updates.name) workflow.name = updates.name;
    if (updates.description !== undefined)
      workflow.description = updates.description;
    if (updates.trigger) workflow.trigger = updates.trigger;
    if (updates.action) workflow.action = updates.action;
    if (updates.nodes) workflow.nodes = updates.nodes;
    if (updates.connections) workflow.connections = updates.connections;
    if (updates.enabled !== undefined) workflow.enabled = updates.enabled;

    await workflow.save();

    res.json({
      success: true,
      message: "Workflow updated successfully",
      workflow: {
        id: workflow._id,
        name: workflow.name,
        description: workflow.description,
        trigger: workflow.trigger,
        action: workflow.action,
        enabled: workflow.enabled,
        nodes: workflow.nodes,
        connections: workflow.connections,
      },
    });
  } catch (error) {
    console.error("Error updating workflow:", error);
    res.status(500).json({ error: "Failed to update workflow" });
  }
});

/**
 * DELETE /api/workflows/:id
 * Delete a workflow
 */
router.delete("/workflows/:id", isAuthenticated, async (req, res) => {
  try {
    const userId = req.session.userId;
    const workflowId = req.params.id;

    const workflow = await Workflow.findOneAndDelete({
      _id: workflowId,
      userId,
    });

    if (!workflow) {
      return res.status(404).json({ error: "Workflow not found" });
    }

    res.json({
      success: true,
      message: "Workflow deleted successfully",
    });
  } catch (error) {
    console.error("Error deleting workflow:", error);
    res.status(500).json({ error: "Failed to delete workflow" });
  }
});

/**
 * POST /api/workflows/:id/toggle
 * Enable/disable a workflow
 */
router.post("/workflows/:id/toggle", isAuthenticated, async (req, res) => {
  try {
    const userId = req.session.userId;
    const workflowId = req.params.id;

    const workflow = await Workflow.findOne({ _id: workflowId, userId });

    if (!workflow) {
      return res.status(404).json({ error: "Workflow not found" });
    }

    workflow.enabled = !workflow.enabled;
    await workflow.save();

    res.json({
      success: true,
      message: `Workflow ${workflow.enabled ? "enabled" : "disabled"}`,
      enabled: workflow.enabled,
    });
  } catch (error) {
    console.error("Error toggling workflow:", error);
    res.status(500).json({ error: "Failed to toggle workflow" });
  }
});

/**
 * GET /api/workflows/:id
 * Get a single workflow by ID
 */
router.get("/workflows/:id", isAuthenticated, async (req, res) => {
  try {
    const userId = req.session.userId;
    const workflowId = req.params.id;

    const workflow = await Workflow.findOne({ _id: workflowId, userId });

    if (!workflow) {
      return res.status(404).json({ error: "Workflow not found" });
    }

    res.json({
      success: true,
      workflow: {
        id: workflow._id,
        name: workflow.name,
        description: workflow.description,
        trigger: workflow.trigger,
        action: workflow.action,
        enabled: workflow.enabled,
        executionCount: workflow.executionCount,
        lastExecuted: workflow.lastExecuted,
        nodes: workflow.nodes,
        connections: workflow.connections,
        createdAt: workflow.createdAt,
        updatedAt: workflow.updatedAt,
      },
    });
  } catch (error) {
    console.error("Error fetching workflow:", error);
    res.status(500).json({ error: "Failed to fetch workflow" });
  }
});

module.exports = router;
