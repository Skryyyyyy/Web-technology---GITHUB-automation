/**
 * Logs Page JavaScript
 * Handles log fetching, filtering, and real-time updates
 */

// Global variables
let currentUser = null;
let allLogs = [];
let filteredLogs = [];
let workflows = [];
let currentPage = 1;
let logsPerPage = 20;
let autoRefreshInterval = null;

// Initialize on page load
document.addEventListener("DOMContentLoaded", async () => {
  await checkAuthStatus();
  await loadWorkflows();
  await loadLogs();
  setupAutoRefresh();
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

// Load workflows for filter dropdown
async function loadWorkflows() {
  try {
    const response = await fetch("/api/workflows");
    const data = await response.json();

    if (response.ok) {
      workflows = data.workflows;
      populateWorkflowFilter();
    }
  } catch (error) {
    console.error("Error loading workflows:", error);
  }
}

// Populate workflow filter dropdown
function populateWorkflowFilter() {
  const filter = document.getElementById("workflowFilter");

  workflows.forEach((workflow) => {
    const option = document.createElement("option");
    option.value = workflow._id;
    option.textContent = workflow.name;
    filter.appendChild(option);
  });
}

// Load logs from API
async function loadLogs() {
  try {
    const response = await fetch("/api/logs");
    const data = await response.json();

    if (response.ok) {
      allLogs = data.logs;
      filteredLogs = [...allLogs];
      updateStatistics();
      applyFilters();
    } else {
      throw new Error(data.error || "Failed to load logs");
    }
  } catch (error) {
    console.error("Error loading logs:", error);
    showToast("Failed to load logs: " + error.message, "error");
  }
}

// Update statistics
function updateStatistics() {
  const total = allLogs.length;
  const successful = allLogs.filter((log) => log.status === "success").length;
  const failed = allLogs.filter((log) => log.status === "failed").length;

  // Calculate average execution time
  const executionTimes = allLogs
    .filter((log) => log.executionTime)
    .map((log) => log.executionTime);

  const avgTime =
    executionTimes.length > 0
      ? Math.round(
          executionTimes.reduce((a, b) => a + b, 0) / executionTimes.length
        )
      : 0;

  document.getElementById("totalExecutions").textContent = total;
  document.getElementById("successExecutions").textContent = successful;
  document.getElementById("failedExecutions").textContent = failed;
  document.getElementById("avgExecutionTime").textContent = avgTime + "ms";
}

// Apply filters
function applyFilters() {
  const workflowFilter = document.getElementById("workflowFilter").value;
  const statusFilter = document.getElementById("statusFilter").value;
  const eventTypeFilter = document.getElementById("eventTypeFilter").value;
  const searchFilter = document
    .getElementById("searchFilter")
    .value.toLowerCase();

  filteredLogs = allLogs.filter((log) => {
    // Workflow filter
    if (workflowFilter && log.workflowId !== workflowFilter) {
      return false;
    }

    // Status filter
    if (statusFilter && log.status !== statusFilter) {
      return false;
    }

    // Event type filter
    if (eventTypeFilter && log.eventType !== eventTypeFilter) {
      return false;
    }

    // Search filter (repository name)
    if (searchFilter) {
      const repo = log.eventData?.repository || "";
      if (!repo.toLowerCase().includes(searchFilter)) {
        return false;
      }
    }

    return true;
  });

  currentPage = 1;
  displayLogs();
}

// Display logs
function displayLogs() {
  const container = document.getElementById("logsContainer");

  if (filteredLogs.length === 0) {
    container.innerHTML = `
            <div class="no-logs">
                <i class="fas fa-inbox"></i>
                <p>No logs found</p>
                <small class="text-muted">Try adjusting your filters</small>
            </div>
        `;
    updatePagination();
    return;
  }

  // Pagination
  const startIndex = (currentPage - 1) * logsPerPage;
  const endIndex = startIndex + logsPerPage;
  const paginatedLogs = filteredLogs.slice(startIndex, endIndex);

  container.innerHTML = paginatedLogs
    .map((log) => {
      const workflow = workflows.find((w) => w._id === log.workflowId);
      const workflowName = workflow ? workflow.name : "Unknown Workflow";

      const timestamp = new Date(log.timestamp).toLocaleString();
      const repository = log.eventData?.repository || "N/A";
      const author = log.eventData?.author || "Unknown";
      const message = log.eventData?.message || "";

      let statusClass = "success";
      let statusIcon = "fa-check-circle";

      if (log.status === "failed") {
        statusClass = "failed";
        statusIcon = "fa-times-circle";
      } else if (log.status === "pending") {
        statusClass = "pending";
        statusIcon = "fa-clock";
      }

      return `
            <div class="log-row">
                <div class="d-flex justify-content-between align-items-start">
                    <div class="flex-grow-1">
                        <div class="log-workflow">
                            <i class="fas fa-project-diagram"></i> ${workflowName}
                        </div>
                        <div class="log-details">
                            <span class="log-repo">
                                <i class="fab fa-github"></i> ${repository}
                            </span>
                            <span class="mx-2">•</span>
                            <span><i class="fas ${getEventIcon(
                              log.eventType
                            )}"></i> ${formatEventType(log.eventType)}</span>
                            <span class="mx-2">•</span>
                            <span><i class="fas fa-user"></i> ${author}</span>
                        </div>
                        ${
                          message
                            ? `<div class="log-details mt-1"><i class="fas fa-comment"></i> ${truncateText(
                                message,
                                100
                              )}</div>`
                            : ""
                        }
                        ${
                          log.actionType
                            ? `<div class="log-details mt-1"><i class="fas fa-bolt"></i> Action: ${formatActionType(
                                log.actionType
                              )}</div>`
                            : ""
                        }
                        ${
                          log.error
                            ? `<div class="log-error"><i class="fas fa-exclamation-triangle"></i> ${log.error}</div>`
                            : ""
                        }
                        ${
                          log.result
                            ? `
                            <div class="log-expand" onclick="toggleLogData('${
                              log._id
                            }')">
                                <i class="fas fa-chevron-down" id="expand-icon-${
                                  log._id
                                }"></i> Show execution data
                            </div>
                            <div class="log-expanded-data" id="log-data-${
                              log._id
                            }" style="display: none;">
                                ${JSON.stringify(log.result, null, 2)}
                            </div>
                        `
                            : ""
                        }
                    </div>
                    <div class="text-end">
                        <div class="log-status ${statusClass}">
                            <i class="fas ${statusIcon}"></i> ${log.status}
                        </div>
                        <div class="log-timestamp mt-2">
                            <i class="far fa-clock"></i> ${timestamp}
                        </div>
                        ${
                          log.executionTime
                            ? `
                            <div class="execution-time mt-1">
                                <i class="fas fa-stopwatch"></i> ${log.executionTime}ms
                            </div>
                        `
                            : ""
                        }
                    </div>
                </div>
            </div>
        `;
    })
    .join("");

  updatePagination();
}

