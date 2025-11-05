const axios = require("axios");

const GITHUB_CONFIG = {
  clientId: process.env.GITHUB_CLIENT_ID,
  clientSecret: process.env.GITHUB_CLIENT_SECRET,
  authorizationURL: "https://github.com/login/oauth/authorize",
  tokenURL: "https://github.com/login/oauth/access_token",
  userAPI: "https://api.github.com/user",
  reposAPI: "https://api.github.com/user/repos",
  scope: "read:user user:email repo",
};

// Exchange code for access token
async function getAccessToken(code) {
  try {
    const response = await axios.post(
      GITHUB_CONFIG.tokenURL,
      {
        client_id: GITHUB_CONFIG.clientId,
        client_secret: GITHUB_CONFIG.clientSecret,
        code: code,
      },
      {
        headers: {
          Accept: "application/json",
        },
      }
    );
    return response.data.access_token;
  } catch (error) {
    console.error(
      "Error getting access token:",
      error.response?.data || error.message
    );
    throw error;
  }
}

// Get user profile
async function getUserProfile(accessToken) {
  try {
    const response = await axios.get(GITHUB_CONFIG.userAPI, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
    });
    return response.data;
  } catch (error) {
    console.error(
      "Error getting user profile:",
      error.response?.data || error.message
    );
    throw error;
  }
}

// Get user repositories
async function getUserRepos(accessToken) {
  try {
    const response = await axios.get(GITHUB_CONFIG.reposAPI, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
      params: {
        per_page: 100,
        sort: "updated",
      },
    });
    return response.data;
  } catch (error) {
    console.error(
      "Error getting repositories:",
      error.response?.data || error.message
    );
    throw error;
  }
}

// Get commits for a repository
async function getRepoCommits(accessToken, owner, repo) {
  try {
    const response = await axios.get(
      `https://api.github.com/repos/${owner}/${repo}/commits`,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: "application/json",
        },
        params: {
          per_page: 50,
        },
      }
    );
    return response.data;
  } catch (error) {
    console.error(
      "Error getting commits:",
      error.response?.data || error.message
    );
    throw error;
  }
}

module.exports = {
  GITHUB_CONFIG,
  getAccessToken,
  getUserProfile,
  getUserRepos,
  getRepoCommits,
};
