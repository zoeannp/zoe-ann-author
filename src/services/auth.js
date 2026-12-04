import { auth } from "./firebase.js";

import {
    GoogleAuthProvider,
    signInWithPopup,
    signOut,
    onAuthStateChanged,
} from "firebase/auth";

const provider = new GoogleAuthProvider();

provider.setCustomParameters({
    prompt: "select_account"
});

export async function loginWithGoogle() {
    const result = await signInWithPopup(auth, provider);

    return result.user;
}

export async function logout() {
    await signOut(auth);
}

export async function watchAuthState(callback) {
    return onAuthStateChanged(auth, callback);
}