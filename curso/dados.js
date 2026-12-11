import {initializeApp} from "https://www.gstatic.com/firebasejs/11.9.1/firebase-app.js";
import {getFirestore,collection} from "https://www.gstatic.com/firebasejs/11.9.1/firebase-firestore.js";
const firebaseConfig = {
    apiKey: "AIzaSyDrt1bbLUjT8uzILn_cLgeRSDdMAM2ZHmI",
    authDomain: "mayconbrown-bda8c.firebaseapp.com",
    projectId: "mayconbrown-bda8c",
    storageBucket: "mayconbrown-bda8c.firebasestorage.app",
    messagingSenderId: "226624962636",
    appId: "1:226624962636:web:410ad40aa6099ca57474e9",
    measurementId: "G-Y1BTTK576V"
  };
export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const cursos = collection(db,"cursos");
