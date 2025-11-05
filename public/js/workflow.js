/**
 * Workflow Builder JavaScript
 * Handles drag-and-drop workflow creation, node management, and connections
 */

// Global variables
let currentUser = null;
let workflows = [];
let currentWorkflow = null;
let nodes = [];
let connections = [];
let selectedNode = null;
let draggedElement = null;
let nodeCounter = 0;
let isDraggingNode = false;
let dragOffset = { x: 0, y: 0 };
let isConnecting = false;
let connectionStart = null;
let zoomLevel = 1;
let panOffset = { x: 0, y: 0 };
let isPanning = false;
let panStart = { x: 0, y: 0 };
let copiedNode = null;

// Initialize on page load
document.addEventListener("DOMContentLoaded", async () => {
  console.log("🚀 Workflow Builder Loading...");
  await checkAuthStatus();
  console.log("✅ Auth Status Checked");
  setupEventListeners();
  console.log("✅ Event Listeners Setup");
  await loadWorkflows();
  console.log("✅ Workflows Loaded");
  setupKeyboardShortcuts();
  console.log("✅ Keyboard Shortcuts Setup");

  // Create demo workflow: Star trigger -> Console action
  createDemoWorkflow();
});

// Check authentication
async function checkAuthStatus() {
  try {
    const response = await fetch("/auth/status");
    const data = await response.json();

    if (!data.authenticated) {
      window.location.href = "/";
      return;
    }

    currentUser = data.user;
    document.getElementById("userName").textContent = currentUser.username;
    document.getElementById("userAvatar").src =
      currentUser.avatarUrl || "https://via.placeholder.com/30";
  } catch (error) {
    console.error("Error checking auth:", error);
    window.location.href = "/";
  }
}

// Setup event listeners
function setupEventListeners() {
  console.log("🔧 Setting up event listeners...");

  // Node palette drag events
  const nodeItems = document.querySelectorAll(".node-item");
  console.log(`📦 Found ${nodeItems.length} node items in palette`);

  if (nodeItems.length === 0) {
    console.error("❌ No node items found! Check HTML structure.");
    return;
  }

  nodeItems.forEach((item, index) => {
    // Force draggable in multiple ways
    item.setAttribute("draggable", "true");
    item.draggable = true;
    item.style.cursor = "grab";
    item.style.userSelect = "none";
    item.style.webkitUserSelect = "none";
    item.style.touchAction = "none";

    // Test mousedown event
    item.addEventListener("mousedown", function (e) {
      console.log("🖱️ MOUSEDOWN on node item:", {
        type: this.dataset.type,
        subtype: this.dataset.subtype,
        button: e.button,
        target: e.target.tagName,
      });
    });

    // Add drag listeners with useCapture
    item.addEventListener("dragstart", handlePaletteDragStart, false);
    item.addEventListener("dragend", handlePaletteDragEnd, false);

    // Also try inline handler as fallback
    item.ondragstart = function (e) {
      console.log("🎯 INLINE ondragstart triggered!", {
        type: this.dataset.type,
        subtype: this.dataset.subtype,
      });
      handlePaletteDragStart(e);
    };

    // Log first item for debugging
    if (index === 0) {
      console.log("📦 First node item:", {
        type: item.dataset.type,
        subtype: item.dataset.subtype,
        draggable: item.getAttribute("draggable"),
        draggableProperty: item.draggable,
        tagName: item.tagName,
        classList: Array.from(item.classList),
      });
    }
  });

  // Canvas drop events - DOCUMENT LEVEL APPROACH
  const canvasArea = document.getElementById("canvasArea");
  const canvasContent = document.getElementById("canvasContent");

  if (!canvasArea) {
    console.error("❌ canvasArea NOT FOUND!");
    return;
  }

  console.log("🎨 Setting up drop zone - DOCUMENT LEVEL");

  // Add to DOCUMENT to catch all events
  document.addEventListener(
    "dragover",
    function (e) {
      // Check if we're over the canvas
      const rect = canvasArea.getBoundingClientRect();
      const isOverCanvas =
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom;

      if (isOverCanvas) {
        e.preventDefault();
        e.dataTransfer.dropEffect = "copy";
        console.log("🔄 DOCUMENT dragover - over canvas!");
        canvasArea.style.background = "#e3f2fd";
      } else {
        canvasArea.style.background = "white";
      }
    },
    false
  );

  document.addEventListener(
    "drop",
    function (e) {
      const rect = canvasArea.getBoundingClientRect();
      const isOverCanvas =
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom;

      if (isOverCanvas) {
        e.preventDefault();
        e.stopPropagation();
        console.log("📍 DOCUMENT DROP - on canvas!", {
          x: e.clientX,
          y: e.clientY,
        });

        canvasArea.style.background = "white";

        if (!draggedElement) {
          console.error("❌ No draggedElement!");
          return;
        }

        const contentRect = canvasContent.getBoundingClientRect();
        const x = e.clientX - contentRect.left - 60;
        const y = e.clientY - contentRect.top - 20;

        console.log("✅ Creating node:", draggedElement, "at", { x, y });
        createNode(draggedElement.type, draggedElement.subtype, x, y);

        // Hide empty message
        const emptyCanvas = document.querySelector(".empty-canvas");
        if (emptyCanvas) emptyCanvas.style.display = "none";
      }
    },
    false
  );

  console.log("✅ Drop handlers attached to DOCUMENT");

  canvasContent.addEventListener("click", (e) => {
    // Deselect when clicking empty canvas
    if (
      e.target === canvasContent ||
      e.target.classList.contains("empty-canvas")
    ) {
      deselectNode();
    }
  });

  // Toolbar buttons
  document
    .getElementById("newWorkflowBtn")
    .addEventListener("click", createNewWorkflow);
  document
    .getElementById("saveWorkflowBtn")
    .addEventListener("click", showSaveModal);
  document
    .getElementById("testWorkflowBtn")
    .addEventListener("click", testWorkflow);
  document
    .getElementById("clearCanvasBtn")
    .addEventListener("click", clearCanvas);
  document
    .getElementById("confirmSaveBtn")
    .addEventListener("click", saveWorkflow);
}

