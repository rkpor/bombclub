import Peer, { DataConnection } from 'peerjs';
import { CardId, EmoteId, MapId, OnlineOpponentInfo } from './types';
import { getLeagueForTrophies } from './profile';

export type OnlineConnStatus =
  | 'idle'
  | 'creating'
  | 'waiting'
  | 'connecting'
  | 'connected'
  | 'error'
  | 'disconnected';

export interface OnlineUnitSnap {
  id: string;
  cardId: CardId;
  team: 'player' | 'enemy';
  x: number;
  y: number;
  z: number;
  rot: number;
  hp: number;
  maxHp: number;
  fz: boolean; // frozen
  rg: boolean; // raged
  drop: boolean; // parachute dropping
}

export interface OnlineTowerSnap {
  kind: 'guard_left' | 'guard_right' | 'citadel';
  team: 'player' | 'enemy';
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  active: boolean;
}

export interface OnlineProjSnap {
  id: string;
  type: string;
  x: number;
  y: number;
  z: number;
}

export interface OnlineFxEvent {
  kind: 'boom_small' | 'boom_med' | 'boom_mega' | 'heal' | 'deploy' | 'laser' | 'zap' | 'freeze';
  x: number;
  z: number;
  tx?: number;
  ty?: number;
  tz?: number;
  color?: number;
}

export interface OnlineSnapshot {
  timeRemaining: number;
  isOvertime: boolean;
  isDoubleEnergy: boolean;
  units: OnlineUnitSnap[];
  towers: OnlineTowerSnap[];
  projectiles: OnlineProjSnap[];
  fx?: OnlineFxEvent[];
}

type NetPacket =
  | { type: 'hello'; name: string; trophies: number; role: 'host' | 'guest'; mapId: MapId; senderId: string }
  | { type: 'deploy'; cardId: CardId; x: number; z: number; level: number; senderId: string }
  | { type: 'snapshot'; payload: OnlineSnapshot; senderId: string }
  | { type: 'outcome'; result: 'victory' | 'defeat' | 'draw'; senderId: string }
  | { type: 'emote'; emote: EmoteId; senderId: string }
  | { type: 'rematch'; senderId: string }
  | { type: 'ping'; ts: number; senderId: string }
  | { type: 'pong'; ts: number; senderId: string }
  | { type: 'leave'; senderId: string };

export interface OnlineCallbacks {
  onStatusChange: (status: OnlineConnStatus, roomCode: string, message?: string) => void;
  onPeerConnected: (opponent: OnlineOpponentInfo, isHost: boolean, mapId: MapId) => void;
  onRemoteDeploy: (cardId: CardId, x: number, z: number, level: number) => void;
  onRemoteEmote: (emote: EmoteId) => void;
  onSnapshot: (payload: OnlineSnapshot) => void;
  onOutcome: (hostResult: 'victory' | 'defeat' | 'draw') => void;
  onRemoteRematch: () => void;
  onPingUpdate: (pingMs: number) => void;
  onPeerDisconnected: () => void;
}

const PEER_PREFIX = 'bombclub-br-';

// Reliable STUN configuration for cross-network & mobile data WebRTC connections!
const PEER_CONFIG = {
  config: {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun2.l.google.com:19302' },
      { urls: 'stun:stun.cloudflare.com:3478' },
      // TURN relay for mobile/CGNAT networks where direct P2P fails
      { urls: 'turn:openrelay.metered.ca:80', username: 'openrelayproject', credential: 'openrelayproject' },
      { urls: 'turn:openrelay.metered.ca:443', username: 'openrelayproject', credential: 'openrelayproject' },
      { urls: 'turn:openrelay.metered.ca:443?transport=tcp', username: 'openrelayproject', credential: 'openrelayproject' },
    ],
  },
  debug: 0,
};

function generateRoomCode(): string {
  return `BC-${Math.floor(1000 + Math.random() * 9000)}`;
}

function normalizeCode(input: string): string {
  const cleaned = input.replace(/[^0-9A-Za-z]/g, '').toUpperCase();
  if (cleaned.startsWith('BC') && cleaned.length >= 6) {
    return `BC-${cleaned.slice(2, 6)}`;
  }
  const onlyNums = cleaned.replace(/\D/g, '');
  return `BC-${onlyNums.slice(-4).padStart(4, '0')}`;
}

export class OnlineSessionManager {
  private peer: Peer | null = null;
  private conn: DataConnection | null = null;
  private bc: BroadcastChannel | null = null;
  private transport: 'none' | 'webrtc' | 'broadcast' = 'none';

