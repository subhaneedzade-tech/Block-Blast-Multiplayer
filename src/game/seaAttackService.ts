import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from '../firebase';
import type { PlayerProfile } from './accountService';

export type VesselTier = 'boat' | 'boot' | 'ship';

export const BOOT_BREAK_DURATION_MS = 4 * 60 * 60 * 1000;
export const SHIP_SINK_DURATION_MS = 24 * 60 * 60 * 1000;

export interface PlayerArsenal {
  uid: string;
  boatCount: number;
  bootCount: number;
  shipCount: number;
}

export interface MenuAttackRecord {
  id: string;
  attackerId: string;
  attackerUsername: string;
  attackerDisplayName: string;
  targetId: string;
  targetUsername: string;
  vesselTier: VesselTier;
  createdAtMs: number;
  expiresAtMs: number;
  dismissed: boolean;
}

export class SeaAttackError extends Error {
  readonly code: 'NO_ITEM' | 'CANNOT_ATTACK_SELF' | 'UNKNOWN';
  constructor(code: 'NO_ITEM' | 'CANNOT_ATTACK_SELF' | 'UNKNOWN', message?: string) {
    super(message ?? code);
    this.code = code;
  }
}

export function formatRemainingDuration(ms: number): string {
  const safeMs = Math.max(0, ms);
  const totalSec = Math.ceil(safeMs / 1000);
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(hours)}:${pad(mins)}:${pad(secs)}`;
}

export function subscribeArsenal(
  uid: string,
  onData: (arsenal: PlayerArsenal) => void,
  onError?: (err: Error) => void
): () => void {
  const path = `arsenals/${uid}`;
  return onSnapshot(
    doc(db, 'arsenals', uid),
    (snap) => {
      if (!snap.exists()) {
        onData({ uid, boatCount: 0, bootCount: 0, shipCount: 0 });
        return;
      }
      const d = snap.data();
      onData({
        uid: String(d.uid ?? uid),
        boatCount: typeof d.boatCount === 'number' ? d.boatCount : 0,
        bootCount: typeof d.bootCount === 'number' ? d.bootCount : 0,
        shipCount: typeof d.shipCount === 'number' ? d.shipCount : 0,
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    }
  );
}

export async function collectVesselReward(
  uid: string,
  tier: VesselTier
): Promise<void> {
  const ref = doc(db, 'arsenals', uid);
  const path = `arsenals/${uid}`;
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) {
        tx.set(ref, {
          uid,
          boatCount: tier === 'boat' ? 1 : 0,
          bootCount: tier === 'boot' ? 1 : 0,
          shipCount: tier === 'ship' ? 1 : 0,
          updatedAt: serverTimestamp(),
        });
        return;
      }
      const d = snap.data();
      const boatCount = typeof d.boatCount === 'number' ? d.boatCount : 0;
      const bootCount = typeof d.bootCount === 'number' ? d.bootCount : 0;
      const shipCount = typeof d.shipCount === 'number' ? d.shipCount : 0;
      tx.update(ref, {
        boatCount: Math.min(999, boatCount + (tier === 'boat' ? 1 : 0)),
        bootCount: Math.min(999, bootCount + (tier === 'boot' ? 1 : 0)),
        shipCount: Math.min(999, shipCount + (tier === 'ship' ? 1 : 0)),
        updatedAt: serverTimestamp(),
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

function parseAttackDoc(id: string, d: Record<string, unknown>): MenuAttackRecord {
  const rawTier = d.vesselTier;
  const vesselTier: VesselTier =
    rawTier === 'ship' || rawTier === 'boot' ? rawTier : 'boat';
  return {
    id,
    attackerId: String(d.attackerId ?? ''),
    attackerUsername: String(d.attackerUsername ?? ''),
    attackerDisplayName: String(d.attackerDisplayName ?? d.attackerUsername ?? ''),
    targetId: String(d.targetId ?? ''),
    targetUsername: String(d.targetUsername ?? ''),
    vesselTier,
    createdAtMs: typeof d.createdAtMs === 'number' ? d.createdAtMs : 0,
    expiresAtMs: typeof d.expiresAtMs === 'number' ? d.expiresAtMs : 0,
    dismissed: Boolean(d.dismissed),
  };
}

export function subscribeMenuAttacks(
  uid: string,
  onData: (state: {
    incoming: MenuAttackRecord[];
    outgoing: MenuAttackRecord[];
  }) => void,
  onError?: (err: Error) => void
): () => void {
  let incomingList: MenuAttackRecord[] = [];
  let outgoingList: MenuAttackRecord[] = [];

  const emit = () => {
    onData({
      incoming: [...incomingList].sort((a, b) => b.createdAtMs - a.createdAtMs),
      outgoing: [...outgoingList].sort((a, b) => b.createdAtMs - a.createdAtMs),
    });
  };

  const qIn = query(
    collection(db, 'attacks'),
    where('targetId', '==', uid),
    limit(50)
  );
  const qOut = query(
    collection(db, 'attacks'),
    where('attackerId', '==', uid),
    limit(50)
  );

  const unsubIn = onSnapshot(
    qIn,
    (snap) => {
      incomingList = snap.docs.map((docSnap) =>
        parseAttackDoc(docSnap.id, docSnap.data() as Record<string, unknown>)
      );
      emit();
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'attacks');
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );

  const unsubOut = onSnapshot(
    qOut,
    (snap) => {
      outgoingList = snap.docs.map((docSnap) =>
        parseAttackDoc(docSnap.id, docSnap.data() as Record<string, unknown>)
      );
      emit();
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'attacks');
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );

  return () => {
    unsubIn();
    unsubOut();
  };
}

export async function launchMenuAttack(
  attacker: PlayerProfile,
  target: { uid: string; username: string },
  tier: VesselTier,
  currentArsenal: PlayerArsenal
): Promise<void> {
  if (!target.uid || target.uid === attacker.uid) {
    throw new SeaAttackError('CANNOT_ATTACK_SELF');
  }

  const available =
    tier === 'boat'
      ? currentArsenal.boatCount
      : tier === 'boot'
      ? currentArsenal.bootCount
      : currentArsenal.shipCount;
  if (available < 1) {
    throw new SeaAttackError('NO_ITEM');
  }

  const nowMs = Date.now();
  const expiresAtMs =
    tier === 'boat'
      ? 0
      : tier === 'boot'
      ? nowMs + BOOT_BREAK_DURATION_MS
      : nowMs + SHIP_SINK_DURATION_MS;

  const attackId = `atk_${nowMs}_${Math.random().toString(36).slice(2, 8)}`;
  const batch = writeBatch(db);

  batch.update(doc(db, 'arsenals', attacker.uid), {
    boatCount: currentArsenal.boatCount - (tier === 'boat' ? 1 : 0),
    bootCount: currentArsenal.bootCount - (tier === 'boot' ? 1 : 0),
    shipCount: currentArsenal.shipCount - (tier === 'ship' ? 1 : 0),
    updatedAt: serverTimestamp(),
  });

  const safeDisplayName = (attacker.displayName || attacker.username)
    .trim()
    .slice(0, 24);

  batch.set(doc(db, 'attacks', attackId), {
    attackerId: attacker.uid,
    attackerUsername: attacker.username,
    attackerDisplayName: safeDisplayName || attacker.username,
    targetId: target.uid,
    targetUsername: target.username,
    vesselTier: tier,
    createdAtMs: nowMs,
    expiresAtMs,
    dismissed: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `attacks/${attackId}`);
  }
}

export async function dismissBoatAttack(attackId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'attacks', attackId), {
      dismissed: true,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `attacks/${attackId}`);
  }
}
