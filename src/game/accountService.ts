import {
  createUserWithEmailAndPassword,
  deleteUser,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
} from '../firebase';

export const AVATAR_PRESETS = [
  'block',
  'crown',
  'rocket',
  'fish',
  'flame',
  'gem',
  'bolt',
  'star',
] as const;

export type AvatarPresetId = (typeof AVATAR_PRESETS)[number];

export const AVATAR_COLORS = [
  '#FFD22E',
  '#34D366',
  '#06D6FA',
  '#FF5A4E',
  '#A855F7',
  '#FB923C',
  '#38BDF8',
  '#F472B6',
] as const;

export interface PlayerProfile {
  uid: string;
  username: string;
  usernameLower: string;
  displayName: string;
  avatarId: string;
  avatarColor: string;
  avatarPhoto: string;
  bestScore: number;
}

export interface FriendshipRecord {
  id: string;
  participants: [string, string];
  requesterId: string;
  recipientId: string;
  requesterUsername: string;
  recipientUsername: string;
  status: 'pending' | 'accepted';
}

export type AccountErrorCode =
  | 'INVALID_USERNAME'
  | 'INVALID_DISPLAY_NAME'
  | 'PASSWORD_TOO_SHORT'
  | 'USERNAME_TAKEN'
  | 'INVALID_CREDENTIALS'
  | 'PASSWORD_PROVIDER_DISABLED'
  | 'POPUP_CLOSED'
  | 'USER_NOT_FOUND'
  | 'CANNOT_ADD_SELF'
  | 'ALREADY_FRIENDS'
  | 'REQUEST_ALREADY_EXISTS'
  | 'IMAGE_TOO_LARGE'
  | 'UNKNOWN_ERROR';

export class AccountServiceError extends Error {
  readonly code: AccountErrorCode;
  constructor(code: AccountErrorCode, message?: string) {
    super(message ?? code);
    this.code = code;
  }
}

const USERNAME_REGEX = /^[a-zA-Z0-9_]{3,20}$/;

export function normalizeUsername(
  raw: string
): { display: string; lower: string } | null {
  const cleaned = raw.trim().replace(/^@+/, '');
  if (!USERNAME_REGEX.test(cleaned)) return null;
  return {
    display: cleaned,
    lower: cleaned.toLowerCase(),
  };
}

function toSyntheticEmail(usernameLower: string): string {
  return `${usernameLower}@blokblast.app`;
}

function clampBestScore(score: number): number {
  if (!Number.isFinite(score) || score < 0) return 0;
  return Math.min(10_000_000, Math.round(score));
}

function mapFirebaseAuthCode(err: unknown): AccountErrorCode {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';
  switch (code) {
    case 'auth/email-already-in-use':
      return 'USERNAME_TAKEN';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'INVALID_CREDENTIALS';
    case 'auth/weak-password':
      return 'PASSWORD_TOO_SHORT';
    case 'auth/operation-not-allowed':
      return 'PASSWORD_PROVIDER_DISABLED';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'POPUP_CLOSED';
    default:
      return 'UNKNOWN_ERROR';
  }
}

function parseProfileDoc(
  uid: string,
  data: Record<string, unknown>
): PlayerProfile {
  const username = String(data.username ?? '');
  const usernameLower = String(data.usernameLower ?? username.toLowerCase());
  const rawDisplay =
    typeof data.displayName === 'string' && data.displayName.trim().length > 0
      ? data.displayName.trim().slice(0, 24)
      : username;
  const avatarId =
    typeof data.avatarId === 'string' && /^[a-z0-9_-]{1,32}$/.test(data.avatarId)
      ? data.avatarId
      : 'block';
  const avatarColor =
    typeof data.avatarColor === 'string' &&
    /^#[0-9A-Fa-f]{6}$/.test(data.avatarColor)
      ? data.avatarColor
      : '#FFD22E';
  const avatarPhoto =
    typeof data.avatarPhoto === 'string' && data.avatarPhoto.length <= 15000
      ? data.avatarPhoto
      : '';
  return {
    uid: String(data.uid ?? uid),
    username,
    usernameLower,
    displayName: rawDisplay,
    avatarId,
    avatarColor,
    avatarPhoto,
    bestScore: typeof data.bestScore === 'number' ? data.bestScore : 0,
  };
}

