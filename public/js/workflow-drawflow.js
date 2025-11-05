/**
 * Workflow Builder with Drawflow
 * Modern node-based workflow editor like n8n
 */

let editor;
let currentUser = null;
let currentWorkflow = null;

// Initialize on page load
document.addEventListener("DOMContentLoaded", async () => {
  console.log("🚀 Initializing Drawflow Workflow Builder...");
  
  await checkAuthStatus();
  initializeDrawflow();
  setupDragAndDrop();
  setupToolbarButtons();
  
  console.log("✅ Drawflow Ready!");
});

// Initialize Drawflow editor
function initializeDrawflow() {
  const container = document.getElementById("drawflow");
  
  if (!container) {
    console.error("❌ Drawflow container not found!");
    return;
  }
  
  if (typeof Drawflow === 'undefined') {
    console.error("❌ Drawflow library not loaded!");
    alert("Drawflow library failed to load. Please refresh the page.");
    return;
  }
  
  try {
    editor = new Drawflow(container);
    
    editor.reroute = true;
    editor.reroute_fix_curvature = true;
    editor.force_first_input = false;
    
    editor.start();
    
    // Set zoom level
    editor.zoom_min = 0.5;
    editor.zoom_max = 2;
    editor.zoom_value = 0.7;
    
    console.log("✅ Drawflow initialized successfully");
  } catch (error) {
    console.error("❌ Drawflow initialization failed:", error);
    alert("Failed to initialize workflow editor: " + error.message);
  }
}

// Setup drag and drop from sidebar
function setupDragAndDrop() {
  const nodeItems = document.querySelectorAll(".node-item");
  
  nodeItems.forEach(item => {
    item.setAttribute("draggable", "true");
    
    item.addEventListener("dragstart", (e) => {
      e.dataTransfer.setData("node-type", item.dataset.type);
      e.dataTransfer.setData("node-subtype", item.dataset.subtype);
      console.log("🎯 Dragging:", item.dataset.subtype);
    });
  });
  
  const drawflowContainer = document.getElementById("drawflow");
  
  drawflowContainer.addEventListener("dragover", (e) => {
    e.preventDefault();
  });
  
  drawflowContainer.addEventListener("drop", (e) => {
    e.preventDefault();
    
    const nodeType = e.dataTransfer.getData("node-type");
    const nodeSubtype = e.dataTransfer.getData("node-subtype");
    
    if (!nodeType || !nodeSubtype) return;
    
    // Get mouse position relative to editor
    const rect = drawflowContainer.getBoundingClientRect();
    const posX = (e.clientX - rect.left) * (editor.precanvas.clientWidth / (editor.precanvas.clientWidth * editor.zoom)) - (editor.precanvas.getBoundingClientRect().x - rect.left);
    const posY = (e.clientY - rect.top) * (editor.precanvas.clientHeight / (editor.precanvas.clientHeight * editor.zoom)) - (editor.precanvas.getBoundingClientRect().y - rect.top);
    
    addNodeToCanvas(nodeType, nodeSubtype, posX, posY);
  });
  
  console.log("✅ Drag and drop enabled");
}

// Add node to canvas
function addNodeToCanvas(type, subtype, posX, posY) {
  const nodeConfig = getNodeConfig(type, subtype);
  
  const html = `
    <div class="drawflow-node">
      <div class="node-header ${nodeConfig.color}">
        <i class="${nodeConfig.icon}"></i>
        <span>${nodeConfig.title}</span>
      </div>
      <div class="node-body">
        <p>${nodeConfig.description}</p>
      </div>
    </div>
  `;
  
  const inputs = type === "trigger" ? 0 : 1;
  const outputs = 1;
  
  editor.addNode(
    nodeSubtype,
    inputs,
    outputs,
    posX,
    posY,
    nodeSubtype,
    { type, subtype },
    html
  );
  
  console.log(`✅ Added ${nodeSubtype} node at (${posX}, ${posY})`);
}

// Get node configuration
function getNodeConfig(type, subtype) {
  const configs = {
    commit: {
      title: "Commit",
      description: "On new commit",
      icon: "fas fa-code-commit",
      color: "node-trigger"
    },
    push: {
      title: "Push",
      description: "On push event",
      icon: "fas fa-upload",
      color: "node-trigger"
    },
    pull_request: {
      title: "Pull Request",
      description: "On PR created",
      icon: "fas fa-code-pull-request",
      color: "node-trigger"
    },
    issue: {
      title: "Issue",
      description: "On issue created",
      icon: "fas fa-circle-exclamation",
      color: "node-trigger"
    },
    release: {
      title: "Release",
      description: "On new release",
      icon: "fas fa-tag",
      color: "node-trigger"
    },
    star: {
      title: "Star",
      description: "On repo starred",
      icon: "fas fa-star",
      color: "node-trigger"
    },
    fork: {
      title: "Fork",
      description: "On repo forked",
      icon: "fas fa-code-fork",
      color: "node-trigger"
    },
    discord_alert: {
      title: "Discord Alert",
      description: "Send Discord message",
      icon: "fab fa-discord",
      color: "node-action"
    },
    email: {
      title: "Email",
      description: "Send email notification",
      icon: "fas fa-envelope",
      color: "node-action"
    },
    webhook: {
      title: "Webhook",
      description: "Call custom URL",
      icon: "fas fa-link",
      color: "node-action"
    },
    slack: {
      title: "Slack",
      description: "Send Slack message",
      icon: "fab fa-slack",
      color: "node-action"
    },
    teams: {
      title: "Teams",
      description: "Send Teams message",
      icon: "fab fa-microsoft",
      color: "node-action"
    },
    custom: {
      title: "Custom HTTP",
      description: "Custom request",
      icon: "fas fa-code",
      color: "node-action"
    }
  };
  
  return configs[subtype] || {
    title: subtype,
    description: "Node",
    icon: "fas fa-circle",
    color: "node-action"
  };
}

