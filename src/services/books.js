import { db } from "./firebase.js";

import {
    collection,
    query,
    where,
    getDocs
} from "firebase/firestore";

const booksRef = collection(db, "books");

export async function getPublishedBooks() {
    const booksQuery = query(
        booksRef,
        where("published", "==", true)
    );

    const snapshot = await getDocs(booksQuery);

    return snapshot.docs.map(doc => ({
        ...doc.data(),
        id: doc.id
    }));
}

export async function getPublishedBookBySlug(slug) {
    const bookQuery = query(
        booksRef,
        where("published", "==", true),
        where("slug", "==", slug)
    );

    const snapshot = await getDocs(bookQuery);
    if (snapshot.empty) return null;

    const doc = snapshot.docs[0];
    return { ...doc.data(), id: doc.id };
}

// Firestore rules must authorise unrestricted catalogue reads for administrators.
export async function getAdminBooks() {
    const snapshot = await getDocs(booksRef);
    return snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id }));
}
