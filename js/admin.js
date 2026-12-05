import { auth, db, ADMIN_EMAIL } from "./firebase.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { collection, deleteDoc, doc, onSnapshot, query, where, getDocs }
  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const $ = (s) => document.querySelector(s);
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
let games = [], ratings = [];

onAuthStateChanged(auth, (user) => {
  const ok = user && user.email === ADMIN_EMAIL;
  $("#denied").classList.toggle("hidden", ok);
  $("#panel").classList.toggle("hidden", !ok);
  if (!ok) return;

  onSnapshot(collection(db, "games"), (s) => { games = s.docs.map((d) => ({ id: d.id, ...d.data() })); render(); });
  onSnapshot(collection(db, "ratings"), (s) => { ratings = s.docs.map((d) => ({ id: d.id, ...d.data() })); render(); });
});

function render() {
  $("#stats").textContent = `Игр: ${games.length} · Оценок: ${ratings.length}`;
  $("#rows").innerHTML = games.map((g) => {
    const r = ratings.filter((x) => x.gameId === g.id);
    const avg = r.length ? (r.reduce((s, x) => s + x.value, 0) / r.length).toFixed(1) : "-";
    return `<tr><td>${esc(g.title)}</td><td>${esc(g.genre)}</td><td>${esc(g.authorName)}</td><td>★ ${avg} (${r.length})</td>
      <td><button class="btn danger" data-id="${g.id}">Удалить</button></td></tr>`;
  }).join("");
}

$("#rows").addEventListener("click", async (e) => {
  const id = e.target.dataset.id;
  if (!id || !confirm("Удалить игру и все её оценки?")) return;

  const snap = await getDocs(query(collection(db, "ratings"), where("gameId", "==", id)));
  await Promise.all(snap.docs.map((d) => deleteDoc(d.ref)));
  await deleteDoc(doc(db, "games", id));
});
