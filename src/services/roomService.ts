import {
  get,
  onDisconnect,
  onValue,
  ref,
  remove,
  set,
  update,
} from 'firebase/database';
import { database, isFirebaseConfigured } from '../lib/firebase';
import { WordSource } from './wikipediaService';

export type OnlineGameType = 'who-am-i' | 'impostor';
export type RoomStatus = 'lobby' | 'loading' | 'playing' | 'reveal';

export interface RoomPlayer {
  id: string;
  name: string;
  isHost: boolean;
  joinedAt: number;
  online?: boolean;
}

export interface WhoAmIRoundData {
  category: string;
  categoryEmoji: string;
  wordSource: WordSource;
  startingPlayerId: string;
  startedAt: number;
  durationSeconds: number;
  assignments: Record<string, string>;
}

export interface ImpostorRoundData {
  categoryName: string;
  wordSource: WordSource;
  secretWord: string;
  impostorIds: string[];
  startingPlayerId: string;
  startedAt: number;
  durationSeconds: number;
}

export interface OnlineRoom {
  code: string;
  gameType: OnlineGameType;
  hostId: string;
  status: RoomStatus;
  createdAt: number;
  players: Record<string, RoomPlayer>;
  round?: WhoAmIRoundData | null;
  impostorRound?: ImpostorRoundData | null;
}

const PLAYER_ID_KEY = 'party_player_id';
const PLAYER_NAME_KEY = 'party_player_name';
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function getOrCreatePlayerId(): string {
  const existing = localStorage.getItem(PLAYER_ID_KEY);
  if (existing) return existing;

  const generated =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `p_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  localStorage.setItem(PLAYER_ID_KEY, generated);
  return generated;
}

export function getSavedPlayerName(): string {
  return localStorage.getItem(PLAYER_NAME_KEY) || '';
}

export function savePlayerName(name: string): void {
  localStorage.setItem(PLAYER_NAME_KEY, sanitizePlayerName(name));
}

export function sanitizeRoomCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
}

export function sanitizePlayerName(raw: string): string {
  return raw.trim().slice(0, 24);
}

export function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return code;
}

function assertDatabase() {
  if (!isFirebaseConfigured || !database) {
    throw new Error('Firebase não configurado. Verifique as variáveis VITE_FIREBASE_* no arquivo .env.');
  }
  return database;
}

export async function createRoom(
  gameType: OnlineGameType,
  rawPlayerName: string
): Promise<{ code: string; playerId: string }> {
  const db = assertDatabase();
  const playerName = sanitizePlayerName(rawPlayerName);
  if (!playerName) {
    throw new Error('Digite seu nome para criar uma sala.');
  }

  const playerId = getOrCreatePlayerId();
  savePlayerName(playerName);

  let code = '';
  for (let attempt = 0; attempt < 5; attempt++) {
    const candidate = generateRoomCode();
    const snapshot = await get(ref(db, `rooms/${candidate}`));
    if (!snapshot.exists()) {
      code = candidate;
      break;
    }
  }

  if (!code) {
    throw new Error('Não foi possível gerar um código de sala livre. Tente novamente.');
  }

  const now = Date.now();
  const room: OnlineRoom = {
    code,
    gameType,
    hostId: playerId,
    status: 'lobby',
    createdAt: now,
    players: {
      [playerId]: {
        id: playerId,
        name: playerName,
        isHost: true,
        joinedAt: now,
        online: true,
      },
    },
    round: null,
    impostorRound: null,
  };

  await set(ref(db, `rooms/${code}`), room);
  onDisconnect(ref(db, `rooms/${code}/players/${playerId}/online`)).set(false);

  return { code, playerId };
}

export async function joinRoom(
  rawCode: string,
  rawPlayerName: string,
  expectedGameType: OnlineGameType
): Promise<{ code: string; playerId: string }> {
  const db = assertDatabase();
  const code = sanitizeRoomCode(rawCode);
  const playerName = sanitizePlayerName(rawPlayerName);

  if (code.length !== 4) {
    throw new Error('Digite o código completo de 4 caracteres da sala.');
  }
  if (!playerName) {
    throw new Error('Digite seu nome para entrar na sala.');
  }

  const snapshot = await get(ref(db, `rooms/${code}`));
  if (!snapshot.exists()) {
    throw new Error(`Sala "${code}" não encontrada.`);
  }

  const room = snapshot.val() as OnlineRoom;
  if (room.gameType !== expectedGameType) {
    throw new Error(`A sala "${code}" pertence a outro jogo.`);
  }

  const playerId = getOrCreatePlayerId();
  savePlayerName(playerName);

  const existingPlayer = room.players?.[playerId];
  if (existingPlayer) {
    // Reconexão permitida em qualquer status
    await update(ref(db, `rooms/${code}/players/${playerId}`), {
      name: playerName,
      online: true,
    });
    return { code, playerId };
  }

  if (room.status !== 'lobby') {
    throw new Error('A partida já começou. Aguarde a próxima rodada.');
  }

  const newPlayer: RoomPlayer = {
    id: playerId,
    name: playerName,
    isHost: false,
    joinedAt: Date.now(),
    online: true,
  };

  await set(ref(db, `rooms/${code}/players/${playerId}`), newPlayer);
  return { code, playerId };
}

export function subscribeRoom(
  code: string,
  playerId: string,
  onRoomChange: (room: OnlineRoom | null) => void
): () => void {
  const db = database;
  if (!db) {
    onRoomChange(null);
    return () => {};
  }

  const roomRef = ref(db, `rooms/${code}`);
  const onlineRef = ref(db, `rooms/${code}/players/${playerId}/online`);

  const unsubscribe = onValue(roomRef, (snapshot) => {
    if (!snapshot.exists()) {
      onRoomChange(null);
      return;
    }

    const room = snapshot.val() as OnlineRoom;
    onRoomChange(room);

    // Mantém presença ativa se o jogador ainda pertence à sala
    if (room.players?.[playerId]) {
      set(onlineRef, true).catch(() => {});
      onDisconnect(onlineRef).set(false).catch(() => {});
    }
  });

  return () => {
    unsubscribe();
    set(onlineRef, false).catch(() => {});
  };
}

export async function leaveRoom(code: string, playerId: string): Promise<void> {
  const db = database;
  if (!db) return;

  const roomRef = ref(db, `rooms/${code}`);
  const snapshot = await get(roomRef);
  if (!snapshot.exists()) return;

  const room = snapshot.val() as OnlineRoom;
  if (!room.players?.[playerId]) return;

  if (room.status !== 'lobby') {
    await set(ref(db, `rooms/${code}/players/${playerId}/online`), false);
    return;
  }

  const remainingPlayers = Object.values(room.players)
    .filter((p) => p.id !== playerId)
    .sort((a, b) => a.joinedAt - b.joinedAt);

  if (remainingPlayers.length === 0) {
    await remove(roomRef);
    return;
  }

  await remove(ref(db, `rooms/${code}/players/${playerId}`));

  if (room.hostId === playerId) {
    const nextHost = remainingPlayers[0];
    await update(roomRef, {
      hostId: nextHost.id,
      [`players/${nextHost.id}/isHost`]: true,
    });
  }
}

export async function updateRoom(
  code: string,
  updates: Record<string, unknown>
): Promise<void> {
  const db = assertDatabase();
  await update(ref(db, `rooms/${code}`), updates);
}