// Setup toolbar buttons
function setupToolbarButtons() {
  document.getElementById("newWorkflowBtn")?.addEventListener("click", () => {
    if (confirm("Clear canvas and create new workflow?")) {
      editor.clear();
      currentWorkflow = null;
      document.getElementById("workflowTitle").textContent = "New Workflow";
    }
  });
  
  document.getElementById("saveWorkflowBtn")?.addEventListener("click", () => {
    const modal = new bootstrap.Modal(document.getElementById("saveModal"));
    modal.show();
  });
  
  document.getElementById("confirmSaveBtn")?.addEventListener("click", saveWorkflow);
  
  document.getElementById("clearCanvasBtn")?.addEventListener("click", () => {
    if (confirm("Clear all nodes?")) {
      editor.clear();
    }
  });
  
  // Zoom controls
  document.getElementById("zoomInBtn")?.addEventListener("click", () => {
    editor.zoom_in();
    updateZoomLevel();
  });
  
  document.getElementById("zoomOutBtn")?.addEventListener("click", () => {
    editor.zoom_out();
    updateZoomLevel();
  });
  
  document.getElementById("resetZoomBtn")?.addEventListener("click", () => {
    editor.zoom_reset();
    updateZoomLevel();
  });
  
  document.getElementById("exportWorkflowBtn")?.addEventListener("click", exportWorkflow);
}

// Update zoom level display
function updateZoomLevel() {
  const zoomPercent = Math.round(editor.zoom * 100);
  document.getElementById("zoomLevel").textContent = `${zoomPercent}%`;
}

// Save workflow
async function saveWorkflow() {
  const workflowName = document.getElementById("workflowName").value.trim();
  const workflowDesc = document.getElementById("workflowDescription").value.trim();
  
  if (!workflowName) {
    alert("Please enter a workflow name");
    return;
  }
  
  const workflowData = editor.export();
  
  try {
    const response = await fetch("/api/workflows", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: workflowName,
        description: workflowDesc,
        workflow: workflowData
      })
    });
    
    if (response.ok) {
      const data = await response.json();
      currentWorkflow = data.workflow;
      document.getElementById("workflowTitle").textContent = workflowName;
      
      const modal = bootstrap.Modal.getInstance(document.getElementById("saveModal"));
      modal.hide();
      
      showToast("Workflow saved successfully!", "success");
      loadWorkflows();
    } else {
      throw new Error("Failed to save workflow");
    }
  } catch (error) {
    console.error("Save error:", error);
    showToast("Failed to save workflow", "error");
  }
}

// Export workflow to JSON
function exportWorkflow() {
  const data = editor.export();
  const json = JSON.stringify(data, null, 2);
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  
  const a = document.createElement("a");
  a.href = url;
  a.download = `workflow-${Date.now()}.json`;
  a.click();
  
  URL.revokeObjectURL(url);
  showToast("Workflow exported!", "success");
}

// Check auth status
async function checkAuthStatus() {
  try {
    const response = await fetch("/api/auth/status");
    if (response.ok) {
      const data = await response.json();
      currentUser = data.user;
      document.getElementById("username")?.textContent = data.user.username;
    }
  } catch (error) {
    console.error("Auth check failed:", error);
  }
}

// Show toast notification
function showToast(message, type = "info") {
  console.log(`📢 ${type.toUpperCase()}: ${message}`);
  // You can implement a toast UI here
}

// Load saved workflows
async function loadWorkflows() {
  try {
    const response = await fetch("/api/workflows");
    if (response.ok) {
      const data = await response.json();
      displayWorkflows(data.workflows);
    }
  } catch (error) {
    console.error("Failed to load workflows:", error);
  }
}

function displayWorkflows(workflows) {
  const container = document.getElementById("workflowsList");
  if (!container) return;
  
  container.innerHTML = workflows.map(w => `
    <div class="workflow-list-item" onclick="loadWorkflow('${w._id}')">
      <strong>${w.name}</strong>
      <small class="text-muted d-block">${w.description || ''}</small>
    </div>
  `).join('');
}

async function loadWorkflow(id) {
  try {
    const response = await fetch(`/api/workflows/${id}`);
    if (response.ok) {
      const data = await response.json();
      editor.import(data.workflow.workflow);
      currentWorkflow = data.workflow;
      document.getElementById("workflowTitle").textContent = data.workflow.name;
      showToast("Workflow loaded!", "success");
    }
  } catch (error) {
    console.error("Failed to load workflow:", error);
    showToast("Failed to load workflow", "error");
  }
}

// Load workflows on init
setTimeout(loadWorkflows, 1000);
