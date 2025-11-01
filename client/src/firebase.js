import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getFunctions, httpsCallable } from "firebase/functions";

// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyCud3Ewv1CSzeASvotb6X41N3j3dJY_Zug",
  authDomain: "simx-87d1f.firebaseapp.com",
  projectId: "simx-87d1f",
  storageBucket: "simx-87d1f.firebasestorage.app",
  messagingSenderId: "84362576213",
  appId: "1:84362576213:web:e18afcf674b99568242fdc",
  measurementId: "G-3LEHZG4NP8"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const functions = getFunctions(app);
