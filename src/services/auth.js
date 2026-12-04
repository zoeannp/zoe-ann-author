import { auth, db } from "./firebase.js";

import {
    GoogleAuthProvider,
    signInWithPopup,
    signOut,
    onAuthStateChanged,
} from "firebase/auth";

import { doc, getDoc } from "firebase/firestore";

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

export function watchAuthState(callback) {
    return onAuthStateChanged(auth, callback);
}

export async function getAdminProfile(user) {
    if (!user) return null;

    const adminRef = doc(db, "admins", user.uid);
    const adminSnapshot = await getDoc(adminRef);

    if (!adminSnapshot.exists() || adminSnapshot.data().active !== true) {
        return null;
    }

    return adminSnapshot.data();
}

export async function isAdmin(user) {
    return (await getAdminProfile(user)) !== null;
}