  private clientId = `c_${Math.random().toString(36).slice(2, 9)}`;
  private roomCode = '';
  private isHost = false;
  private status: OnlineConnStatus = 'idle';
  private localName = 'فرمانده_BC';
  private localTrophies = 1080;
  private localMapId: MapId = 'normal';

  private pingInterval: number | null = null;
  private joinTimeout: number | null = null;
  private bcRetryInterval: number | null = null;
  private peerConnected = false;
  private destroyedOrLeft = false;

  private cb: OnlineCallbacks;

  constructor(callbacks: OnlineCallbacks) {
    this.cb = callbacks;
  }

  public getIsHost(): boolean {
    return this.isHost;
  }

  public getRoomCode(): string {
    return this.roomCode;
  }

  public isConnected(): boolean {
    return this.status === 'connected' && this.peerConnected;
  }

  public setLocalMap(mapId: MapId) {
    this.localMapId = mapId;
  }

  private setStatus(status: OnlineConnStatus, message?: string) {
    this.status = status;
    this.cb.onStatusChange(status, this.roomCode, message);
  }

  private setupBroadcastChannel(cleanId: string) {
    if (typeof BroadcastChannel === 'undefined') return;
    this.bc = new BroadcastChannel(cleanId);
    this.bc.onmessage = (ev) => {
      const pkt = ev.data as NetPacket;
      if (!pkt || pkt.senderId === this.clientId || this.destroyedOrLeft) return;
      if (this.transport === 'none') {
        this.transport = 'broadcast';
      }
      if (this.transport === 'broadcast') {
        this.handlePacket(pkt);
      }
    };
  }

  private startBcHelloRetry(role: 'host' | 'guest') {
    this.stopBcRetry();
    if (!this.bc) return;
    const sendHello = () => {
      if (this.peerConnected || this.transport === 'webrtc' || !this.bc) {
        this.stopBcRetry();
        return;
      }
      this.bc.postMessage({
        type: 'hello',
        name: this.localName,
        trophies: this.localTrophies,
        role,
        mapId: this.localMapId,
        senderId: this.clientId,
      } satisfies NetPacket);
    };
    sendHello();
    this.bcRetryInterval = window.setInterval(sendHello, 900);
  }

  private stopBcRetry() {
    if (this.bcRetryInterval !== null) {
      window.clearInterval(this.bcRetryInterval);
      this.bcRetryInterval = null;
    }
  }

  public createRoom(playerName: string, trophies: number, mapId: MapId, fixedCode?: string) {
    this.disconnect();
    this.localName = playerName;
    this.localTrophies = trophies;
    this.localMapId = mapId;
    this.isHost = true;
    this.destroyedOrLeft = false;
    this.peerConnected = false;
    this.roomCode = fixedCode ? normalizeCode(fixedCode) : generateRoomCode();

    const cleanId = PEER_PREFIX + this.roomCode.replace('BC-', '');
    this.setStatus('creating');
    this.setupBroadcastChannel(cleanId);
    this.startBcHelloRetry('host');
    this.startRelay(this.roomCode);

    this.initHostPeer(cleanId, false);
  }

  private initHostPeer(cleanId: string, isRetry: boolean) {
    try {
      const peer = new Peer(cleanId, PEER_CONFIG);
      this.peer = peer;

      peer.on('open', () => {
        if (this.status === 'creating' || this.status === 'idle') {
          this.setStatus('waiting');
        }
      });

      peer.on('connection', (connection) => {
        if (this.peerConnected || this.destroyedOrLeft) {
          try {
            connection.close();
          } catch {
            // ignore
          }
          return;
        }
        this.conn = connection;
        this.transport = 'webrtc';
        this.bindWebRtcConn(connection);
      });

      peer.on('error', (err: unknown) => {
        const type = (err as { type?: string })?.type ?? '';
        if (type === 'unavailable-id' && !isRetry) {
          // Rare room-code collision on shared broker -> pick a fresh code and retry cleanly!
          try {
            peer.destroy();
          } catch {
            // ignore
          }
          this.roomCode = generateRoomCode();
          const newCleanId = PEER_PREFIX + this.roomCode.replace('BC-', '');
          this.cb.onStatusChange(this.status, this.roomCode);
          this.setupBroadcastChannel(newCleanId);
          this.startBcHelloRetry('host');
          this.setStatus('creating');
          this.initHostPeer(newCleanId, true);
          return;
        }

        // If broker network fails, BroadcastChannel (same-browser 2-tab rooms) still works!
        if (!this.peerConnected) {
          this.setStatus('waiting', 'local_ready');
        }
      });
    } catch {
      this.setStatus('waiting', 'local_ready');
    }
  }

