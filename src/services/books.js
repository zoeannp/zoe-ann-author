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