// Handle drag start from palette
function handlePaletteDragStart(e) {
  console.log("🎯 Drag started:", e.currentTarget.dataset);

  const type = e.currentTarget.dataset.type;
  const subtype = e.currentTarget.dataset.subtype;

  draggedElement = { type, subtype };

  // IMPORTANT: Set actual data for the drag
  e.dataTransfer.effectAllowed = "copy";
  e.dataTransfer.setData("text/plain", JSON.stringify({ type, subtype }));
  e.dataTransfer.setData("application/json", JSON.stringify({ type, subtype }));

  console.log("✅ Drag data set:", draggedElement);
}

function handlePaletteDragEnd(e) {
  console.log("🎯 Drag ended");
  draggedElement = null;
}

// Handle canvas drag over
function handleCanvasDragOver(e) {
  e.preventDefault();
  e.dataTransfer.dropEffect = "copy";
  console.log("🔄 Drag over canvas - this should appear when hovering!");
}

// Handle drop on canvas
function handleCanvasDrop(e) {
  e.preventDefault();
  console.log("📍 DROP EVENT FIRED! draggedElement:", draggedElement);
  console.log("📍 Drop position:", { clientX: e.clientX, clientY: e.clientY });

  if (!draggedElement) {
    console.warn("⚠️ No dragged element!");
    return;
  }

  const canvasRect = e.currentTarget.getBoundingClientRect();
  const x = e.clientX - canvasRect.left - 20;
  const y = e.clientY - canvasRect.top - 20;

  console.log(`📍 Creating node at position: x=${x}, y=${y}`);
  createNode(draggedElement.type, draggedElement.subtype, x, y);
  draggedElement = null;

  // Hide empty message
  const emptyCanvas = document.querySelector(".empty-canvas");
  if (emptyCanvas) emptyCanvas.style.display = "none";
}

// Create a new node
function createNode(type, subtype, x, y) {
  const nodeId = `node-${++nodeCounter}`;

  const node = {
    id: nodeId,
    type: type,
    subtype: subtype,
    position: { x, y },
    data: {
      repository: "",
      branch: "main",
      webhookUrl: "",
      message: "",
    },
  };

  nodes.push(node);
  renderNode(node);
}

