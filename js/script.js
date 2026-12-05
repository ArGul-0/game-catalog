import { auth, db, ADMIN_EMAIL } from "./firebase.js";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  collection,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const genres = [
  "Action", "RPG", "Strategy", "Shooter", "Adventure",
  "Simulator", "Racing", "Sports", "Puzzle", "Horror", "Indie"
];

const getElement = (selector) => document.querySelector(selector);

let currentUser = null;
let games = [];
let ratings = [];
let editingGameId = null;
let coverData = null;
let authMode = "login";

function isAdmin() {
  return currentUser && currentUser.email === ADMIN_EMAIL;
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[character]));
}

getElement("#genreFilter").insertAdjacentHTML(
  "beforeend",
  genres.map((genre) => `<option>${genre}</option>`).join("")
);
getElement("#gGenre").innerHTML = genres
  .map((genre) => `<option>${genre}</option>`)
  .join("");

document.addEventListener("click", (event) => {
  const closeButton = event.target.closest("[data-close]");
  if (closeButton) {
    closeButton.closest("dialog").close();
  }
});

function openAuthDialog() {
  getElement("#authError").textContent = "";
  getElement("#authDialog").showModal();
}

function setAuthMode(mode) {
  authMode = mode;
  const isRegistration = mode === "register";

  getElement("#authTitle").textContent = isRegistration ? "Регистрация" : "Вход";
  getElement("#authSubmit").textContent = isRegistration ? "Зарегистрироваться" : "Войти";
  getElement("#authSwitch").textContent = isRegistration ? "Уже есть аккаунт" : "Создать аккаунт";
  getElement("#password").autocomplete = isRegistration ? "new-password" : "current-password";
}

getElement("#authSwitch").addEventListener("click", () => {
  setAuthMode(authMode === "login" ? "register" : "login");
});

const authErrors = {
  "auth/invalid-credential": "Неверный email или пароль.",
  "auth/email-already-in-use": "Этот email уже зарегистрирован.",
  "auth/weak-password": "Пароль должен быть не короче 6 символов.",
  "auth/invalid-email": "Некорректный email.",
  "auth/too-many-requests": "Слишком много попыток. Повторите позже."
};

getElement("#authForm").addEventListener("submit", async (event) => {
  event.preventDefault();

  const email = getElement("#email").value.trim();
  const password = getElement("#password").value;

  try {
    if (authMode === "register") {
      const account = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(account.user, {
        displayName: email.split("@")[0]
      });
    } else {
      await signInWithEmailAndPassword(auth, email, password);
    }

    getElement("#authDialog").close();
    getElement("#authForm").reset();
  } catch (error) {
    getElement("#authError").textContent =
      authErrors[error.code] || "Ошибка: " + error.code;
  }
});

getElement("#authBtn").addEventListener("click", () => {
  if (currentUser) {
    signOut(auth);
  } else {
    openAuthDialog();
  }
});

onAuthStateChanged(auth, (user) => {
  currentUser = user;

  getElement("#authBtn").textContent = user ? "Выйти" : "Войти";
  getElement("#addBtn").classList.toggle("hidden", !user);
  getElement("#navCabinet").classList.toggle("hidden", !user);
  getElement("#navAdmin").classList.toggle("hidden", !isAdmin());

  if (!user) {
    showView("catalog");
  }

  renderCatalog();
  renderCabinet();
});

onSnapshot(
  query(collection(db, "games"), orderBy("createdAt", "desc")),
  (snapshot) => {
    games = snapshot.docs.map((item) => ({
      id: item.id,
      ...item.data()
    }));
    renderCatalog();
    renderCabinet();
  },
  (error) => console.error("Не удалось загрузить игры:", error)
);

onSnapshot(
  collection(db, "ratings"),
  (snapshot) => {
    ratings = snapshot.docs.map((item) => ({
      id: item.id,
      ...item.data()
    }));
    renderCatalog();
    renderCabinet();
  },
  (error) => console.error("Не удалось загрузить оценки:", error)
);

function gameStats(gameId) {
  const values = ratings.filter((rating) => rating.gameId === gameId);
  const sum = values.reduce((total, rating) => total + rating.value, 0);

  return {
    count: values.length,
    average: values.length ? sum / values.length : 0
  };
}

function getMyRating(gameId) {
  if (!currentUser) return 0;

  const rating = ratings.find(
    (item) => item.id === `${gameId}_${currentUser.uid}`
  );
  return rating?.value || 0;
}

