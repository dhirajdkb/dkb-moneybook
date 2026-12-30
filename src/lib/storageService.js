import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  sendPasswordResetEmail,
  onAuthStateChanged,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  collection,
  addDoc,
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
  getDocs,
  writeBatch,
  serverTimestamp,
} from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from './firebase';
import { normalizeFullName } from './constants';

const PREVIEW_USERS_KEY = 'dkb_moneybook_preview_users_v1';
const PREVIEW_SESSION_KEY = 'dkb_moneybook_preview_session_v1';
const PREVIEW_TX_PREFIX = 'dkb_moneybook_preview_tx_v1_';

const previewListeners = {
  auth: new Set(),
  profile: new Map(),
  tx: new Map(),
};

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function emitPreviewAuth(user) {
  previewListeners.auth.forEach((cb) => cb(user));
}

function emitPreviewProfile(uid, profile) {
  const set = previewListeners.profile.get(uid);
  if (set) set.forEach((cb) => cb(profile));
}

function emitPreviewTx(uid, items) {
  const set = previewListeners.tx.get(uid);
  if (set) set.forEach((cb) => cb(items));
}

function sortTransactions(list) {
  return [...list].sort((a, b) => {
    const dateDiff = (b.date || '').localeCompare(a.date || '');
    if (dateDiff !== 0) return dateDiff;
    return (b.createdAt || '').localeCompare(a.createdAt || '');
  });
}

function toIsoString(val) {
  if (!val) return new Date().toISOString();
  if (typeof val === 'string') return val;
  if (typeof val.toDate === 'function') return val.toDate().toISOString();
  return new Date().toISOString();
}

export function mapAuthError(error) {
  const code = error?.code || '';
  switch (code) {
    case 'auth/email-already-in-use':
      return 'An account with this email address already exists. Please sign in instead.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/weak-password':
      return 'Password should be at least 6 characters long.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Invalid email address or password.';
    case 'auth/too-many-requests':
      return 'Too many failed attempts. Please wait a moment and try again.';
    case 'auth/network-request-failed':
      return 'Network error. Please check your internet connection.';
    case 'permission-denied':
      return 'Permission denied by Firestore security rules. Please verify rules are deployed.';
    default:
      return error?.message || 'Something went wrong. Please try again.';
  }
}

/* ======================================================
   Authentication & Account Profile (Read-Only Name)
   ====================================================== */

export function subscribeAuthState(callback, mode) {
  if (mode === 'firebase' && isFirebaseConfigured && auth) {
    return onAuthStateChanged(auth, (fbUser) => {
      if (!fbUser) {
        callback(null);
        return;
      }
      callback({
        uid: fbUser.uid,
        email: fbUser.email || '',
        displayName: normalizeFullName(fbUser.displayName),
      });
    });
  }

  // Local Preview mode (only used when Firebase .env keys are not yet set)
  previewListeners.auth.add(callback);
  const sessionUid = localStorage.getItem(PREVIEW_SESSION_KEY);
  const users = readJson(PREVIEW_USERS_KEY, {});
  const found = sessionUid ? Object.values(users).find((u) => u.uid === sessionUid) : null;
  callback(
    found
      ? { uid: found.uid, email: found.email, displayName: found.fullName }
      : null
  );
  return () => {
    previewListeners.auth.delete(callback);
  };
}

