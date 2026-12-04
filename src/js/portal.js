import "../css/style.css";
import "../css/portal.css";

import { 
    watchAuthState,
    getAdminProfile,
    logout
} from "../services/auth.js";

const authStatus = document.getElementById("auth-status");
const portalContent = document.getElementById("portal-content");
const welcomeMessage = document.getElementById("welcome-message");
const logoutButton = document.getElementById("logout-button");

watchAuthState(async (user) => {
    portalContent.hidden = true;

    if (!user) {
        window.location.replace("./login.html");
        return;
    }

    try {
        const adminProfile = await getAdminProfile(user);

        if (!adminProfile) {
            await logout();
            window.location.replace("./login.html");
            return;
        }

        authStatus.hidden = true;
        portalContent.hidden = false;

        const preferredName = typeof adminProfile.displayName === "string"
            ? adminProfile.displayName.trim()
            : "";

        welcomeMessage.textContent =
            `Welcome back, ${preferredName || "Administrator"}!`;
    } catch (error) {
        console.error("Authorisation error:", error);
        authStatus.hidden = false;
        authStatus.textContent = "Unable to verify administration access.";
    }
});

logoutButton.addEventListener("click", async () => {
    logoutButton.disabled = true;

    try {
        await logout();
        window.location.replace("./login.html");
    } catch (error) {
        console.error("Logout error:", error);
        logoutButton.disabled = false;
        alert("Haha! You can't log out. Just kidding, something went wrong. Please try again.");
    }
});