export async function fetchPlayerProfile(
  uid: string
): Promise<PlayerProfile | null> {
  const path = `profiles/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'profiles', uid));
    if (!snap.exists()) return null;
    const raw = snap.data() as Record<string, unknown>;
    const parsed = parseProfileDoc(uid, raw);

    // Backfill newly added profile fields on legacy docs owned by current user
    if (
      auth.currentUser?.uid === uid &&
      (typeof raw.displayName !== 'string' ||
        typeof raw.avatarId !== 'string' ||
        typeof raw.avatarColor !== 'string' ||
        typeof raw.avatarPhoto !== 'string')
    ) {
      await updateDoc(doc(db, 'profiles', uid), {
        displayName: parsed.displayName,
        avatarId: parsed.avatarId,
        avatarColor: parsed.avatarColor,
        avatarPhoto: parsed.avatarPhoto,
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }

    return parsed;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

async function createAccountDocuments(
  uid: string,
  usernameDisplay: string,
  usernameLower: string,
  authProvider: 'password' | 'google',
  initialBestScore: number
): Promise<PlayerProfile> {
  const safeScore = clampBestScore(initialBestScore);
  const avatarId = 'block';
  const avatarColor = '#FFD22E';
  const avatarPhoto = '';

  const batch = writeBatch(db);
  batch.set(doc(db, 'usernames', usernameLower), {
    uid,
    username: usernameDisplay,
    createdAt: serverTimestamp(),
  });
  batch.set(doc(db, 'profiles', uid), {
    uid,
    username: usernameDisplay,
    usernameLower,
    displayName: usernameDisplay,
    avatarId,
    avatarColor,
    avatarPhoto,
    bestScore: safeScore,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'users', uid), {
    uid,
    username: usernameDisplay,
    authProvider,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `profiles/${uid}`);
  }

  return {
    uid,
    username: usernameDisplay,
    usernameLower,
    displayName: usernameDisplay,
    avatarId,
    avatarColor,
    avatarPhoto,
    bestScore: safeScore,
  };
}

export async function registerWithUsernamePassword(
  usernameRaw: string,
  password: string,
  initialBestScore = 0
): Promise<PlayerProfile> {
  const parsed = normalizeUsername(usernameRaw);
  if (!parsed) {
    throw new AccountServiceError('INVALID_USERNAME');
  }
  if (password.length < 6) {
    throw new AccountServiceError('PASSWORD_TOO_SHORT');
  }

  let createdUser = null;
  try {
    const cred = await createUserWithEmailAndPassword(
      auth,
      toSyntheticEmail(parsed.lower),
      password
    );
    createdUser = cred.user;
  } catch (err) {
    throw new AccountServiceError(mapFirebaseAuthCode(err));
  }

  let claimExists = false;
  try {
    const claimSnap = await getDoc(doc(db, 'usernames', parsed.lower));
    claimExists = claimSnap.exists();
  } catch (err) {
    await deleteUser(createdUser).catch(() => {});
    handleFirestoreError(err, OperationType.GET, `usernames/${parsed.lower}`);
  }

  if (claimExists) {
    await deleteUser(createdUser).catch(() => {});
    throw new AccountServiceError('USERNAME_TAKEN');
  }

  try {
    return await createAccountDocuments(
      createdUser.uid,
      parsed.display,
      parsed.lower,
      'password',
      initialBestScore
    );
  } catch (err) {
    await deleteUser(createdUser).catch(() => {});
    throw err;
  }
}

export async function loginWithUsernamePassword(
  usernameRaw: string,
  password: string
): Promise<{ profile: PlayerProfile | null; needsUsername: boolean }> {
  const parsed = normalizeUsername(usernameRaw);
  if (!parsed) {
    throw new AccountServiceError('INVALID_USERNAME');
  }
  if (!password) {
    throw new AccountServiceError('PASSWORD_TOO_SHORT');
  }

  let uid = '';
  try {
    const cred = await signInWithEmailAndPassword(
      auth,
      toSyntheticEmail(parsed.lower),
      password
    );
    uid = cred.user.uid;
  } catch (err) {
    throw new AccountServiceError(mapFirebaseAuthCode(err));
  }

  const profile = await fetchPlayerProfile(uid);
  return { profile, needsUsername: !profile };
}

export async function loginWithGoogle(): Promise<{
  profile: PlayerProfile | null;
  needsUsername: boolean;
}> {
  let uid = '';
  try {
    const cred = await signInWithPopup(auth, googleProvider);
    uid = cred.user.uid;
  } catch (err) {
    throw new AccountServiceError(mapFirebaseAuthCode(err));
  }

  const profile = await fetchPlayerProfile(uid);
  return { profile, needsUsername: !profile };
}

export async function claimUsernameForCurrentUser(
  usernameRaw: string,
  initialBestScore = 0
): Promise<PlayerProfile> {
  const user = auth.currentUser;
  if (!user) {
    throw new AccountServiceError('UNKNOWN_ERROR');
  }
  const parsed = normalizeUsername(usernameRaw);
  if (!parsed) {
    throw new AccountServiceError('INVALID_USERNAME');
  }

  try {
    const claimSnap = await getDoc(doc(db, 'usernames', parsed.lower));
    if (claimSnap.exists()) {
      throw new AccountServiceError('USERNAME_TAKEN');
    }
  } catch (err) {
    if (err instanceof AccountServiceError) throw err;
    handleFirestoreError(err, OperationType.GET, `usernames/${parsed.lower}`);
  }

  const isPasswordProvider = user.providerData.some(
    (p) => p.providerId === 'password'
  );
  return createAccountDocuments(
    user.uid,
    parsed.display,
    parsed.lower,
    isPasswordProvider ? 'password' : 'google',
    initialBestScore
  );
}

export async function updatePlayerProfile(
  uid: string,
  updates: {
    displayName: string;
    avatarId: string;
    avatarColor: string;
    avatarPhoto: string;
  }
): Promise<Partial<PlayerProfile>> {
  const cleanName = updates.displayName.trim().slice(0, 24);
  if (cleanName.length < 1) {
    throw new AccountServiceError('INVALID_DISPLAY_NAME');
  }
  const cleanAvatarId = /^[a-z0-9_-]{1,32}$/.test(updates.avatarId)
    ? updates.avatarId
    : 'block';
  const cleanColor = /^#[0-9A-Fa-f]{6}$/.test(updates.avatarColor)
    ? updates.avatarColor
    : '#FFD22E';
  const cleanPhoto = updates.avatarPhoto;
  if (
    cleanPhoto.length > 15000 ||
    (cleanPhoto !== '' &&
      !/^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(cleanPhoto))
  ) {
    throw new AccountServiceError('IMAGE_TOO_LARGE');
  }

  const path = `profiles/${uid}`;
  try {
    await updateDoc(doc(db, 'profiles', uid), {
      displayName: cleanName,
      avatarId: cleanAvatarId,
      avatarColor: cleanColor,
      avatarPhoto: cleanPhoto,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }

  return {
    displayName: cleanName,
    avatarId: cleanAvatarId,
    avatarColor: cleanColor,
    avatarPhoto: cleanPhoto,
  };
}

export async function compressProfileImage(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Invalid image'));
    el.src = dataUrl;
  });

  const sizes = [88, 72, 56];
  const qualities = [0.76, 0.58, 0.42];
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  const srcSide = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
  const sx = Math.max(0, Math.floor(((img.naturalWidth || img.width) - srcSide) / 2));
  const sy = Math.max(0, Math.floor(((img.naturalHeight || img.height) - srcSide) / 2));

  for (const dim of sizes) {
    canvas.width = dim;
    canvas.height = dim;
    ctx.clearRect(0, 0, dim, dim);
    ctx.drawImage(img, sx, sy, srcSide, srcSide, 0, 0, dim, dim);
    for (const q of qualities) {
      const webp = canvas.toDataURL('image/webp', q);
      if (webp.startsWith('data:image/webp;base64,') && webp.length <= 14000) {
        return webp;
      }
      const jpeg = canvas.toDataURL('image/jpeg', q);
      if (jpeg.startsWith('data:image/jpeg;base64,') && jpeg.length <= 14000) {
        return jpeg;
      }
    }
  }

  throw new AccountServiceError('IMAGE_TOO_LARGE');
}

export async function logoutAccount(): Promise<void> {
  await signOut(auth);
}

export async function syncCloudBestScore(
  uid: string,
  bestScore: number
): Promise<void> {
  const safeScore = clampBestScore(bestScore);
  const path = `profiles/${uid}`;
  try {
    await updateDoc(doc(db, 'profiles', uid), {
      bestScore: safeScore,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function lookupProfileByUsername(
  usernameRaw: string
): Promise<PlayerProfile | null> {
  const parsed = normalizeUsername(usernameRaw);
  if (!parsed) return null;

  try {
    const claimSnap = await getDoc(doc(db, 'usernames', parsed.lower));
    if (!claimSnap.exists()) return null;
    const targetUid = String(claimSnap.data().uid ?? '');
    if (!targetUid) return null;
    return await fetchPlayerProfile(targetUid);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `usernames/${parsed.lower}`);
  }
}

export function subscribeFriendships(
  uid: string,
  onData: (items: FriendshipRecord[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = 'friendships';
  const q = query(
    collection(db, path),
    where('participants', 'array-contains', uid),
    limit(100)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: FriendshipRecord[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        const parts = Array.isArray(d.participants)
          ? ([String(d.participants[0] ?? ''), String(d.participants[1] ?? '')] as [
              string,
              string,
            ])
          : (['', ''] as [string, string]);
        return {
          id: docSnap.id,
          participants: parts,
          requesterId: String(d.requesterId ?? ''),
          recipientId: String(d.recipientId ?? ''),
          requesterUsername: String(d.requesterUsername ?? ''),
          recipientUsername: String(d.recipientUsername ?? ''),
          status: d.status === 'accepted' ? 'accepted' : 'pending',
        };
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    }
  );
}

export async function sendFriendRequestToProfile(
  myProfile: PlayerProfile,
  targetProfile: PlayerProfile
): Promise<void> {
  if (!targetProfile.uid || targetProfile.uid === myProfile.uid) {
    throw new AccountServiceError('CANNOT_ADD_SELF');
  }

  const participants: [string, string] =
    myProfile.uid < targetProfile.uid
      ? [myProfile.uid, targetProfile.uid]
      : [targetProfile.uid, myProfile.uid];
  const pairId = `${participants[0]}_${participants[1]}`;

  try {
    const existingSnap = await getDoc(doc(db, 'friendships', pairId));
    if (existingSnap.exists()) {
      const st = existingSnap.data().status;
      if (st === 'accepted') {
        throw new AccountServiceError('ALREADY_FRIENDS');
      }
      throw new AccountServiceError('REQUEST_ALREADY_EXISTS');
    }
  } catch (err) {
    if (err instanceof AccountServiceError) throw err;
    handleFirestoreError(err, OperationType.GET, `friendships/${pairId}`);
  }

  try {
    await setDoc(doc(db, 'friendships', pairId), {
      participants,
      requesterId: myProfile.uid,
      recipientId: targetProfile.uid,
      requesterUsername: myProfile.username,
      recipientUsername: targetProfile.username,
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `friendships/${pairId}`);
  }
}

export async function sendFriendRequestByUsername(
  myProfile: PlayerProfile,
  targetUsernameRaw: string
): Promise<void> {
  const parsed = normalizeUsername(targetUsernameRaw);
  if (!parsed) {
    throw new AccountServiceError('INVALID_USERNAME');
  }
  if (parsed.lower === myProfile.usernameLower) {
    throw new AccountServiceError('CANNOT_ADD_SELF');
  }

  const targetProfile = await lookupProfileByUsername(parsed.lower);
  if (!targetProfile) {
    throw new AccountServiceError('USER_NOT_FOUND');
  }

  await sendFriendRequestToProfile(myProfile, targetProfile);
}

export async function acceptFriendRequest(pairId: string): Promise<void> {
  const path = `friendships/${pairId}`;
  try {
    await updateDoc(doc(db, 'friendships', pairId), {
      status: 'accepted',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function removeFriendship(pairId: string): Promise<void> {
  const path = `friendships/${pairId}`;
  try {
    await deleteDoc(doc(db, 'friendships', pairId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