export async function registerAccount({ fullName, email, password }, mode) {
  const cleanName = normalizeFullName(fullName);
  const cleanEmail = String(email || '').trim().toLowerCase();

  if (cleanName.length < 2) {
    throw new Error('Please enter your Full Name (at least 2 characters).');
  }
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Please enter a valid email address.');
  }
  if (!password || password.length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }

  if (mode === 'firebase' && isFirebaseConfigured && auth && db) {
    const credential = await createUserWithEmailAndPassword(auth, cleanEmail, password);
    const fbUser = credential.user;

    // Link Full Name directly to the Firebase Auth profile for cross-device availability
    await updateProfile(fbUser, { displayName: cleanName });

    // Store permanent user profile in Firestore under users/{uid}
    const profileRef = doc(db, 'users', fbUser.uid);
    await setDoc(profileRef, {
      fullName: cleanName,
      displayNameUppercase: cleanName.toUpperCase(),
      email: cleanEmail,
      currency: 'INR',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return {
      uid: fbUser.uid,
      email: cleanEmail,
      fullName: cleanName,
      currency: 'INR',
    };
  }

  // Local Preview Mode registration
  const users = readJson(PREVIEW_USERS_KEY, {});
  if (users[cleanEmail]) {
    const err = new Error('An account with this email address already exists.');
    err.code = 'auth/email-already-in-use';
    throw err;
  }

  const uid = `preview_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const record = {
    uid,
    email: cleanEmail,
    fullName: cleanName,
    passwordHash: btoa(unescape(encodeURIComponent(password))),
    currency: 'INR',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  users[cleanEmail] = record;
  writeJson(PREVIEW_USERS_KEY, users);
  localStorage.setItem(PREVIEW_SESSION_KEY, uid);
  writeJson(`${PREVIEW_TX_PREFIX}${uid}`, []);

  emitPreviewAuth({ uid, email: cleanEmail, displayName: cleanName });
  return { uid, email: cleanEmail, fullName: cleanName, currency: 'INR' };
}

export async function loginAccount({ email, password }, mode) {
  const cleanEmail = String(email || '').trim().toLowerCase();

  if (!cleanEmail || !password) {
    throw new Error('Please enter both your email address and password.');
  }

  if (mode === 'firebase' && isFirebaseConfigured && auth && db) {
    const credential = await signInWithEmailAndPassword(auth, cleanEmail, password);
    const fbUser = credential.user;

    // Fetch Firestore profile so the account's registered Full Name stays synced across devices
    const profileRef = doc(db, 'users', fbUser.uid);
    const snap = await getDoc(profileRef);
    let fullName = normalizeFullName(fbUser.displayName);
    let currency = 'INR';

    if (snap.exists()) {
      const data = snap.data();
      fullName = normalizeFullName(data.fullName) || fullName;
      currency = data.currency || 'INR';
    } else if (fullName) {
      await setDoc(profileRef, {
        fullName,
        displayNameUppercase: fullName.toUpperCase(),
        email: cleanEmail,
        currency: 'INR',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    return { uid: fbUser.uid, email: cleanEmail, fullName, currency };
  }

  // Local Preview Mode login
  const users = readJson(PREVIEW_USERS_KEY, {});
  const record = users[cleanEmail];
  const attempt = btoa(unescape(encodeURIComponent(password)));
  if (!record || record.passwordHash !== attempt) {
    const err = new Error('Invalid email address or password.');
    err.code = 'auth/invalid-credential';
    throw err;
  }

  localStorage.setItem(PREVIEW_SESSION_KEY, record.uid);
  emitPreviewAuth({ uid: record.uid, email: record.email, displayName: record.fullName });
  return {
    uid: record.uid,
    email: record.email,
    fullName: record.fullName,
    currency: record.currency || 'INR',
  };
}

export async function requestPasswordReset(email, mode) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Please enter a valid email address.');
  }

  if (mode === 'firebase' && isFirebaseConfigured && auth) {
    await sendPasswordResetEmail(auth, cleanEmail);
    return;
  }

  // In Preview mode, simulate friendly notice
  throw new Error('Password reset emails require real Firebase configuration in .env.');
}

export async function logoutAccount(mode) {
  if (mode === 'firebase' && isFirebaseConfigured && auth) {
    await signOut(auth);
    return;
  }
  localStorage.removeItem(PREVIEW_SESSION_KEY);
  emitPreviewAuth(null);
}

export function subscribeUserProfile(user, mode, callback) {
  if (!user?.uid) return () => {};

  if (mode === 'firebase' && isFirebaseConfigured && db) {
    const profileRef = doc(db, 'users', user.uid);
    return onSnapshot(
      profileRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          const fullName = normalizeFullName(data.fullName) || normalizeFullName(user.displayName);
          callback({
            uid: user.uid,
            email: data.email || user.email,
            fullName,
            currency: data.currency || 'INR',
            createdAt: toIsoString(data.createdAt),
            updatedAt: toIsoString(data.updatedAt),
          });
        } else {
          // Fallback to Firebase Auth displayName if profile doc hasn't synced yet
          const fallbackName = normalizeFullName(user.displayName) || 'USER';
          callback({
            uid: user.uid,
            email: user.email,
            fullName: fallbackName,
            currency: 'INR',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          });
        }
      },
      () => {
        callback({
          uid: user.uid,
          email: user.email,
          fullName: normalizeFullName(user.displayName) || 'USER',
          currency: 'INR',
        });
      }
    );
  }

  if (!previewListeners.profile.has(user.uid)) {
    previewListeners.profile.set(user.uid, new Set());
  }
  previewListeners.profile.get(user.uid).add(callback);

  const users = readJson(PREVIEW_USERS_KEY, {});
  const found = Object.values(users).find((u) => u.uid === user.uid);
  callback({
    uid: user.uid,
    email: found?.email || user.email,
    fullName: found?.fullName || user.displayName,
    currency: found?.currency || 'INR',
    createdAt: found?.createdAt || new Date().toISOString(),
    updatedAt: found?.updatedAt || new Date().toISOString(),
  });

  return () => {
    previewListeners.profile.get(user.uid)?.delete(callback);
  };
}

export async function updateCurrencyPreference(uid, currency, mode) {
  if (mode === 'firebase' && isFirebaseConfigured && db) {
    const profileRef = doc(db, 'users', uid);
    // Intentionally updates ONLY currency and updatedAt — registered fullName is never modified here
    await updateDoc(profileRef, {
      currency,
      updatedAt: serverTimestamp(),
    });
    return;
  }

  const users = readJson(PREVIEW_USERS_KEY, {});
  const entry = Object.entries(users).find(([, u]) => u.uid === uid);
  if (entry) {
    const [key, u] = entry;
    users[key] = { ...u, currency, updatedAt: new Date().toISOString() };
    writeJson(PREVIEW_USERS_KEY, users);
    emitPreviewProfile(uid, {
      uid: u.uid,
      email: u.email,
      fullName: u.fullName,
      currency,
      createdAt: u.createdAt,
      updatedAt: users[key].updatedAt,
    });
  }
}

/* ======================================================
   Transactions CRUD (User-Specific Cloud Storage)
   ====================================================== */

export function subscribeTransactions(uid, mode, callback, onError) {
  if (!uid) return () => {};

  if (mode === 'firebase' && isFirebaseConfigured && db) {
    const txCol = collection(db, 'users', uid, 'transactions');
    const q = query(txCol, orderBy('date', 'desc'));
    return onSnapshot(
      q,
      (snapshot) => {
        const items = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            type: data.type,
            amount: Number(data.amount),
            category: data.category,
            date: data.date,
            note: data.note || '',
            createdAt: toIsoString(data.createdAt),
            updatedAt: toIsoString(data.updatedAt),
          };
        });
        callback(sortTransactions(items));
      },
      (err) => {
        if (onError) onError(err);
      }
    );
  }

  if (!previewListeners.tx.has(uid)) {
    previewListeners.tx.set(uid, new Set());
  }
  previewListeners.tx.get(uid).add(callback);

  const items = readJson(`${PREVIEW_TX_PREFIX}${uid}`, []);
  callback(sortTransactions(items));

  return () => {
    previewListeners.tx.get(uid)?.delete(callback);
  };
}

export async function addTransaction(uid, txData, mode) {
  const payload = {
    type: txData.type === 'income' ? 'income' : 'expense',
    amount: Math.round(Number(txData.amount) * 100) / 100,
    category: String(txData.category || 'Other').trim(),
    date: String(txData.date),
    note: String(txData.note || '').trim(),
  };

  if (mode === 'firebase' && isFirebaseConfigured && db) {
    const txCol = collection(db, 'users', uid, 'transactions');
    await addDoc(txCol, {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return;
  }

  const key = `${PREVIEW_TX_PREFIX}${uid}`;
  const items = readJson(key, []);
  const now = new Date().toISOString();
  const next = [
    {
      id: `tx_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      ...payload,
      createdAt: now,
      updatedAt: now,
    },
    ...items,
  ];
  writeJson(key, next);
  emitPreviewTx(uid, sortTransactions(next));
}