// Render a node on the canvas
function renderNode(node) {
  const nodeEl = document.createElement("div");
  nodeEl.className = `workflow-node ${node.type}`;
  nodeEl.id = node.id;
  nodeEl.setAttribute("data-subtype", node.subtype);
  nodeEl.style.left = `${node.position.x}px`;
  nodeEl.style.top = `${node.position.y}px`;

  // Node icon based on type and subtype
  let icon = "fa-circle";
  let title = node.subtype;

  if (node.type === "trigger") {
    if (node.subtype === "commit") icon = "fa-code-branch";
    if (node.subtype === "push") icon = "fa-upload";
    if (node.subtype === "pull_request") icon = "fa-code-branch";
    if (node.subtype === "star") icon = "fa-star";
    if (node.subtype === "fork") icon = "fa-code-fork";
    if (node.subtype === "issue") icon = "fa-exclamation-circle";
    if (node.subtype === "release") icon = "fa-tag";
    title = node.subtype.replace("_", " ").toUpperCase();
  } else if (node.type === "action") {
    if (node.subtype === "discord_alert") icon = "fab fa-discord";
    if (node.subtype === "email") icon = "fa-envelope";
    if (node.subtype === "webhook") icon = "fa-link";
    if (node.subtype === "console") icon = "fa-terminal";
    if (node.subtype === "slack") icon = "fab fa-slack";
    if (node.subtype === "teams") icon = "fab fa-microsoft";
    title = node.subtype.replace("_", " ").toUpperCase();
  }

  nodeEl.innerHTML = `
        <div class="node-header">
            <div class="node-title">
                <i class="fas ${icon}"></i>
                ${title}
            </div>
            <span class="node-delete" onclick="deleteNode('${node.id}')">
                <i class="fas fa-times"></i>
            </span>
        </div>
        <div class="node-body">
            <small class="text-muted">${
              node.type === "trigger" ? "Trigger Event" : "Action"
            }</small>
        </div>
        <div class="connection-port port-input" data-node="${
          node.id
        }" data-port="input"></div>
        <div class="connection-port port-output" data-node="${
          node.id
        }" data-port="output"></div>
    `;

  // Make node draggable
  nodeEl.addEventListener("mousedown", startNodeDrag);
  nodeEl.addEventListener("click", (e) => {
    e.stopPropagation();
    selectNode(node.id);
  });

  // Right-click context menu
  nodeEl.addEventListener("contextmenu", (e) => {
    e.preventDefault();
    e.stopPropagation();
    selectNode(node.id);
    showNodeContextMenu(e, node.id);
  });

  // Right-click context menu
  nodeEl.addEventListener("contextmenu", (e) => {
    e.preventDefault();
    showNodeContextMenu(e, node.id);
  });

  // Connection ports
  const outputPort = nodeEl.querySelector(".port-output");
  outputPort.addEventListener("mousedown", startConnection);

  document.getElementById("canvasContent").appendChild(nodeEl);
}

// Start dragging a node
function startNodeDrag(e) {
  if (e.target.closest(".node-delete") || e.target.closest(".connection-port"))
    return;

  isDraggingNode = true;
  selectedNode = e.currentTarget.id;

  const rect = e.currentTarget.getBoundingClientRect();
  const canvasRect = document
    .getElementById("canvasContent")
    .getBoundingClientRect();

  dragOffset.x = e.clientX - rect.left;
  dragOffset.y = e.clientY - rect.top;

  document.addEventListener("mousemove", dragNode);
  document.addEventListener("mouseup", stopNodeDrag);

  e.currentTarget.style.cursor = "grabbing";
}

// Drag node
function dragNode(e) {
  if (!isDraggingNode || !selectedNode) return;

  const nodeEl = document.getElementById(selectedNode);
  const canvasRect = document
    .getElementById("canvasContent")
    .getBoundingClientRect();

  let x = e.clientX - canvasRect.left - dragOffset.x;
  let y = e.clientY - canvasRect.top - dragOffset.y;

  // Keep within bounds
  x = Math.max(0, Math.min(x, canvasRect.width - nodeEl.offsetWidth));
  y = Math.max(0, Math.min(y, canvasRect.height - nodeEl.offsetHeight));

  nodeEl.style.left = `${x}px`;
  nodeEl.style.top = `${y}px`;

  // Update node position in data
  const node = nodes.find((n) => n.id === selectedNode);
  if (node) {
    node.position = { x, y };
  }

  // Redraw connections
  drawConnections();
}

// Stop dragging node
function stopNodeDrag(e) {
  if (isDraggingNode && selectedNode) {
    const nodeEl = document.getElementById(selectedNode);
    if (nodeEl) nodeEl.style.cursor = "move";
  }

  isDraggingNode = false;
  document.removeEventListener("mousemove", dragNode);
  document.removeEventListener("mouseup", stopNodeDrag);
}

// Start connection
function startConnection(e) {
  e.stopPropagation();
  isConnecting = true;
  connectionStart = {
    nodeId: e.currentTarget.dataset.node,
    port: e.currentTarget.dataset.port,
  };

  document.addEventListener("mouseup", endConnection);
}

// End connection
function endConnection(e) {
  if (!isConnecting) return;

  const target = e.target.closest(".connection-port");
  if (
    target &&
    target.dataset.port === "input" &&
    target.dataset.node !== connectionStart.nodeId
  ) {
    // Create connection
    const connection = {
      source: connectionStart.nodeId,
      target: target.dataset.node,
    };

    // Check if connection already exists
    const exists = connections.some(
      (c) => c.source === connection.source && c.target === connection.target
    );

    if (!exists) {
      connections.push(connection);
      drawConnections();
    }
  }

  isConnecting = false;
  connectionStart = null;
  document.removeEventListener("mouseup", endConnection);
}

