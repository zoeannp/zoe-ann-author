import { db } from "./firebase.js";

import {
    collection,
    query,
    where,
    getDocs, doc, writeBatch, serverTimestamp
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

export async function saveAdminBook(id, fields) {
    const snapshot = await getDocs(booksRef);
    const target = id ? doc(booksRef, id) : doc(booksRef);
    if (id && !snapshot.docs.some(item => item.id === id)) {
        throw new Error("This book no longer exists.");
    }
    if (snapshot.docs.some(item => item.id !== target.id && item.data().slug === fields.slug)) {
        throw new Error("That website slug is already in use.");
    }
    const batch = writeBatch(db);
    if (fields.featured) {
        for (const item of snapshot.docs) {
            if (item.id !== target.id && item.data().featured === true) {
                batch.update(item.ref, { featured: false });
            }
        }
    }
    const data = { ...fields, updatedAt: serverTimestamp() };
    if (id) batch.update(target, data);
    else batch.set(target, { ...data, createdAt: serverTimestamp() });
    await batch.commit();
    return target.id;
}
