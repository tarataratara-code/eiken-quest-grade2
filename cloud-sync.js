const APP_ID = "eiken-quest-grade2";
const FIREBASE_VERSION = "12.16.0";
const config = globalThis.EIKEN_QUEST_GRADE2_FIREBASE_CONFIG;

const status = document.getElementById("cloudStatus");
const userLabel = document.getElementById("cloudUser");
const statusDot = document.getElementById("cloudStatusDot");
const signInButton = document.getElementById("googleSignIn");
const signOutButton = document.getElementById("googleSignOut");

let currentUser = null;
let cloudDocument = null;
let unsubscribeCloud = null;
let saveTimer = null;
let firebaseApi = null;
let applyingCloud = false;

function setStatus(label, detail, state = "") {
  if (!status || !userLabel || !statusDot) return;
  status.textContent = label;
  userLabel.textContent = detail;
  statusDot.className = `cloud-status-dot${state ? ` ${state}` : ""}`;
}

function timestampOfState(state) {
  const value = Number(state?._updatedAt || 0);
  return Number.isFinite(value) ? value : 0;
}

function progressScore(state) {
  if (!state || typeof state !== "object") return 0;
  const daily = state.daily || {};
  const cafe = state.cafe2nd || {};
  const progress = state.progress || {};
  const imported = state.imported || {};
  const reading = state.reading || {};
  const essays = state.essays || {};
  const summaries = state.summaries || {};
  const vocabWords = state.vocab?.words || {};
  const mastered = Object.values(vocabWords).filter(value => {
    if (value && typeof value === "object") return value.status === "mastered";
    return value === "mastered";
  }).length;

  return (
    Number(cafe.totalSales || 0) +
    Number(daily.sales || 0) +
    Number(progress.totalXP || 0) * 20 +
    Number(progress.totalTreats || 0) * 200 +
    mastered * 500 +
    (imported.completed?.length || 0) * 800 +
    (reading.completed?.length || 0) * 800 +
    Number(essays.written || 0) * 1000 +
    (summaries.completed?.length || 0) * 1000
  );
}

function chooseBestState(localState, cloudState) {
  if (!cloudState) return localState;
  if (!localState) return cloudState;

  const localScore = progressScore(localState);
  const cloudScore = progressScore(cloudState);
  if (cloudScore > localScore) return cloudState;
  if (localScore > cloudScore) return localState;

  return timestampOfState(cloudState) > timestampOfState(localState) ? cloudState : localState;
}

function localSnapshot() {
  return globalThis.EikenQuestGrade2App?.getProgressSnapshot?.() || {
    app: APP_ID,
    version: 1,
    state: null,
    updatedAt: new Date().toISOString(),
  };
}

function buildSnapshot(state) {
  return {
    app: APP_ID,
    version: 1,
    updatedAt: new Date(state?._updatedAt || Date.now()).toISOString(),
    state,
  };
}

function applySnapshot(snapshot, force = false) {
  if (applyingCloud) return false;
  applyingCloud = true;
  try {
    if (force) return globalThis.EikenQuestGrade2App?.forceSaveProgressSnapshot?.(snapshot) || false;
    return globalThis.EikenQuestGrade2App?.applyProgressSnapshot?.(snapshot) || false;
  } finally {
    applyingCloud = false;
  }
}

async function saveToCloud() {
  if (!currentUser || !cloudDocument || !firebaseApi || applyingCloud) return;
  setStatus("同期中", currentUser.email || "Googleアカウント", "syncing");
  const snapshot = localSnapshot();
  await firebaseApi.setDoc(cloudDocument, {
    ...snapshot,
    ownerUid: currentUser.uid,
    cloudUpdatedAt: firebaseApi.serverTimestamp(),
  }, { merge: true });
  setStatus("同期済み", currentUser.email || "Googleアカウント", "synced");
}

function scheduleCloudSave() {
  if (!currentUser || applyingCloud) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveToCloud().catch(() => {
      setStatus("端末に保存済み", "通信が戻ったらもう一度同期します", "error");
    });
  }, 700);
}

async function connectUser(user) {
  currentUser = user;
  signInButton.hidden = true;
  signOutButton.hidden = false;
  setStatus("同期を確認中", user.email || "Googleアカウント", "syncing");
  cloudDocument = firebaseApi.doc(firebaseApi.db, "users", user.uid, "apps", APP_ID);

  const local = localSnapshot();
  const cloudSnapshot = await firebaseApi.getDoc(cloudDocument);
  const cloud = cloudSnapshot.exists() ? cloudSnapshot.data() : null;
  const bestState = chooseBestState(local.state, cloud?.state);

  if (bestState && bestState !== local.state) {
    applySnapshot(buildSnapshot(bestState), true);
  }
  await saveToCloud();

  unsubscribeCloud?.();
  unsubscribeCloud = firebaseApi.onSnapshot(cloudDocument, (snapshot) => {
    if (!snapshot.exists()) return;
    const data = snapshot.data();
    const best = chooseBestState(localSnapshot().state, data?.state);
    if (best && best === data?.state) applySnapshot(buildSnapshot(best));
    setStatus("同期済み", user.email || "Googleアカウント", "synced");
  }, () => {
    setStatus("端末に保存済み", "クラウドへの接続を確認してください", "error");
  });
}

function disconnectUser() {
  currentUser = null;
  cloudDocument = null;
  unsubscribeCloud?.();
  unsubscribeCloud = null;
  signInButton.hidden = false;
  signOutButton.hidden = true;
  setStatus("この端末に保存中", "Googleログインでパソコン・タブレット・スマホを同期できます");
}

async function start() {
  if (!status || !userLabel || !statusDot || !signInButton || !signOutButton) return;
  if (!config?.apiKey || !config?.projectId) {
    signInButton.disabled = true;
    setStatus("クラウド設定待ち", "Firebaseの保存場所を確認しています", "syncing");
    return;
  }

  try {
    const [appModule, authModule, firestoreModule] = await Promise.all([
      import(`https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/firebase-app.js`),
      import(`https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/firebase-auth.js`),
      import(`https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/firebase-firestore.js`),
    ]);
    const firebaseApp = appModule.initializeApp(config);
    const auth = authModule.getAuth(firebaseApp);
    const db = firestoreModule.getFirestore(firebaseApp);
    const provider = new authModule.GoogleAuthProvider();
    firebaseApi = { ...authModule, ...firestoreModule, auth, db, provider };
    await authModule.getRedirectResult(auth).catch(() => null);

    signInButton.addEventListener("click", async () => {
      signInButton.disabled = true;
      setStatus("Googleログイン中", "アカウントを選んでください", "syncing");
      try {
        await authModule.signInWithPopup(auth, provider);
      } catch (error) {
        if (error?.code === "auth/popup-blocked") {
          await authModule.signInWithRedirect(auth, provider);
        } else if (error?.code !== "auth/popup-closed-by-user") {
          setStatus("ログインできませんでした", "もう一度Googleで同期を押してください", "error");
        }
      } finally {
        signInButton.disabled = false;
      }
    });

    signOutButton.addEventListener("click", () => authModule.signOut(auth));
    authModule.onAuthStateChanged(auth, (user) => {
      if (user) {
        connectUser(user).catch(() => {
          setStatus("同期できませんでした", "Firebaseのログイン設定を確認してください", "error");
        });
      } else {
        disconnectUser();
      }
    });
    window.addEventListener("eiken-quest-grade2-progress-changed", scheduleCloudSave);
  } catch {
    setStatus("クラウドを読み込めません", "通信を確認して画面を開き直してください", "error");
  }
}

start();