  public joinRoom(rawCode: string, playerName: string, trophies: number) {
    this.disconnect();
    this.localName = playerName;
    this.localTrophies = trophies;
    this.localMapId = this.localMapId || 'normal';
    this.isHost = false;
    this.destroyedOrLeft = false;
    this.peerConnected = false;
    this.roomCode = normalizeCode(rawCode);

    const cleanId = PEER_PREFIX + this.roomCode.replace('BC-', '');
    this.setStatus('connecting');

    // Clear timeout once connected, retry over full 15s window for mobile 4G NAT negotiation
    this.joinTimeout = window.setTimeout(() => {
      if (!this.peerConnected && this.status === 'connecting') {
        this.setStatus('error', 'room_not_found');
      }
    }, 30000);

    // 1. Same-browser instant BroadcastChannel connection (with periodic re-hello for reliability!)
    this.setupBroadcastChannel(cleanId);
    this.startBcHelloRetry('guest');
    this.startRelay(this.roomCode);

    // 2. Cross-device Internet connection via WebRTC P2P
    try {
      const peer = new Peer(undefined as unknown as string, PEER_CONFIG);
      this.peer = peer;

      peer.on('open', () => {
        if (this.peerConnected || this.destroyedOrLeft) return;
        try {
          const connection = peer.connect(cleanId, { reliable: true });
          this.conn = connection;
          this.bindWebRtcConn(connection);
        } catch {
          // handled by error/timeout handlers
        }
      });

      peer.on('error', (err: unknown) => {
        const type = (err as { type?: string })?.type ?? '';
        if (this.peerConnected || this.destroyedOrLeft) return;
        if (type === 'peer-unavailable') {
          if (this.joinTimeout !== null) {
            window.clearTimeout(this.joinTimeout);
            this.joinTimeout = null;
          }
          this.setStatus('error', 'room_not_found');
        } else if (type === 'network' || type === 'server-error' || type === 'socket-error') {
          // Keep BroadcastChannel alive (local tabs still connect), show friendly hint only if BC also fails later
          if (this.transport === 'broadcast') return;
        }
      });
    } catch {
      // BroadcastChannel fallback still active
    }
  }

  private bindWebRtcConn(connection: DataConnection) {
    connection.on('open', () => {
      if (this.destroyedOrLeft) return;
      if (this.peerConnected && this.transport === 'broadcast') {
        try {
          connection.close();
        } catch {
          // ignore
        }
        return;
      }
      this.transport = 'webrtc';
      this.sendPacket({
        type: 'hello',
        name: this.localName,
        trophies: this.localTrophies,
        role: this.isHost ? 'host' : 'guest',
        mapId: this.localMapId,
        senderId: this.clientId,
      });
    });

    connection.on('data', (data) => {
      if (this.destroyedOrLeft) return;
      const pkt = data as NetPacket;
      if (pkt && pkt.senderId !== this.clientId) {
        this.handlePacket(pkt);
      }
    });

    connection.on('close', () => {
      if (this.peerConnected && this.transport === 'webrtc' && !this.destroyedOrLeft) {
        this.peerConnected = false;
        this.setStatus('disconnected');
        this.cb.onPeerDisconnected();
      }
    });

    connection.on('error', () => {
      if (!this.peerConnected && this.status === 'connecting' && this.transport !== 'broadcast') {
        this.setStatus('error', 'connection_failed');
      }
    });
  }