async function rateGame(gameId, value) {
  if (!currentUser) {
    openAuthDialog();
    return;
  }

  const ratingRef = doc(db, "ratings", `${gameId}_${currentUser.uid}`);

  if (getMyRating(gameId) === value) {
    await deleteDoc(ratingRef);
  } else {
    await setDoc(ratingRef, {
      gameId,
      userId: currentUser.uid,
      value
    });
  }
}

function renderCatalog() {
  const searchText = getElement("#search").value.trim().toLowerCase();
  const selectedGenre = getElement("#genreFilter").value;
  const sortType = getElement("#sort").value;

  let shownGames = games.filter((game) => {
    const titleMatches = game.title.toLowerCase().includes(searchText);
    const genreMatches = !selectedGenre || game.genre === selectedGenre;
    return titleMatches && genreMatches;
  });

  if (sortType === "rating") {
    shownGames.sort(
      (first, second) =>
        gameStats(second.id).average - gameStats(first.id).average
    );
  }

  if (sortType === "title") {
    shownGames.sort((first, second) =>
      first.title.localeCompare(second.title, "ru")
    );
  }

  getElement("#empty").classList.toggle("hidden", shownGames.length > 0);

  getElement("#grid").innerHTML = shownGames.map((game) => {
    const stats = gameStats(game.id);
    const myRating = getMyRating(game.id);
    const canEdit =
      currentUser &&
      (game.authorId === currentUser.uid || isAdmin());

    const stars = [1, 2, 3, 4, 5].map((value) =>
      `<button class="star ${value <= myRating ? "on" : ""}"
        data-rate="${value}" aria-label="Оценить на ${value}">★</button>`
    ).join("");

    const cover = game.imageData
      ? `<img class="cover" src="${game.imageData}" alt="Обложка ${escapeHtml(game.title)}" loading="lazy">`
      : `<div class="cover">Нет обложки</div>`;

    const editActions = canEdit
      ? `<button class="link" data-act="edit">Изменить</button>
         <button class="link" data-act="del">Удалить</button>`
      : "";

    return `<article class="card" data-id="${game.id}">
      ${cover}
      <div class="card-body">
        <h3>${escapeHtml(game.title)}</h3>
        <span class="genre">${escapeHtml(game.genre)}${game.year ? ", " + escapeHtml(game.year) : ""}</span>
        <span class="avg">★ ${stats.count ? stats.average.toFixed(1) : "-"} <small>(${stats.count})</small></span>
        <div class="stars" title="${currentUser ? "Ваша оценка" : "Войдите, чтобы оценить"}">${stars}</div>
        <div class="card-actions">
          <button class="link" data-act="info">Подробнее</button>
          ${editActions}
        </div>
      </div>
    </article>`;
  }).join("");
}

["#search", "#genreFilter", "#sort"].forEach((selector) => {
  getElement(selector).addEventListener("input", renderCatalog);
});

getElement("#grid").addEventListener("click", async (event) => {
  const card = event.target.closest(".card");
  if (!card) return;

  const gameId = card.dataset.id;

  if (event.target.dataset.rate) {
    await rateGame(gameId, Number(event.target.dataset.rate));
    return;
  }

  const action = event.target.dataset.act;
  if (action === "info") showGameDetails(gameId);
  if (action === "edit") openGameForm(gameId);
  if (action === "del") deleteGame(gameId);
});

function showGameDetails(gameId) {
  const game = games.find((item) => item.id === gameId);
  const stats = gameStats(gameId);
  const cover = game.imageData
    ? `<img class="info-cover" src="${game.imageData}" alt="">`
    : "";

  getElement("#infoBody").innerHTML =
    `${cover}
    <h2>${escapeHtml(game.title)}</h2>
    <p class="muted">${escapeHtml(game.genre)}${game.year ? ", " + escapeHtml(game.year) : ""} · добавил(а) ${escapeHtml(game.authorName)}</p>
    <p>${escapeHtml(game.description) || "Описание не добавлено."}</p>
    <p class="avg">★ ${stats.count ? stats.average.toFixed(1) : "-"} <small>(${stats.count} оценок)</small></p>`;

  getElement("#infoDialog").showModal();
}

function openGameForm(gameId = null) {
  editingGameId = gameId;
  coverData = null;

  const game = games.find((item) => item.id === gameId);

  getElement("#gameTitleHead").textContent =
    game ? "Редактирование игры" : "Новая игра";
  getElement("#gTitle").value = game?.title || "";
  getElement("#gGenre").value = game?.genre || genres[0];
  getElement("#gYear").value = game?.year || "";
  getElement("#gDesc").value = game?.description || "";
  getElement("#gCover").value = "";
  getElement("#gameError").textContent = "";
  getElement("#coverPreview").src = game?.imageData || "";
  getElement("#coverPreview").classList.toggle("hidden", !game?.imageData);

  getElement("#gameDialog").showModal();
}

