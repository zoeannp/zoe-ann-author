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

export async function isAdmin(user) {
    if (!user) {
        return false;
    }

    const adminRef = doc(db, "admins", user.uid);
    const adminSnapshot = await getDoc(adminRef);

    return adminSnapshot.exists()
        && adminSnapshot.data().active === true;
}