  private handlePacket(pkt: NetPacket) {
    switch (pkt.type) {
      case 'hello': {
        // Reply immediately with our hello so both sides exchange names
        this.sendPacket({
          type: 'hello',
          name: this.localName,
          trophies: this.localTrophies,
          role: this.isHost ? 'host' : 'guest',
          mapId: this.localMapId,
          senderId: this.clientId,
        });
        if (!this.peerConnected) {
          if (this.joinTimeout !== null) {
            window.clearTimeout(this.joinTimeout);
            this.joinTimeout = null;
          }
          this.stopBcRetry();
          this.peerConnected = true;
          this.setStatus('connected');
          const matchMap: MapId = this.isHost ? this.localMapId : pkt.mapId ?? 'normal';
          const league = getLeagueForTrophies(pkt.trophies);
          const opp: OnlineOpponentInfo = {
            name: pkt.name,
            clan: 'bombClub 1v1',
            trophies: pkt.trophies,
            leagueFa: league.nameFa,
            leagueEn: league.nameEn,
            pingMs: this.transport === 'broadcast' ? 6 : 38,
            isRealPlayer: true,
            roomCode: this.roomCode,
          };
          this.startPingHeartbeat();
          this.cb.onPeerConnected(opp, this.isHost, matchMap);
        }
        break;
      }
      case 'deploy':
        if (this.peerConnected) {
          this.cb.onRemoteDeploy(pkt.cardId, pkt.x, pkt.z, pkt.level ?? 1);
        }
        break;
      case 'snapshot':
        if (!this.isHost) {
          this.cb.onSnapshot(pkt.payload);
        }
        break;
      case 'outcome':
        if (!this.isHost) {
          this.cb.onOutcome(pkt.result);
        }
        break;
      case 'emote':
        this.cb.onRemoteEmote(pkt.emote);
        break;
      case 'rematch':
        if (this.peerConnected) {
          this.cb.onRemoteRematch();
        }
        break;
      case 'ping':
        this.sendPacket({ type: 'pong', ts: pkt.ts, senderId: this.clientId });
        break;
      case 'pong': {
        const rtt = Math.max(4, Math.min(999, Math.round(performance.now() - pkt.ts)));
        this.cb.onPingUpdate(rtt);
        break;
      }
      case 'leave':
        if (this.peerConnected && !this.destroyedOrLeft) {
          this.peerConnected = false;
          this.setStatus('disconnected');
          this.cb.onPeerDisconnected();
        }
        break;
      default:
        break;
    }
  }

  private startPingHeartbeat() {
    if (this.pingInterval !== null) window.clearInterval(this.pingInterval);
    this.pingInterval = window.setInterval(() => {
      if (!this.peerConnected) return;
      this.sendPacket({ type: 'ping', ts: performance.now(), senderId: this.clientId });
    }, 2000);
  }

  private sendPacket(pkt: NetPacket) {
    if (pkt.type === 'snapshot' && !(this.conn && this.conn.open)) {
      const t = Date.now();
      if (t - this.lastRelaySnap < 300) return;
      this.lastRelaySnap = t;
    }
    if (this.transport === 'webrtc' && this.conn && this.conn.open) {
      try {
        this.conn.send(pkt);
      } catch {
        // ignore send failures on closed sockets
      }
    } else {
      this.sendRelay(pkt);
      if (this.bc) {
        try { this.bc.postMessage(pkt); } catch { /* ignore */ }
      }
    }
  }

  public sendDeploy(cardId: CardId, x: number, z: number, level = 1) {
    if (!this.peerConnected) return;
    this.sendPacket({ type: 'deploy', cardId, x, z, level, senderId: this.clientId });
  }

  public sendSnapshot(payload: OnlineSnapshot) {
    if (!this.peerConnected || !this.isHost) return;
    this.sendPacket({ type: 'snapshot', payload, senderId: this.clientId });
  }

  public sendOutcome(result: 'victory' | 'defeat' | 'draw') {
    if (!this.peerConnected || !this.isHost) return;
    this.sendPacket({ type: 'outcome', result, senderId: this.clientId });
  }

  public sendEmote(emote: EmoteId) {
    if (!this.peerConnected) return;
    this.sendPacket({ type: 'emote', emote, senderId: this.clientId });
  }

  public sendRematch() {
    if (!this.peerConnected) return;
    this.sendPacket({ type: 'rematch', senderId: this.clientId });
  }


