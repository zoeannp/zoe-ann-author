import "../css/style.css";
import "../css/portal.css";

import { loginWithGoogle, 
    logout,
    isAdmin 
} from "../services/auth.js";

const loginButton = document.getElementById("google-login");
const loginStatus = document.getElementById("login-status");

loginButton.addEventListener("click", async () => {
    loginButton.disabled = true;
    loginStatus.textContent = "Signing in...";

    try {
        const user = await loginWithGoogle();

        loginStatus.textContent = "Verifying administrator access...";

        const authorised = await isAdmin(user);

        if (!authorised) {
            await logout();

            loginStatus.textContent = "You shall not pass! You are not an administrator.";
            return;
        }

        loginStatus.textContent = "Administrator access granted.";
        window.location.href = "./index.html";

    } catch (error) {
        console.error("Login error:", error);
        loginStatus.textContent = "Unable to sign in. Please try again.";
    } finally {
        loginButton.disabled = false;
    }
});