// Draw all connections
function drawConnections() {
  const svg = document.getElementById("connectionsCanvas");
  svg.innerHTML = "";

  connections.forEach((conn, index) => {
    const sourceEl = document.getElementById(conn.source);
    const targetEl = document.getElementById(conn.target);

    if (!sourceEl || !targetEl) return;

    const sourcePort = sourceEl.querySelector(".port-output");
    const targetPort = targetEl.querySelector(".port-input");

    const canvasRect = svg.getBoundingClientRect();
    const sourceRect = sourcePort.getBoundingClientRect();
    const targetRect = targetPort.getBoundingClientRect();

    const x1 = sourceRect.left - canvasRect.left + sourceRect.width / 2;
    const y1 = sourceRect.top - canvasRect.top + sourceRect.height / 2;
    const x2 = targetRect.left - canvasRect.left + targetRect.width / 2;
    const y2 = targetRect.top - canvasRect.top + targetRect.height / 2;

    // Create curved path
    const dx = x2 - x1;
    const dy = y2 - y1;
    const curvature = 0.3;

    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute(
      "d",
      `M ${x1} ${y1} C ${x1 + dx * curvature} ${y1}, ${
        x2 - dx * curvature
      } ${y2}, ${x2} ${y2}`
    );
    path.setAttribute("data-connection-index", index);
    path.addEventListener("click", () => deleteConnection(index));

    svg.appendChild(path);
  });
}

// Select node
function selectNode(nodeId) {
  selectedNode = nodeId;

  // Highlight selected node
  document.querySelectorAll(".workflow-node").forEach((el) => {
    el.style.borderWidth = "2px";
    el.classList.remove("selected");
  });
  const nodeEl = document.getElementById(nodeId);
  nodeEl.style.borderWidth = "3px";
  nodeEl.classList.add("selected");

  // Show properties
  const node = nodes.find((n) => n.id === nodeId);
  showNodeProperties(node);
}

// Show node properties
function showNodeProperties(node) {
  const propertiesContent = document.getElementById("propertiesContent");

  let html = `
        <h6>${node.subtype.replace("_", " ").toUpperCase()}</h6>
        <hr>
    `;

  if (node.type === "trigger") {
    html += `
            <div class="mb-3">
                <label class="form-label">Repository</label>
                <input type="text" class="form-control form-control-sm" 
                    id="prop-repository" 
                    value="${node.data.repository || ""}"
                    placeholder="owner/repo">
            </div>
            <div class="mb-3">
                <label class="form-label">Branch</label>
                <input type="text" class="form-control form-control-sm" 
                    id="prop-branch" 
                    value="${node.data.branch || "main"}"
                    placeholder="main">
            </div>
        `;
  } else if (node.type === "action") {
    if (node.subtype === "discord_alert") {
      html += `
                <div class="mb-3">
                    <label class="form-label">Message Template</label>
                    <textarea class="form-control form-control-sm" 
                        id="prop-message" 
                        rows="3"
                        placeholder="Custom message (optional)">${
                          node.data.message || ""
                        }</textarea>
                </div>
            `;
    } else if (node.subtype === "webhook") {
      html += `
                <div class="mb-3">
                    <label class="form-label">Webhook URL</label>
                    <input type="url" class="form-control form-control-sm" 
                        id="prop-webhookUrl" 
                        value="${node.data.webhookUrl || ""}"
                        placeholder="https://...">
                </div>
            `;
    } else if (node.subtype === "email") {
      html += `
                <div class="mb-3">
                    <label class="form-label">Email Address</label>
                    <input type="email" class="form-control form-control-sm" 
                        id="prop-email" 
                        value="${node.data.email || ""}"
                        placeholder="email@example.com">
                </div>
            `;
    }
  }

  html += `
        <button class="btn btn-sm btn-primary w-100 mt-2" onclick="updateNodeProperties('${node.id}')">
            Update Properties
        </button>
    `;

  propertiesContent.innerHTML = html;
}

// Update node properties
function updateNodeProperties(nodeId) {
  const node = nodes.find((n) => n.id === nodeId);
  if (!node) return;

  if (document.getElementById("prop-repository")) {
    node.data.repository = document.getElementById("prop-repository").value;
  }
  if (document.getElementById("prop-branch")) {
    node.data.branch = document.getElementById("prop-branch").value;
  }
  if (document.getElementById("prop-message")) {
    node.data.message = document.getElementById("prop-message").value;
  }
  if (document.getElementById("prop-webhookUrl")) {
    node.data.webhookUrl = document.getElementById("prop-webhookUrl").value;
  }
  if (document.getElementById("prop-email")) {
    node.data.email = document.getElementById("prop-email").value;
  }

  showToast("Properties updated", "success");
}

