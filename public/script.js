// Global variables
let currentUser = null;
let currentRepos = [];
let selectedRepo = null;
let currentCommits = [];
let repoChart = null;
let timeChart = null;

// Check authentication on page load
document.addEventListener("DOMContentLoaded", async () => {
  await checkAuthStatus();
  loadDashboardData();
  setupEventListeners();
});

// Check if user is authenticated
async function checkAuthStatus() {
  try {
    const response = await fetch("/auth/status");
    const data = await response.json();

    if (!data.authenticated) {
      window.location.href = "/";
      return;
    }

    currentUser = data.user;
    displayUserInfo();
  } catch (error) {
    console.error("Error checking auth status:", error);
    window.location.href = "/";
  }
}

// Display user information
function displayUserInfo() {
  if (currentUser) {
    document.getElementById("userName").textContent = currentUser.username;
    document.getElementById("userAvatar").src =
      currentUser.avatarUrl || "https://via.placeholder.com/30";
  }
}

// Load all dashboard data
async function loadDashboardData() {
  await loadRepositories();
  await loadStatistics();
  await loadAlertLogs();
}

// Load repositories
async function loadRepositories() {
  const container = document.getElementById("reposContainer");
  const loading = document.getElementById("reposLoading");
  const error = document.getElementById("reposError");

  loading.classList.remove("d-none");
  container.classList.add("d-none");
  error.classList.add("d-none");

  try {
    const response = await fetch("/api/repos");
    const data = await response.json();

    if (response.ok) {
      currentRepos = data.repos;
      displayRepositories(data.repos);
      document.getElementById("totalRepos").textContent = data.repos.length;
    } else {
      throw new Error(data.error || "Failed to load repositories");
    }
  } catch (err) {
    console.error("Error loading repositories:", err);
    error.textContent = err.message;
    error.classList.remove("d-none");
  } finally {
    loading.classList.add("d-none");
  }
}

// Display repositories
function displayRepositories(repos) {
  const container = document.getElementById("reposContainer");
  container.innerHTML = "";

  if (repos.length === 0) {
    container.innerHTML =
      '<div class="col-12 text-center text-muted">No repositories found</div>';
  } else {
    repos.forEach((repo) => {
      const repoCard = createRepoCard(repo);
      container.appendChild(repoCard);
    });
  }

  container.classList.remove("d-none");
}

// Create repository card
function createRepoCard(repo) {
  const col = document.createElement("div");
  col.className = "col-md-6 col-lg-4";

  col.innerHTML = `
        <div class="repo-card" data-repo-full-name="${repo.fullName}">
            <div class="d-flex justify-content-between align-items-start mb-2">
                <div class="repo-name">
                    <i class="fas fa-folder me-1"></i>
                    ${repo.name}
                    ${
                      repo.private
                        ? '<span class="private-badge">Private</span>'
                        : ""
                    }
                </div>
            </div>
            <div class="repo-description">
                ${repo.description || "No description available"}
            </div>
            <div class="repo-meta">
                ${
                  repo.language
                    ? `<span><span class="language-badge">${repo.language}</span></span>`
                    : ""
                }
                <span><i class="fas fa-star"></i> ${repo.stars}</span>
                <span><i class="fas fa-code-branch"></i> ${repo.forks}</span>
            </div>
        </div>
    `;

  // Add click event to load commits
  col.querySelector(".repo-card").addEventListener("click", () => {
    selectRepository(repo);
  });

  return col;
}

// Select repository and load commits
async function selectRepository(repo) {
  // Remove previous selection
  document.querySelectorAll(".repo-card").forEach((card) => {
    card.classList.remove("selected");
  });

  // Add selection to clicked repo
  const repoCard = document.querySelector(
    `[data-repo-full-name="${repo.fullName}"]`
  );
  if (repoCard) {
    repoCard.classList.add("selected");
  }

  selectedRepo = repo;
  const [owner, repoName] = repo.fullName.split("/");

  await loadCommits(owner, repoName);
}

// Load commits for a repository
async function loadCommits(owner, repo) {
  const placeholder = document.getElementById("commitsPlaceholder");
  const loading = document.getElementById("commitsLoading");
  const container = document.getElementById("commitsContainer");

  placeholder.classList.add("d-none");
  loading.classList.remove("d-none");
  container.classList.add("d-none");

  try {
    const response = await fetch(`/api/commits/${owner}/${repo}`);
    const data = await response.json();

    if (response.ok) {
      currentCommits = data.commits;
      displayCommits(data.commits, `${owner}/${repo}`);
    } else {
      throw new Error(data.error || "Failed to load commits");
    }
  } catch (err) {
    console.error("Error loading commits:", err);
    showToast("Failed to load commits: " + err.message, "error");
    placeholder.classList.remove("d-none");
  } finally {
    loading.classList.add("d-none");
  }
}

