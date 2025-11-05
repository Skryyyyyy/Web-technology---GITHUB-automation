const express = require("express");
const router = express.Router();
const User = require("../models/User");
const RepoLog = require("../models/RepoLog");
const { getUserRepos, getRepoCommits } = require("../config/github");

// Middleware to check authentication
const isAuthenticated = (req, res, next) => {
  if (req.session.userId && req.session.accessToken) {
    next();
  } else {
    res.status(401).json({ error: "Unauthorized" });
  }
};

// Get user repositories
router.get("/repos", isAuthenticated, async (req, res) => {
  try {
    const accessToken = req.session.accessToken;
    const repos = await getUserRepos(accessToken);

    // Format repository data
    const formattedRepos = repos.map((repo) => ({
      id: repo.id,
      name: repo.name,
      fullName: repo.full_name,
      description: repo.description,
      url: repo.html_url,
      private: repo.private,
      language: repo.language,
      stars: repo.stargazers_count,
      forks: repo.forks_count,
      updatedAt: repo.updated_at,
      createdAt: repo.created_at,
    }));

    res.json({ repos: formattedRepos });
  } catch (error) {
    console.error("Error fetching repos:", error);
    res.status(500).json({ error: "Failed to fetch repositories" });
  }
});

// Get commits for a specific repository
router.get("/commits/:owner/:repo", isAuthenticated, async (req, res) => {
  try {
    const { owner, repo } = req.params;
    const accessToken = req.session.accessToken;

    const commits = await getRepoCommits(accessToken, owner, repo);

    // Format commit data
    const formattedCommits = commits.map((commit) => ({
      commitId: commit.sha,
      message: commit.commit.message,
      author: commit.commit.author.name,
      authorEmail: commit.commit.author.email,
      date: commit.commit.author.date,
      url: commit.html_url,
      avatarUrl: commit.author?.avatar_url || null,
    }));

    // Save to database
    const userId = req.session.userId;
    const repoFullName = `${owner}/${repo}`;

    let repoLog = await RepoLog.findOne({ userId, repoFullName });

    if (repoLog) {
      repoLog.commits = formattedCommits;
      repoLog.lastSynced = new Date();
      await repoLog.save();
    } else {
      repoLog = new RepoLog({
        userId,
        repoName: repo,
        repoFullName,
        commits: formattedCommits,
      });
      await repoLog.save();
    }

    res.json({ commits: formattedCommits });
  } catch (error) {
    console.error("Error fetching commits:", error);
    res.status(500).json({ error: "Failed to fetch commits" });
  }
});

// Get commit statistics for dashboard charts
router.get("/stats", isAuthenticated, async (req, res) => {
  try {
    const userId = req.session.userId;
    const repoLogs = await RepoLog.find({ userId });

    // Aggregate commit data by repository
    const stats = repoLogs.map((log) => ({
      repoName: log.repoName,
      commitCount: log.commits.length,
      lastSynced: log.lastSynced,
    }));

    // Aggregate commits by date
    const commitsByDate = {};
    repoLogs.forEach((log) => {
      log.commits.forEach((commit) => {
        const date = new Date(commit.date).toLocaleDateString();
        if (!commitsByDate[date]) {
          commitsByDate[date] = 0;
        }
        commitsByDate[date]++;
      });
    });

    res.json({
      repoStats: stats,
      commitsByDate,
      totalRepos: repoLogs.length,
      totalCommits: repoLogs.reduce((sum, log) => sum + log.commits.length, 0),
    });
  } catch (error) {
    console.error("Error fetching stats:", error);
    res.status(500).json({ error: "Failed to fetch statistics" });
  }
});

// Sync commits manually
router.post("/sync/:owner/:repo", isAuthenticated, async (req, res) => {
  try {
    const { owner, repo } = req.params;
    const accessToken = req.session.accessToken;

    const commits = await getRepoCommits(accessToken, owner, repo);

    const formattedCommits = commits.map((commit) => ({
      commitId: commit.sha,
      message: commit.commit.message,
      author: commit.commit.author.name,
      authorEmail: commit.commit.author.email,
      date: commit.commit.author.date,
      url: commit.html_url,
    }));

    const userId = req.session.userId;
    const repoFullName = `${owner}/${repo}`;

    let repoLog = await RepoLog.findOne({ userId, repoFullName });

    if (repoLog) {
      repoLog.commits = formattedCommits;
      repoLog.lastSynced = new Date();
      await repoLog.save();
    } else {
      repoLog = new RepoLog({
        userId,
        repoName: repo,
        repoFullName,
        commits: formattedCommits,
      });
      await repoLog.save();
    }

    res.json({
      success: true,
      message: "Commits synced successfully",
      commits: formattedCommits,
    });
  } catch (error) {
    console.error("Error syncing commits:", error);
    res.status(500).json({ error: "Failed to sync commits" });
  }
});

module.exports = router;