// Delete node
function deleteNode(nodeId) {
  // Remove node from array
  nodes = nodes.filter((n) => n.id !== nodeId);

  // Remove connections
  connections = connections.filter(
    (c) => c.source !== nodeId && c.target !== nodeId
  );

  // Remove from DOM
  const nodeEl = document.getElementById(nodeId);
  if (nodeEl) nodeEl.remove();

  // Redraw connections
  drawConnections();

  // Clear properties
  document.getElementById("propertiesContent").innerHTML =
    '<p class="text-muted text-center">Select a node to edit properties</p>';

  // Show empty message if no nodes
  if (nodes.length === 0) {
    const emptyCanvas = document.querySelector(".empty-canvas");
    if (emptyCanvas) emptyCanvas.style.display = "block";
  }
}

// Delete connection
function deleteConnection(index) {
  if (confirm("Delete this connection?")) {
    connections.splice(index, 1);
    drawConnections();
  }
}

// Create new workflow
function createNewWorkflow() {
  if (nodes.length > 0) {
    if (!confirm("Clear current workflow and start new?")) return;
  }
  clearCanvas();
  currentWorkflow = null;
  document.getElementById("workflowTitle").textContent = "New Workflow";
}

// Clear canvas
function clearCanvas() {
  if (nodes.length > 0) {
    if (!confirm("Clear all nodes and connections?")) return;
  }

  nodes = [];
  connections = [];
  document.getElementById("canvasContent").innerHTML = `
        <div class="empty-canvas">
            <i class="fas fa-project-diagram"></i>
            <p>Drag and drop components to build your automation workflow</p>
        </div>
    `;

  const svg = document.getElementById("connectionsCanvas");
  svg.innerHTML = "";

  document.getElementById("propertiesContent").innerHTML =
    '<p class="text-muted text-center">Select a node to edit properties</p>';
}

// Show save modal
function showSaveModal() {
  if (nodes.length === 0) {
    showToast("Add some nodes before saving", "error");
    return;
  }

  // Validate workflow
  const triggerNodes = nodes.filter((n) => n.type === "trigger");
  const actionNodes = nodes.filter((n) => n.type === "action");

  if (triggerNodes.length === 0) {
    showToast("Add at least one trigger node", "error");
    return;
  }

  if (actionNodes.length === 0) {
    showToast("Add at least one action node", "error");
    return;
  }

  if (currentWorkflow) {
    document.getElementById("workflowNameInput").value = currentWorkflow.name;
    document.getElementById("workflowDescInput").value =
      currentWorkflow.description || "";
    document.getElementById("workflowEnabledInput").checked =
      currentWorkflow.enabled;
  } else {
    document.getElementById("workflowNameInput").value = "";
    document.getElementById("workflowDescInput").value = "";
    document.getElementById("workflowEnabledInput").checked = true;
  }

  const modal = new bootstrap.Modal(
    document.getElementById("saveWorkflowModal")
  );
  modal.show();
}

// Save workflow
async function saveWorkflow() {
  const name = document.getElementById("workflowNameInput").value.trim();
  const description = document.getElementById("workflowDescInput").value.trim();
  const enabled = document.getElementById("workflowEnabledInput").checked;

  if (!name) {
    showToast("Please enter a workflow name", "error");
    return;
  }

  // Get trigger and action from nodes
  const triggerNode = nodes.find((n) => n.type === "trigger");
  const actionNode = nodes.find((n) => n.type === "action");

  if (!triggerNode || !actionNode) {
    showToast(
      "Workflow must have at least one trigger and one action",
      "error"
    );
    return;
  }

  const workflowData = {
    name,
    description,
    trigger: {
      type: triggerNode.subtype,
      repository: triggerNode.data.repository || "",
      branch: triggerNode.data.branch || "main",
    },
    action: {
      type: actionNode.subtype,
      config: actionNode.data,
    },
    nodes: nodes.map((n) => ({
      id: n.id,
      type: n.type,
      subtype: n.subtype,
      position: n.position,
      data: n.data,
    })),
    connections,
    enabled,
  };

  try {
    const url = currentWorkflow
      ? `/api/workflows/${currentWorkflow.id}`
      : "/api/workflows";
    const method = currentWorkflow ? "PUT" : "POST";

    const response = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(workflowData),
    });

    const data = await response.json();

    if (response.ok) {
      showToast(
        `Workflow ${currentWorkflow ? "updated" : "created"} successfully!`,
        "success"
      );
      currentWorkflow = data.workflow;
      document.getElementById("workflowTitle").textContent = name;

      // Close modal
      const modal = bootstrap.Modal.getInstance(
        document.getElementById("saveWorkflowModal")
      );
      modal.hide();

      // Reload workflows list
      await loadWorkflows();
    } else {
      throw new Error(data.error || "Failed to save workflow");
    }
  } catch (error) {
    console.error("Error saving workflow:", error);
    showToast("Failed to save workflow: " + error.message, "error");
  }
}