// Display commits
function displayCommits(commits, repoFullName) {
  const container = document.getElementById("commitsContainer");
  const tableBody = document.getElementById("commitsTableBody");
  const repoNameEl = document.getElementById("selectedRepoName");

  repoNameEl.textContent = repoFullName;
  tableBody.innerHTML = "";

  if (commits.length === 0) {
    tableBody.innerHTML =
      '<tr><td colspan="5" class="text-center text-muted">No commits found</td></tr>';
  } else {
    commits.forEach((commit) => {
      const row = document.createElement("tr");
      row.innerHTML = `
                <td>
                    <div class="author-info">
                        ${
                          commit.avatarUrl
                            ? `<img src="${commit.avatarUrl}" alt="${commit.author}" class="author-avatar">`
                            : '<i class="fas fa-user-circle fa-2x"></i>'
                        }
                        <span>${commit.author}</span>
                    </div>
                </td>
                <td class="commit-message">${escapeHtml(
                  commit.message.split("\n")[0]
                )}</td>
                <td>${new Date(commit.date).toLocaleString()}</td>
                <td><code class="commit-id">${commit.commitId.substring(
                  0,
                  7
                )}</code></td>
                <td>
                    <button class="btn btn-sm btn-outline-primary me-1" onclick="window.open('${
                      commit.url
                    }', '_blank')">
                        <i class="fas fa-external-link-alt"></i>
                    </button>
                    <button class="btn btn-sm btn-outline-success" onclick="sendDiscordAlert('${repoFullName}', '${escapeHtml(
        commit.message
      )}', '${commit.author}', '${commit.commitId}', '${commit.url}', '${
        commit.date
      }')">
                        <i class="fab fa-discord"></i>
                    </button>
                </td>
            `;
      tableBody.appendChild(row);
    });
  }

  container.classList.remove("d-none");
}

// Sync commits
async function syncCommits() {
  if (!selectedRepo) {
    showToast("Please select a repository first", "error");
    return;
  }

  const [owner, repo] = selectedRepo.fullName.split("/");
  const btn = document.getElementById("syncCommitsBtn");
  const originalText = btn.innerHTML;

  btn.disabled = true;
  btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Syncing...';

  try {
    const response = await fetch(`/api/sync/${owner}/${repo}`, {
      method: "POST",
    });
    const data = await response.json();

    if (response.ok) {
      currentCommits = data.commits;
      displayCommits(data.commits, selectedRepo.fullName);
      showToast("Commits synced successfully!", "success");
      await loadStatistics(); // Update stats
    } else {
      throw new Error(data.error || "Failed to sync commits");
    }
  } catch (err) {
    console.error("Error syncing commits:", err);
    showToast("Failed to sync commits: " + err.message, "error");
  } finally {
    btn.disabled = false;
    btn.innerHTML = originalText;
  }
}

// Send Discord alert
async function sendDiscordAlert(
  repoName,
  message,
  author,
  commitId,
  url,
  timestamp
) {
  try {
    const response = await fetch("/api/discord", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        repoName,
        commitMessage: message,
        commitAuthor: author,
        commitId,
        commitUrl: url,
        timestamp,
      }),
    });

    const data = await response.json();

    if (response.ok) {
      showToast("Discord alert sent successfully!", "success");
      await loadAlertLogs(); // Refresh alert logs
    } else {
      throw new Error(data.error || "Failed to send Discord alert");
    }
  } catch (err) {
    console.error("Error sending Discord alert:", err);
    showToast("Failed to send Discord alert: " + err.message, "error");
  }
}

// Load statistics
async function loadStatistics() {
  try {
    const response = await fetch("/api/stats");
    const data = await response.json();

    if (response.ok) {
      document.getElementById("totalRepos").textContent = data.totalRepos;
      document.getElementById("totalCommits").textContent = data.totalCommits;

      // Create charts
      createRepoChart(data.repoStats);
      createTimeChart(data.commitsByDate);
    }
  } catch (err) {
    console.error("Error loading statistics:", err);
  }
}

