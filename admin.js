
// =====================================
// CINEFIND ADMIN DASHBOARD
// =====================================

const SUPABASE_URL =
  "https://atbuqizrkqkfbspmcexk.supabase.co";

const SUPABASE_KEY =
  "sb_publishable_oi7z6CvA5kI_qeaud7-VQ_jDEGdRBn";

// Supabase Client
const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);

// HTML Elements
const loginSection = document.getElementById("loginSection");
const dashboardSection = document.getElementById("dashboardSection");

const loginForm = document.getElementById("adminLoginForm");
const emailInput = document.getElementById("adminEmail");
const passwordInput = document.getElementById("adminPassword");

const loginButton = document.getElementById("loginButton");
const logoutButton = document.getElementById("logoutButton");

const loginMessage = document.getElementById("loginMessage");
const adminWelcome = document.getElementById("adminWelcome");

// Show Login
function showLogin(message = "") {
  loginSection.hidden = false;
  dashboardSection.hidden = true;

  loginMessage.textContent = message;
}

// Show Dashboard
function showDashboard(email) {
  loginSection.hidden = true;
  dashboardSection.hidden = false;

  adminWelcome.textContent =
    `Welcome, ${email}`;
}

// Verify Admin Access
async function verifyAdmin(user) {
  if (!user) {
    showLogin();
    return false;
  }

  try {
    const { data, error } = await supabaseClient
      .from("admin_users")
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (error) {
      throw error;
    }

    if (!data) {
      await supabaseClient.auth.signOut();

      showLogin("Access denied. Admin account only.");

      return false;
    }

    showDashboard(user.email || "Admin");

    return true;

  } catch (error) {
    console.error("Admin verification error:", error);

    await supabaseClient.auth.signOut();

    showLogin("Admin verification failed. Please try again.");

    return false;
  }
}

// Admin Login
loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const email = emailInput.value.trim();
  const password = passwordInput.value;

  loginButton.disabled = true;
  loginButton.textContent = "Checking...";
  loginMessage.textContent = "";

  try {
    const { data, error } =
      await supabaseClient.auth.signInWithPassword({
        email,
        password
      });

    if (error) {
      throw error;
    }

    const isAdmin = await verifyAdmin(data.user);

    if (isAdmin) {
      loginForm.reset();
    }

  } catch (error) {
    console.error("Login error:", error);

    showLogin(error.message || "Login failed.");

  } finally {
    loginButton.disabled = false;
    loginButton.textContent = "Admin Login";
  }
});

// Admin Logout
logoutButton.addEventListener("click", async () => {
  logoutButton.disabled = true;

  try {
    const { error } = await supabaseClient.auth.signOut();

    if (error) {
      throw error;
    }

    showLogin("You have logged out successfully.");

  } catch (error) {
    console.error("Logout error:", error);
    alert("Logout failed. Please try again.");

  } finally {
    logoutButton.disabled = false;
  }
});

// Check Existing Login Session
async function checkAdminSession() {
  showLogin("Checking admin session...");

  try {
    const { data, error } =
      await supabaseClient.auth.getSession();

    if (error) {
      throw error;
    }

    if (data.session) {
      await verifyAdmin(data.session.user);
    } else {
      showLogin();
    }

  } catch (error) {
    console.error("Session error:", error);
    showLogin("Unable to verify session. Please login again.");
  }
}

// Start Admin Dashboard
checkAdminSession();