  private queueTimer: number | null = null;
  private relayTimer: number | null = null;
  private relaySeq = 0;
  private lastRelaySnap = 0;
  private startRelay(code: string) {
    this.stopRelay();
    this.relaySeq = 0;
    const poll = async () => {
      if (this.destroyedOrLeft) return;
      try {
        const r = await fetch('/api/royale/relay/' + encodeURIComponent(code) + '?after=' + this.relaySeq, { headers: this.apiHeaders() });
        const j = await r.json();
        if (typeof j?.next === 'number') this.relaySeq = j.next;
        for (const pkt of j?.packets || []) {
          if (pkt && pkt.senderId !== this.clientId) {
            if (this.transport === 'none') this.transport = 'broadcast';
            this.handlePacket(pkt as NetPacket);
          }
        }
      } catch { /* retry */ }
      if (!this.destroyedOrLeft) this.relayTimer = window.setTimeout(poll, 250);
    };
    this.relayTimer = window.setTimeout(poll, 300);
    // hello via relay too
    this.sendRelay({ type: 'hello', name: this.localName, trophies: this.localTrophies, role: this.isHost ? 'host' : 'guest', mapId: this.localMapId, senderId: this.clientId });
  }
  private stopRelay() {
    if (this.relayTimer !== null) { window.clearTimeout(this.relayTimer); this.relayTimer = null; }
  }
  private sendRelay(pkt: NetPacket) {
    if (!this.roomCode) return;
    try {
      fetch('/api/royale/relay/' + encodeURIComponent(this.roomCode), { method: 'POST', headers: this.apiHeaders(), body: JSON.stringify({ packet: pkt }) }).catch(() => {});
    } catch { /* noop */ }
  }
  private dbg(event: string, extra: any = {}) {
    try { fetch('/api/royale/debug', { method: 'POST', headers: this.apiHeaders(), body: JSON.stringify({ event, clientId: this.clientId, ...extra }) }).catch(() => {}); } catch {}
  }
  private apiHeaders() {
    let token = '';
    try { token = localStorage.getItem('bombclub-api-token-v1') || ''; } catch { /* noop */ }
    return { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) };
  }
  /** حریف‌یابی واقعی از صف سرور؛ وقتی حریف پیدا شد اتاق P2P ساخته/وارد می‌شود */
  public async findMatch(playerName: string, trophies: number, mapId: MapId) {
    this.disconnect();
    this.destroyedOrLeft = false;
    this.localName = playerName; this.localTrophies = trophies; this.localMapId = mapId;
    const started = Date.now();
    const check = async (): Promise<boolean> => {
      try {
        const r = await fetch('/api/royale/queue/' + encodeURIComponent(this.clientId), { headers: this.apiHeaders() });
        const j = await r.json();
        if (j?.matched?.code) {
          if (j.matched.isHost) this.createRoom(playerName, trophies, mapId, j.matched.code);
          else this.joinRoom(j.matched.code, playerName, trophies);
          return true;
        }
      } catch { /* retry */ }
      return false;
    };
    try {
      const r = await fetch('/api/royale/queue', { method: 'POST', headers: this.apiHeaders(), body: JSON.stringify({ clientId: this.clientId, name: playerName, trophies, mapId }) });
      const j = await r.json();
      if (j?.error === 'restricted') { const m = j.message || 'بن شدی؛ ۵ دقیقه از این بازی محرومی'; try { (window as any).Telegram?.WebApp?.showAlert?.(m); } catch {} alert(m); return; }
      if (j?.matched?.code) {
        if (j.matched.isHost) this.createRoom(playerName, trophies, mapId, j.matched.code);
        else this.joinRoom(j.matched.code, playerName, trophies);
        return;
      }
    } catch { /* poll below */ }
    const poll = async () => {
      if (this.destroyedOrLeft || Date.now() - started > 65_000) return;
      if (await check()) return;
      this.queueTimer = window.setTimeout(poll, 2000);
    };
    this.queueTimer = window.setTimeout(poll, 2000);
  }
  public cancelQueue() {
    if (this.queueTimer !== null) { window.clearTimeout(this.queueTimer); this.queueTimer = null; }
    try { fetch('/api/royale/queue/cancel', { method: 'POST', headers: this.apiHeaders(), body: JSON.stringify({ clientId: this.clientId }) }).catch(() => {}); } catch { /* noop */ }
  }

  public disconnect() {
    this.cancelQueue();
    this.stopRelay();
    this.destroyedOrLeft = true;
    if (this.peerConnected) {
      this.sendPacket({ type: 'leave', senderId: this.clientId });
    }
    if (this.pingInterval !== null) {
      window.clearInterval(this.pingInterval);
      this.pingInterval = null;
    }
    if (this.joinTimeout !== null) {
      window.clearTimeout(this.joinTimeout);
      this.joinTimeout = null;
    }
    this.stopBcRetry();

    if (this.conn) {
      try {
        this.conn.close();
      } catch {
        // ignore
      }
      this.conn = null;
    }
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // ignore
      }
      this.peer = null;
    }
    if (this.bc) {
      try {
        this.bc.close();
      } catch {
        // ignore
      }
      this.bc = null;
    }

    this.transport = 'none';
    this.peerConnected = false;
    this.roomCode = '';
    this.setStatus('idle');
  }
}