export async function updateTransaction(uid, txId, txData, mode) {
  const payload = {
    type: txData.type === 'income' ? 'income' : 'expense',
    amount: Math.round(Number(txData.amount) * 100) / 100,
    category: String(txData.category || 'Other').trim(),
    date: String(txData.date),
    note: String(txData.note || '').trim(),
  };

  if (mode === 'firebase' && isFirebaseConfigured && db) {
    const ref = doc(db, 'users', uid, 'transactions', txId);
    await updateDoc(ref, {
      ...payload,
      updatedAt: serverTimestamp(),
    });
    return;
  }

  const key = `${PREVIEW_TX_PREFIX}${uid}`;
  const items = readJson(key, []);
  const next = items.map((item) =>
    item.id === txId
      ? { ...item, ...payload, updatedAt: new Date().toISOString() }
      : item
  );
  writeJson(key, next);
  emitPreviewTx(uid, sortTransactions(next));
}

export async function deleteTransaction(uid, txId, mode) {
  if (mode === 'firebase' && isFirebaseConfigured && db) {
    const ref = doc(db, 'users', uid, 'transactions', txId);
    await deleteDoc(ref);
    return;
  }

  const key = `${PREVIEW_TX_PREFIX}${uid}`;
  const items = readJson(key, []);
  const next = items.filter((item) => item.id !== txId);
  writeJson(key, next);
  emitPreviewTx(uid, sortTransactions(next));
}