// Load workflows
async function loadWorkflows() {
  try {
    const response = await fetch("/api/workflows");
    const data = await response.json();

    if (response.ok) {
      workflows = data.workflows;
      displayWorkflowsList();
    }
  } catch (error) {
    console.error("Error loading workflows:", error);
  }
}

// Display workflows list
function displayWorkflowsList() {
  const container = document.getElementById("workflowsList");

  if (workflows.length === 0) {
    container.innerHTML = '<p class="text-muted small">No workflows yet</p>';
    return;
  }

  container.innerHTML = workflows
    .map(
      (w) => `
        <div class="workflow-list-item ${
          currentWorkflow && currentWorkflow.id === w.id ? "active" : ""
        }" 
            onclick="loadWorkflowToCanvas('${w.id}')">
            <strong>${w.name}</strong>
            <div class="workflow-meta">
                <span class="workflow-status ${
                  w.enabled ? "enabled" : "disabled"
                }">
                    ${w.enabled ? "Enabled" : "Disabled"}
                </span>
                <small>${w.executionCount || 0} runs</small>
            </div>
        </div>
    `
    )
    .join("");
}

// Load workflow to canvas
async function loadWorkflowToCanvas(workflowId) {
  try {
    const response = await fetch(`/api/workflows/${workflowId}`);
    const data = await response.json();

    if (response.ok) {
      const workflow = data.workflow;
      currentWorkflow = workflow;

      // Clear canvas
      nodes = [];
      connections = [];
      document.getElementById("canvasContent").innerHTML = "";

      // Load nodes
      nodeCounter = 0;
      workflow.nodes.forEach((nodeData) => {
        const node = {
          id: nodeData.id,
          type: nodeData.type,
          subtype: nodeData.subtype,
          position: nodeData.position,
          data: nodeData.data,
        };
        nodes.push(node);
        renderNode(node);

        // Update counter
        const num = parseInt(node.id.split("-")[1]);
        if (num > nodeCounter) nodeCounter = num;
      });

      // Load connections
      connections = workflow.connections || [];
      drawConnections();

      // Update title
      document.getElementById("workflowTitle").textContent = workflow.name;

      // Hide empty message
      const emptyCanvas = document.querySelector(".empty-canvas");
      if (emptyCanvas) emptyCanvas.style.display = "none";

      showToast("Workflow loaded", "success");
    }
  } catch (error) {
    console.error("Error loading workflow:", error);
    showToast("Failed to load workflow", "error");
  }
}

