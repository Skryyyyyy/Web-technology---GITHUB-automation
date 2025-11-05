const express = require("express");
const router = express.Router();
const User = require("../models/User");
const {
  GITHUB_CONFIG,
  getAccessToken,
  getUserProfile,
} = require("../config/github");

// GitHub OAuth login route
router.get("/github", (req, res) => {
  const redirectUri = `http://localhost:${
    process.env.PORT || 5000
  }/auth/callback`;
  const authUrl = `${GITHUB_CONFIG.authorizationURL}?client_id=${GITHUB_CONFIG.clientId}&redirect_uri=${redirectUri}&scope=${GITHUB_CONFIG.scope}`;
  res.redirect(authUrl);
});

// GitHub OAuth callback route
router.get("/callback", async (req, res) => {
  const { code } = req.query;

  if (!code) {
    return res.redirect("/?error=no_code");
  }

  try {
    // Exchange code for access token
    const accessToken = await getAccessToken(code);

    if (!accessToken) {
      return res.redirect("/?error=no_token");
    }

    // Get user profile
    const profile = await getUserProfile(accessToken);

    // Check if user exists, if not create new user
    let user = await User.findOne({ githubId: profile.id.toString() });

    if (user) {
      // Update existing user
      user.accessToken = accessToken;
      user.lastLogin = new Date();
      user.username = profile.login;
      user.email = profile.email;
      user.avatarUrl = profile.avatar_url;
      await user.save();
    } else {
      // Create new user
      user = new User({
        githubId: profile.id.toString(),
        username: profile.login,
        email: profile.email,
        avatarUrl: profile.avatar_url,
        accessToken: accessToken,
      });
      await user.save();
    }

    // Store user in session
    req.session.userId = user._id;
    req.session.accessToken = accessToken;

    // Redirect to dashboard
    res.redirect("/dashboard");
  } catch (error) {
    console.error("OAuth callback error:", error);
    res.redirect("/?error=auth_failed");
  }
});

// Logout route
router.get("/logout", (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      console.error("Session destroy error:", err);
    }
    res.redirect("/");
  });
});

// Check authentication status
router.get("/status", async (req, res) => {
  if (req.session.userId) {
    try {
      const user = await User.findById(req.session.userId).select(
        "-accessToken"
      );
      res.json({ authenticated: true, user });
    } catch (error) {
      res.json({ authenticated: false });
    }
  } else {
    res.json({ authenticated: false });
  }
});

module.exports = router;