// Create repository chart
function createRepoChart(repoStats) {
  const ctx = document.getElementById("repoChart");

  if (repoChart) {
    repoChart.destroy();
  }

  const sortedStats = repoStats
    .sort((a, b) => b.commitCount - a.commitCount)
    .slice(0, 10);

  repoChart = new Chart(ctx, {
    type: "bar",
    data: {
      labels: sortedStats.map((r) => r.repoName),
      datasets: [
        {
          label: "Number of Commits",
          data: sortedStats.map((r) => r.commitCount),
          backgroundColor: "rgba(3, 102, 214, 0.6)",
          borderColor: "rgba(3, 102, 214, 1)",
          borderWidth: 1,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      scales: {
        y: {
          beginAtZero: true,
          ticks: {
            stepSize: 1,
          },
        },
      },
      plugins: {
        legend: {
          display: false,
        },
      },
    },
  });
}

// Create time chart
function createTimeChart(commitsByDate) {
  const ctx = document.getElementById("timeChart");

  if (timeChart) {
    timeChart.destroy();
  }

  const sortedDates = Object.keys(commitsByDate).sort(
    (a, b) => new Date(a) - new Date(b)
  );

  timeChart = new Chart(ctx, {
    type: "line",
    data: {
      labels: sortedDates,
      datasets: [
        {
          label: "Commits",
          data: sortedDates.map((date) => commitsByDate[date]),
          backgroundColor: "rgba(40, 167, 69, 0.2)",
          borderColor: "rgba(40, 167, 69, 1)",
          borderWidth: 2,
          fill: true,
          tension: 0.4,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      scales: {
        y: {
          beginAtZero: true,
          ticks: {
            stepSize: 1,
          },
        },
      },
      plugins: {
        legend: {
          display: false,
        },
      },
    },
  });
}

// Load alert logs
async function loadAlertLogs() {
  const loading = document.getElementById("alertsLoading");
  const container = document.getElementById("alertsContainer");
  const tableBody = document.getElementById("alertsTableBody");

  loading.classList.remove("d-none");
  container.classList.add("d-none");

  try {
    const response = await fetch("/api/alerts");
    const data = await response.json();

    if (response.ok) {
      document.getElementById("totalAlerts").textContent = data.alerts.length;

      tableBody.innerHTML = "";

      if (data.alerts.length === 0) {
        tableBody.innerHTML =
          '<tr><td colspan="5" class="text-center text-muted">No alerts sent yet</td></tr>';
      } else {
        data.alerts.forEach((alert) => {
          const row = document.createElement("tr");
          row.innerHTML = `
                        <td>${alert.repoName}</td>
                        <td>${escapeHtml(
                          alert.commitMessage.substring(0, 50)
                        )}...</td>
                        <td>${alert.commitAuthor}</td>
                        <td>${new Date(alert.sentAt).toLocaleString()}</td>
                        <td class="alert-status-${alert.status}">
                            ${
                              alert.status === "success"
                                ? '<i class="fas fa-check-circle"></i>'
                                : '<i class="fas fa-times-circle"></i>'
                            }
                            ${alert.status}
                        </td>
                    `;
          tableBody.appendChild(row);
        });
      }

      container.classList.remove("d-none");
    }
  } catch (err) {
    console.error("Error loading alert logs:", err);
  } finally {
    loading.classList.add("d-none");
  }
}

// Test Discord webhook
async function testDiscordWebhook() {
  const btn = document.getElementById("testDiscordBtn");
  const originalText = btn.innerHTML;

  btn.disabled = true;
  btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Sending...';

  try {
    const response = await fetch("/api/discord/test");
    const data = await response.json();

    if (response.ok) {
      showToast(
        "Test alert sent successfully! Check your Discord channel.",
        "success"
      );
    } else {
      throw new Error(data.error || "Failed to send test alert");
    }
  } catch (err) {
    console.error("Error testing Discord webhook:", err);
    showToast("Failed to send test alert: " + err.message, "error");
  } finally {
    btn.disabled = false;
    btn.innerHTML = originalText;
  }
}

// Setup event listeners
function setupEventListeners() {
  document
    .getElementById("refreshReposBtn")
    .addEventListener("click", loadRepositories);
  document
    .getElementById("syncCommitsBtn")
    .addEventListener("click", syncCommits);
  document
    .getElementById("testDiscordBtn")
    .addEventListener("click", testDiscordWebhook);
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

// Escape HTML to prevent XSS
function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}