// Test workflow
async function testWorkflow() {
  if (!currentWorkflow) {
    showToast("Please save the workflow first", "error");
    return;
  }

  if (!currentWorkflow.enabled) {
    showToast("Workflow is disabled", "error");
    return;
  }

  try {
    const response = await fetch(`/api/execute/${currentWorkflow.id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        eventData: {
          message: "Test execution",
          author: currentUser.username,
        },
      }),
    });

    const data = await response.json();

    if (response.ok) {
      showToast(`Workflow executed! Status: ${data.status}`, "success");
    } else {
      throw new Error(data.error || "Failed to execute workflow");
    }
  } catch (error) {
    console.error("Error testing workflow:", error);
    showToast("Failed to test workflow: " + error.message, "error");
  }
}

// Show toast notification
function showToast(message, type = "success") {
  const toast = document.getElementById("notificationToast");
  const toastBody = toast.querySelector(".toast-body");

  toastBody.textContent = message;

  if (type === "error") {
    toast.classList.add("error");
  } else {
    toast.classList.remove("error");
  }

  const bsToast = new bootstrap.Toast(toast);
  bsToast.show();
}

// Resize connections on window resize
window.addEventListener("resize", () => {
  if (connections.length > 0) {
    drawConnections();
  }
});

// ============================================
// NEW FEATURES
// ============================================

// Show Node Context Menu
function showNodeContextMenu(e, nodeId) {
  // Remove existing menu
  const existing = document.getElementById("nodeContextMenu");
  if (existing) existing.remove();

  const menu = document.createElement("div");
  menu.id = "nodeContextMenu";
  menu.style.cssText = `
    position: fixed;
    left: ${e.clientX}px;
    top: ${e.clientY}px;
    background: white;
    border: 1px solid #dee2e6;
    border-radius: 8px;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
    padding: 8px 0;
    z-index: 10000;
    min-width: 150px;
  `;

  menu.innerHTML = `
    <div class="context-menu-item" onclick="duplicateNode(); document.getElementById('nodeContextMenu').remove();">
      <i class="fas fa-copy"></i> Duplicate
    </div>
    <div class="context-menu-item" onclick="copyNode(); document.getElementById('nodeContextMenu').remove();">
      <i class="fas fa-clipboard"></i> Copy
    </div>
    <div class="context-menu-item text-danger" onclick="deleteNode('${nodeId}'); document.getElementById('nodeContextMenu').remove();">
      <i class="fas fa-trash"></i> Delete
    </div>
  `;

  // Add menu item styles
  const style = document.createElement("style");
  style.textContent = `
    .context-menu-item {
      padding: 10px 16px;
      cursor: pointer;
      transition: background 0.2s;
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .context-menu-item:hover {
      background: #f8f9fa;
    }
    .context-menu-item i {
      width: 16px;
    }
  `;
  document.head.appendChild(style);

  document.body.appendChild(menu);

  // Remove menu on click outside
  setTimeout(() => {
    document.addEventListener("click", function removeMenu() {
      menu.remove();
      document.removeEventListener("click", removeMenu);
    });
  }, 10);
}

// Keyboard Shortcuts
function setupKeyboardShortcuts() {
  document.addEventListener("keydown", (e) => {
    // Delete selected node
    if (e.key === "Delete" && selectedNode) {
      deleteNode(selectedNode);
    }

    // Save workflow (Ctrl+S)
    if (e.ctrlKey && e.key === "s") {
      e.preventDefault();
      showSaveModal();
    }

    // Copy node (Ctrl+C)
    if (e.ctrlKey && e.key === "c" && selectedNode) {
      e.preventDefault();
      copyNode();
    }

    // Paste node (Ctrl+V)
    if (e.ctrlKey && e.key === "v" && copiedNode) {
      e.preventDefault();
      pasteNode();
    }

    // Duplicate node (Ctrl+D)
    if (e.ctrlKey && e.key === "d" && selectedNode) {
      e.preventDefault();
      duplicateNode();
    }

    // Zoom In (Ctrl++)
    if (e.ctrlKey && (e.key === "+" || e.key === "=")) {
      e.preventDefault();
      zoomIn();
    }

    // Zoom Out (Ctrl+-)
    if (e.ctrlKey && e.key === "-") {
      e.preventDefault();
      zoomOut();
    }

    // Reset Zoom (Ctrl+0)
    if (e.ctrlKey && e.key === "0") {
      e.preventDefault();
      resetZoom();
    }

    // Deselect (Escape)
    if (e.key === "Escape") {
      deselectNode();
    }
  });

  // Setup zoom buttons
  document.getElementById("zoomInBtn")?.addEventListener("click", zoomIn);
  document.getElementById("zoomOutBtn")?.addEventListener("click", zoomOut);
  document.getElementById("resetZoomBtn")?.addEventListener("click", resetZoom);
  document
    .getElementById("fitToScreenBtn")
    ?.addEventListener("click", fitToScreen);

  // Dark mode toggle
  document
    .getElementById("darkModeToggle")
    ?.addEventListener("click", toggleDarkMode);

  // Export workflow
  document
    .getElementById("exportWorkflowBtn")
    ?.addEventListener("click", exportWorkflow);
}

// Copy Node
function copyNode() {
  const node = nodes.find((n) => n.id === selectedNode);
  if (node) {
    copiedNode = JSON.parse(JSON.stringify(node)); // Deep copy
    showToast("Node copied! Press Ctrl+V to paste", "success");
  }
}

// Paste Node
function pasteNode() {
  if (!copiedNode) return;

  const newNode = JSON.parse(JSON.stringify(copiedNode));
  newNode.id = `node-${++nodeCounter}`;
  newNode.position = {
    x: copiedNode.position.x + 50,
    y: copiedNode.position.y + 50,
  };

  nodes.push(newNode);
  renderNode(newNode);
  showToast("Node pasted!", "success");

  // Hide empty message
  const emptyCanvas = document.querySelector(".empty-canvas");
  if (emptyCanvas) emptyCanvas.style.display = "none";
}

// Duplicate Node
function duplicateNode() {
  const node = nodes.find((n) => n.id === selectedNode);
  if (!node) return;

  const newNode = JSON.parse(JSON.stringify(node));
  newNode.id = `node-${++nodeCounter}`;
  newNode.position = {
    x: node.position.x + 50,
    y: node.position.y + 50,
  };

  nodes.push(newNode);
  renderNode(newNode);
  showToast("Node duplicated!", "success");

  // Hide empty message
  const emptyCanvas = document.querySelector(".empty-canvas");
  if (emptyCanvas) emptyCanvas.style.display = "none";
}

// Deselect Node
function deselectNode() {
  selectedNode = null;
  document.querySelectorAll(".workflow-node").forEach((el) => {
    el.style.borderWidth = "2px";
    el.classList.remove("selected");
  });
  document.getElementById("propertiesContent").innerHTML =
    '<p class="text-muted text-center">Select a node to edit properties</p>';
}

// Zoom In
function zoomIn() {
  if (zoomLevel < 2) {
    zoomLevel += 0.1;
    applyZoom();
  }
}

// Zoom Out
function zoomOut() {
  if (zoomLevel > 0.5) {
    zoomLevel -= 0.1;
    applyZoom();
  }
}

// Reset Zoom
function resetZoom() {
  zoomLevel = 1;
  panOffset = { x: 0, y: 0 };
  applyZoom();
}

// Apply Zoom
function applyZoom() {
  const canvasContent = document.getElementById("canvasContent");
  canvasContent.style.transform = `scale(${zoomLevel}) translate(${panOffset.x}px, ${panOffset.y}px)`;

  document.getElementById("zoomLevel").textContent = `${Math.round(
    zoomLevel * 100
  )}%`;

  // Redraw connections
  setTimeout(() => drawConnections(), 50);
}

// Fit to Screen
function fitToScreen() {
  if (nodes.length === 0) return;

  // Calculate bounding box of all nodes
  let minX = Infinity,
    minY = Infinity;
  let maxX = -Infinity,
    maxY = -Infinity;

  nodes.forEach((node) => {
    minX = Math.min(minX, node.position.x);
    minY = Math.min(minY, node.position.y);
    maxX = Math.max(maxX, node.position.x + 180);
    maxY = Math.max(maxY, node.position.y + 100);
  });

  const canvasRect = document
    .getElementById("canvasContent")
    .getBoundingClientRect();
  const workflowWidth = maxX - minX;
  const workflowHeight = maxY - minY;

  const scaleX = (canvasRect.width - 100) / workflowWidth;
  const scaleY = (canvasRect.height - 100) / workflowHeight;

  zoomLevel = Math.min(scaleX, scaleY, 1);
  panOffset = {
    x:
      (canvasRect.width / 2 - (minX + workflowWidth / 2) * zoomLevel) /
      zoomLevel,
    y:
      (canvasRect.height / 2 - (minY + workflowHeight / 2) * zoomLevel) /
      zoomLevel,
  };

  applyZoom();
  showToast("Fit to screen", "success");
}

// Toggle Dark Mode
function toggleDarkMode() {
  document.body.classList.toggle("dark-mode");
  const btn = document.getElementById("darkModeToggle");
  const icon = btn.querySelector("i");

  if (document.body.classList.contains("dark-mode")) {
    icon.classList.remove("fa-moon");
    icon.classList.add("fa-sun");
    btn.innerHTML = '<i class="fas fa-sun"></i> Light Mode';
    localStorage.setItem("darkMode", "enabled");
  } else {
    icon.classList.remove("fa-sun");
    icon.classList.add("fa-moon");
    btn.innerHTML = '<i class="fas fa-moon"></i> Dark Mode';
    localStorage.setItem("darkMode", "disabled");
  }
}

// Export Workflow
function exportWorkflow() {
  if (nodes.length === 0) {
    showToast("No workflow to export", "error");
    return;
  }

  const workflowData = {
    name: currentWorkflow?.name || "Untitled Workflow",
    nodes: nodes,
    connections: connections,
    version: "1.0",
    exportedAt: new Date().toISOString(),
  };

  const blob = new Blob([JSON.stringify(workflowData, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${workflowData.name.replace(/\s+/g, "_")}_${Date.now()}.json`;
  a.click();
  URL.revokeObjectURL(url);

  showToast("Workflow exported!", "success");
}

// Load dark mode preference
if (localStorage.getItem("darkMode") === "enabled") {
  document.body.classList.add("dark-mode");
  const btn = document.getElementById("darkModeToggle");
  if (btn) {
    btn.innerHTML = '<i class="fas fa-sun"></i> Light Mode';
  }
}

// Create demo workflow
function createDemoWorkflow() {
  console.log("🎨 Creating demo workflow...");

  // Hide empty canvas message
  const emptyCanvas = document.querySelector(".empty-canvas");
  if (emptyCanvas) emptyCanvas.style.display = "none";

  // Create Star trigger node
  const starNode = createNode("trigger", "star", 200, 150);

  // Create Console action node
  const consoleNode = createNode("action", "console", 500, 150);

  // Connect them
  if (starNode && consoleNode) {
    connections.push({
      id: `connection-${Date.now()}`,
      from: starNode.id,
      to: consoleNode.id,
    });
    renderConnections();
  }

  console.log("✅ Demo workflow created: Star ⭐ → Console 📝");
}