getElement("#addBtn").addEventListener("click", () => openGameForm());

function resizeImage(file, maxWidth = 480) {
  return new Promise((resolve, reject) => {
    const image = new Image();

    image.onload = () => {
      const scale = Math.min(1, maxWidth / image.width);
      const canvas = document.createElement("canvas");
      canvas.width = image.width * scale;
      canvas.height = image.height * scale;

      canvas.getContext("2d").drawImage(
        image,
        0,
        0,
        canvas.width,
        canvas.height
      );

      URL.revokeObjectURL(image.src);
      resolve(canvas.toDataURL("image/jpeg", 0.7));
    };

    image.onerror = () => reject(new Error("Не удалось прочитать изображение"));
    image.src = URL.createObjectURL(file);
  });
}

getElement("#gCover").addEventListener("change", async (event) => {
  const file = event.target.files[0];
  if (!file) return;

  try {
    coverData = await resizeImage(file);
    getElement("#coverPreview").src = coverData;
    getElement("#coverPreview").classList.remove("hidden");
  } catch (error) {
    getElement("#gameError").textContent =
      "Не удалось прочитать изображение.";
  }
});

getElement("#gameForm").addEventListener("submit", async (event) => {
  event.preventDefault();

  const data = {
    title: getElement("#gTitle").value.trim(),
    genre: getElement("#gGenre").value,
    year: getElement("#gYear").value
      ? Number(getElement("#gYear").value)
      : null,
    description: getElement("#gDesc").value.trim()
  };

  if (coverData) {
    data.imageData = coverData;
  }

  try {
    if (editingGameId) {
      await updateDoc(doc(db, "games", editingGameId), data);
    } else {
      await addDoc(collection(db, "games"), {
        ...data,
        imageData: coverData || "",
        authorId: currentUser.uid,
        authorName: currentUser.displayName || currentUser.email,
        createdAt: serverTimestamp()
      });
    }

    getElement("#gameDialog").close();
  } catch (error) {
    getElement("#gameError").textContent =
      "Не удалось сохранить: " + error.code;
  }
});

async function deleteGame(gameId) {
  if (!confirm("Удалить игру?")) return;

  try {
    await deleteDoc(doc(db, "games", gameId));

    if (getMyRating(gameId)) {
      await deleteDoc(doc(db, "ratings", `${gameId}_${currentUser.uid}`));
    }
  } catch (error) {
    alert("Ошибка удаления: " + error.code);
  }
}

function showView(viewName) {
  getElement("#catalog").classList.toggle("hidden", viewName !== "catalog");
  getElement("#cabinet").classList.toggle("hidden", viewName !== "cabinet");
}

document.querySelectorAll("[data-view]").forEach((button) => {
  button.onclick = () => showView(button.dataset.view);
});

getElement("#logo").addEventListener("click", (event) => {
  event.preventDefault();
  showView("catalog");
});

function renderCabinet() {
  if (!currentUser) return;

  getElement("#userEmail").textContent = currentUser.email;

  if (document.activeElement !== getElement("#displayName")) {
    getElement("#displayName").value = currentUser.displayName || "";
  }

  const myGames = games.filter(
    (game) => game.authorId === currentUser.uid
  );

  getElement("#myGames").innerHTML = myGames.length
    ? myGames.map((game) =>
        `<li>
          <span>${escapeHtml(game.title)}</span>
          <span class="muted">${escapeHtml(game.genre)}</span>
        </li>`
      ).join("")
    : `<li class="muted">Вы ещё не добавляли игры.</li>`;

  const myRatings = ratings.filter(
    (rating) => rating.userId === currentUser.uid
  );

  getElement("#myRatings").innerHTML = myRatings.length
    ? myRatings.map((rating) => {
        const game = games.find((item) => item.id === rating.gameId);
        if (!game) return "";

        return `<li>
          <span>${escapeHtml(game.title)}</span>
          <span>${"★".repeat(rating.value)}</span>
        </li>`;
      }).join("")
    : `<li class="muted">Вы ещё не оценивали игры.</li>`;
}

getElement("#profileForm").addEventListener("submit", async (event) => {
  event.preventDefault();

  const name = getElement("#displayName").value.trim();
  await updateProfile(currentUser, { displayName: name });
  renderCabinet();
});