// Toggle log data expansion
function toggleLogData(logId) {
  const dataDiv = document.getElementById(`log-data-${logId}`);
  const icon = document.getElementById(`expand-icon-${logId}`);

  if (dataDiv.style.display === "none") {
    dataDiv.style.display = "block";
    icon.classList.remove("fa-chevron-down");
    icon.classList.add("fa-chevron-up");
  } else {
    dataDiv.style.display = "none";
    icon.classList.remove("fa-chevron-up");
    icon.classList.add("fa-chevron-down");
  }
}

// Update pagination controls
function updatePagination() {
  const totalPages = Math.ceil(filteredLogs.length / logsPerPage);

  document.getElementById("pageInfo").textContent = `Page ${currentPage} of ${
    totalPages || 1
  }`;
  document.getElementById("prevBtn").disabled = currentPage === 1;
  document.getElementById("nextBtn").disabled =
    currentPage >= totalPages || totalPages === 0;
}

// Previous page
function previousPage() {
  if (currentPage > 1) {
    currentPage--;
    displayLogs();
    window.scrollTo(0, 0);
  }
}

// Next page
function nextPage() {
  const totalPages = Math.ceil(filteredLogs.length / logsPerPage);
  if (currentPage < totalPages) {
    currentPage++;
    displayLogs();
    window.scrollTo(0, 0);
  }
}

// Refresh logs
async function refreshLogs() {
  const icon = document.getElementById("refreshIcon");
  icon.classList.add("refresh-indicator");

  await loadLogs();

  setTimeout(() => {
    icon.classList.remove("refresh-indicator");
  }, 500);
}

// Setup auto-refresh
function setupAutoRefresh() {
  const checkbox = document.getElementById("autoRefreshCheck");

  checkbox.addEventListener("change", (e) => {
    if (e.target.checked) {
      startAutoRefresh();
    } else {
      stopAutoRefresh();
    }
  });

  // Start by default
  if (checkbox.checked) {
    startAutoRefresh();
  }
}

// Start auto-refresh
function startAutoRefresh() {
  if (autoRefreshInterval) return;

  autoRefreshInterval = setInterval(async () => {
    await loadLogs();
  }, 30000); // 30 seconds
}

// Stop auto-refresh
function stopAutoRefresh() {
  if (autoRefreshInterval) {
    clearInterval(autoRefreshInterval);
    autoRefreshInterval = null;
  }
}

// Clear all logs
async function clearAllLogs() {
  if (
    !confirm(
      "Are you sure you want to delete all logs? This action cannot be undone."
    )
  ) {
    return;
  }

  try {
    const response = await fetch("/api/logs", {
      method: "DELETE",
    });

    const data = await response.json();

    if (response.ok) {
      showToast(`Deleted ${data.deletedCount} logs`, "success");
      await loadLogs();
    } else {
      throw new Error(data.error || "Failed to delete logs");
    }
  } catch (error) {
    console.error("Error deleting logs:", error);
    showToast("Failed to delete logs: " + error.message, "error");
  }
}

// Helper: Get event icon
function getEventIcon(eventType) {
  const icons = {
    commit: "fa-code-commit",
    push: "fa-upload",
    pull_request: "fa-code-branch",
    issue: "fa-exclamation-circle",
    release: "fa-tag",
    star: "fa-star",
    fork: "fa-code-fork",
  };
  return icons[eventType] || "fa-circle";
}

// Helper: Format event type
function formatEventType(eventType) {
  return eventType.replace("_", " ").replace(/\b\w/g, (l) => l.toUpperCase());
}

// Helper: Format action type
function formatActionType(actionType) {
  return actionType.replace("_", " ").replace(/\b\w/g, (l) => l.toUpperCase());
}

// Helper: Truncate text
function truncateText(text, maxLength) {
  if (text.length <= maxLength) return text;
  return text.substring(0, maxLength) + "...";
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

// Clean up on page unload
window.addEventListener("beforeunload", () => {
  stopAutoRefresh();
});