export async function restoreTransactions(uid, incomingList, restoreMode, storageMode) {
  if (storageMode === 'firebase' && isFirebaseConfigured && db) {
    const txCol = collection(db, 'users', uid, 'transactions');
    const ops = [];

    if (restoreMode === 'replace') {
      const existingSnap = await getDocs(txCol);
      existingSnap.docs.forEach((d) => {
        ops.push({ kind: 'delete', ref: d.ref });
      });
    }

    for (const item of incomingList) {
      const ref = item.id ? doc(db, 'users', uid, 'transactions', item.id) : doc(txCol);
      ops.push({
        kind: 'set',
        ref,
        data: {
          type: item.type,
          amount: Number(item.amount),
          category: item.category,
          date: item.date,
          note: item.note || '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
      });
    }

    // Firestore writeBatch limit is 500 ops; commit in safe chunks of 450
    const CHUNK_SIZE = 450;
    for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
      const batch = writeBatch(db);
      for (const op of ops.slice(i, i + CHUNK_SIZE)) {
        if (op.kind === 'delete') batch.delete(op.ref);
        else batch.set(op.ref, op.data);
      }
      await batch.commit();
    }
    return incomingList.length;
  }

  const key = `${PREVIEW_TX_PREFIX}${uid}`;
  const existing = restoreMode === 'replace' ? [] : readJson(key, []);
  const byId = new Map(existing.map((t) => [t.id, t]));
  const now = new Date().toISOString();

  for (const item of incomingList) {
    const id = item.id || `tx_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    byId.set(id, {
      id,
      type: item.type,
      amount: Number(item.amount),
      category: item.category,
      date: item.date,
      note: item.note || '',
      createdAt: item.createdAt || now,
      updatedAt: now,
    });
  }

  const merged = sortTransactions(Array.from(byId.values()));
  writeJson(key, merged);
  emitPreviewTx(uid, merged);
  return incomingList.length;
}
