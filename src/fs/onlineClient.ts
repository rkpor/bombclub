import mqtt, { MqttClient } from 'mqtt';
import {
  FormationId,
  PuckStyleId,
  StadiumId,
} from './types';

const BROKER_ENDPOINTS = [
  { name: 'EMQX Global Cloud', url: 'wss://broker.emqx.io:8084/mqtt' },
  { name: 'HiveMQ Cloud', url: 'wss://broker.hivemq.com:8884/mqtt' },
  { name: 'Mosquitto TLS', url: 'wss://test.mosquitto.org:8081/mqtt' },
];

const TOPIC_PREFIX = 'fingersoccer_pro_live_v4';

export type OnlineRole = 'host' | 'guest';

export interface OnlinePeerProfile {
  clientId: string;
  name: string;
  puck: PuckStyleId;
  formation: FormationId;
  stadium: StadiumId;
  goalsToWin: 2 | 3 | 5;
  ready?: boolean;
}

export interface SyncedDiscNorm {
  /** 'ball' | 'host-0'..'host-5' | 'guest-0'..'guest-5' */
  key: string;
  nx: number; // 0..1 in Host coordinate frame
  ny: number; // 0..1 in Host coordinate frame
}

export type RoomPacket =
  | {
      type: 'PROFILE_UPDATE';
      senderId: string;
      profile: OnlinePeerProfile;
    }
  | {
      type: 'AIM_STREAM';
      senderId: string;
      puckIndex: number; // 0..5 within sender's own team
      /** Sender-local normalized shot direction (transformed by receiver via 180° rotation!) */
      dirX: number;
      dirY: number;
      power: number;
      cancelled: boolean;
    }
  | {
      type: 'SHOT_FIRE';
      senderId: string;
      seq: number;
      puckIndex: number;
      /** Velocity normalized by field width/height in sender's local frame */
      nvx: number;
      nvy: number;
      intendedReceiverIndex: number | null;
    }
  | {
      type: 'STATE_SYNC';
      senderId: string;
      seq: number;
      hostScore: number;
      guestScore: number;
      nextTurnRole: OnlineRole;
      passChainCount: number;
      boostedKey: string | null; // e.g. 'host-3' or 'guest-2'
      eventKind: 'turn_switch' | 'pass_bonus' | 'goal' | 'gameover';
      scoredByRole?: OnlineRole;
      discs: SyncedDiscNorm[];
    }
  | {
      type: 'CHAT_MSG';
      senderId: string;
      text: string;
    }
  | {
      type: 'REMATCH_REQ';
      senderId: string;
    }
  | {
      type: 'PEER_LEAVE';
      senderId: string;
    };

export interface OnlineMatchFoundInfo {
  roomId: string;
  role: OnlineRole;
  opponent: OnlinePeerProfile;
}

export interface OnlineStatusSnapshot {
  connected: boolean;
  connecting: boolean;
  serverName: string;
  pingMs: number | null;
  onlineSearchingCount: number;
  error: string | null;
}

type StatusListener = (snap: OnlineStatusSnapshot) => void;
type MatchFoundListener = (info: OnlineMatchFoundInfo) => void;
type RoomPacketListener = (pkt: RoomPacket) => void;

export class LiveOnlineManager {
  public readonly clientId: string;
  private client: MqttClient | null = null;
  private brokerIndex = 0;

  private status: OnlineStatusSnapshot = {
    connected: false,
    connecting: false,
    serverName: BROKER_ENDPOINTS[0].name,
    pingMs: null,
    onlineSearchingCount: 1,
    error: null,
  };

  private statusListeners = new Set<StatusListener>();
  private matchFoundListeners = new Set<MatchFoundListener>();
  private roomPacketListeners = new Set<RoomPacketListener>();

  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private seekTimer: ReturnType<typeof setInterval> | null = null;
  private seenPeers = new Map<string, number>();

  private activeQueueTopic: string | null = null;
  private activeRoomTopic: string | null = null;
  private activeDirectTopic: string;
  private activePingTopic: string;

  private myProfile: OnlinePeerProfile | null = null;
  private isMatched = false;
  /** While a MATCH_PROPOSE is in flight we ignore other seekers — prevents double-pairing races. */
  private pendingProposal: { peerId: string; until: number } | null = null;
  public role: OnlineRole = 'host';
  public currentRoomCode: string | null = null;

  constructor() {
    this.clientId = `fs_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    this.activeDirectTopic = `${TOPIC_PREFIX}/direct/${this.clientId}`;
    this.activePingTopic = `${TOPIC_PREFIX}/ping/${this.clientId}`;
  }

  public onStatus(fn: StatusListener): () => void {
    this.statusListeners.add(fn);
    fn(this.status);
    return () => this.statusListeners.delete(fn);
  }

  public onMatchFound(fn: MatchFoundListener): () => void {
    this.matchFoundListeners.add(fn);
    return () => this.matchFoundListeners.delete(fn);
  }

  public onRoomPacket(fn: RoomPacketListener): () => void {
    this.roomPacketListeners.add(fn);
    return () => this.roomPacketListeners.delete(fn);
  }

  private emitStatus(patch: Partial<OnlineStatusSnapshot>) {
    this.status = { ...this.status, ...patch };
    for (const fn of this.statusListeners) {
      fn(this.status);
    }
  }

  public connect(): Promise<void> {
    if (this.client && this.status.connected) {
      return Promise.resolve();
    }

    return new Promise((resolve, reject) => {
      let settled = false;

      const tryBroker = (idx: number) => {
        if (idx >= BROKER_ENDPOINTS.length) {
          this.emitStatus({
            connected: false,
            connecting: false,
            error: 'عدم دسترسی به سرور آنلاین (اتصال اینترنت خود را بررسی کنید)',
          });
          if (!settled) {
            settled = true;
            reject(new Error('All brokers unreachable'));
          }
          return;
        }

        this.brokerIndex = idx;
        const broker = BROKER_ENDPOINTS[idx];
        this.cleanupClientOnly();

        this.emitStatus({
          connecting: true,
          connected: false,
          serverName: broker.name,
          error: null,
        });

        const mqttClient = mqtt.connect(broker.url, {
          clientId: this.clientId,
          clean: true,
          connectTimeout: 5000,
          reconnectPeriod: 3500,
          keepalive: 30,
        });

        this.client = mqttClient;

        const failTimer = setTimeout(() => {
          if (!this.status.connected && this.client === mqttClient) {
            tryBroker(idx + 1);
          }
        }, 5200);

        mqttClient.on('connect', () => {
          clearTimeout(failTimer);
          this.emitStatus({
            connected: true,
            connecting: false,
            serverName: broker.name,
            error: null,
          });

          mqttClient.subscribe([this.activeDirectTopic, this.activePingTopic], { qos: 0 });
          if (this.activeQueueTopic) {
            mqttClient.subscribe(this.activeQueueTopic, { qos: 0 });
          }
          if (this.activeRoomTopic) {
            mqttClient.subscribe(this.activeRoomTopic, { qos: 0 });
          }

          this.startPingLoop();

          if (!settled) {
            settled = true;
            resolve();
          }
        });

        mqttClient.on('message', (topic, payload) => {
          this.handleIncomingMessage(topic, payload.toString());
        });

        mqttClient.on('error', () => {
          if (!this.status.connected && this.client === mqttClient) {
            clearTimeout(failTimer);
            tryBroker(idx + 1);
          }
        });

        mqttClient.on('offline', () => {
          this.emitStatus({ connected: false, connecting: true });
        });
      };

      tryBroker(this.brokerIndex);
    });
  }

  private startPingLoop() {
    if (this.pingTimer) clearInterval(this.pingTimer);
    const sendPing = () => {
      if (!this.client || !this.status.connected) return;
      this.client.publish(
        this.activePingTopic,
        JSON.stringify({ t: performance.now() }),
        { qos: 0 }
      );
    };
    sendPing();
    this.pingTimer = setInterval(sendPing, 3200);
  }

  private handleIncomingMessage(topic: string, raw: string) {
    let data: Record<string, unknown>;
    try {
      data = JSON.parse(raw);
    } catch {
      return;
    }

    // 1. Self RTT Ping Measurement
    if (topic === this.activePingTopic && typeof data.t === 'number') {
      const rtt = Math.max(8, Math.round(performance.now() - data.t));
      // Prune stale seen peers
      const now = Date.now();
      for (const [pid, ts] of this.seenPeers.entries()) {
        if (now - ts > 6500) this.seenPeers.delete(pid);
      }
      this.emitStatus({
        pingMs: rtt,
        onlineSearchingCount: 1 + this.seenPeers.size,
      });
      return;
    }

    // 2. Direct Match Handshake Messages
    if (topic === this.activeDirectTopic) {
      if (
        data.type === 'MATCH_PROPOSE' &&
        !this.isMatched &&
        this.myProfile &&
        data.roomCode === this.currentRoomCode
      ) {
        const proposer = data.profile as OnlinePeerProfile;
        const roomId = String(data.roomId);
        if (!proposer || proposer.clientId === this.clientId) return;

        this.isMatched = true;
        this.pendingProposal = null;
        this.role = 'guest';
        this.stopQueueSeeking();
        this.joinRoomTopic(roomId);

        // Acknowledge lock to Host
        this.client?.publish(
          `${TOPIC_PREFIX}/direct/${proposer.clientId}`,
          JSON.stringify({
            type: 'MATCH_ACCEPT',
            roomId,
            profile: this.myProfile,
          }),
          { qos: 0 }
        );

        this.notifyMatchFound({
          roomId,
          role: 'guest',
          opponent: proposer,
        });
      } else if (data.type === 'MATCH_ACCEPT' && !this.isMatched) {
        const accepter = data.profile as OnlinePeerProfile;
        const roomId = String(data.roomId);
        if (!accepter || accepter.clientId === this.clientId) return;

        this.isMatched = true;
        this.pendingProposal = null;
        this.role = 'host';
        this.stopQueueSeeking();
        this.joinRoomTopic(roomId);

        this.notifyMatchFound({
          roomId,
          role: 'host',
          opponent: accepter,
        });
      }
      return;
    }

    // 3. Matchmaking Queue / Room Code Discovery
    if (topic === this.activeQueueTopic && !this.isMatched && this.myProfile) {
      if (data.type === 'SEEK_OPPONENT') {
        const peer = data.profile as OnlinePeerProfile;
        if (!peer || peer.clientId === this.clientId) return;

        this.seenPeers.set(peer.clientId, Date.now());
        this.emitStatus({ onlineSearchingCount: 1 + this.seenPeers.size });

        // Ignore other seekers while a handshake with one specific peer is in flight
        // (the proposal or its ack may take up to a few seconds on a busy broker).
        const now = Date.now();
        if (this.pendingProposal && this.pendingProposal.until > now) {
          if (this.pendingProposal.peerId !== peer.clientId) return;
        } else {
          this.pendingProposal = null;
        }

        // Deterministic leader election: lexicographically smaller clientId proposes the room!
        // (Or if in a private 4-digit room code, older/smaller clientId proposes immediately)
        if (this.clientId < peer.clientId) {
          const roomId = this.currentRoomCode
            ? `code_${this.currentRoomCode}_${this.clientId.slice(-4)}`
            : `auto_${this.clientId.slice(-5)}_${peer.clientId.slice(-5)}`;

          this.pendingProposal = { peerId: peer.clientId, until: now + 5000 };
          this.client?.publish(
            `${TOPIC_PREFIX}/direct/${peer.clientId}`,
            JSON.stringify({
              type: 'MATCH_PROPOSE',
              roomId,
              roomCode: this.currentRoomCode,
              profile: this.myProfile,
            }),
            { qos: 0 }
          );
        }
      }
      return;
    }

    // 4. Live Room Gameplay Packets
    if (topic === this.activeRoomTopic) {
      const pkt = data as unknown as RoomPacket;
      if (pkt && pkt.senderId && pkt.senderId !== this.clientId) {
        for (const fn of this.roomPacketListeners) {
          fn(pkt);
        }
      }
    }
  }

  private notifyMatchFound(info: OnlineMatchFoundInfo) {
    for (const fn of this.matchFoundListeners) {
      fn(info);
    }
  }

  /**
   * Starts real online matchmaking on the live cloud server.
   * If `roomCode` is provided (e.g. "4821"), pairs exclusively with a friend entering that code;
   * otherwise joins the global matchmaking queue for `profile.goalsToWin`!
   */
  public async startSearching(profile: OnlinePeerProfile, roomCode?: string) {
    this.myProfile = profile;
    this.isMatched = false;
    this.pendingProposal = null;
    this.seenPeers.clear();
    this.currentRoomCode = roomCode ? roomCode.trim() : null;

    await this.connect();
    this.stopQueueSeeking();
    this.leaveRoom();

    const queueTopic = this.currentRoomCode
      ? `${TOPIC_PREFIX}/roomcode/${this.currentRoomCode}`
      : `${TOPIC_PREFIX}/queue/g${profile.goalsToWin}`;

    this.activeQueueTopic = queueTopic;
    this.client?.subscribe(queueTopic, { qos: 0 });

    const broadcastSeek = () => {
      if (!this.client || !this.status.connected || this.isMatched || !this.myProfile) return;
      this.client.publish(
        queueTopic,
        JSON.stringify({
          type: 'SEEK_OPPONENT',
          profile: this.myProfile,
          ts: Date.now(),
        }),
        { qos: 0 }
      );
    };

    broadcastSeek();
    this.seekTimer = setInterval(broadcastSeek, 1100);
  }

  public stopQueueSeeking() {
    if (this.seekTimer) {
      clearInterval(this.seekTimer);
      this.seekTimer = null;
    }
    if (this.activeQueueTopic && this.client) {
      this.client.unsubscribe(this.activeQueueTopic);
      this.activeQueueTopic = null;
    }
  }

  private joinRoomTopic(roomId: string) {
    if (this.activeRoomTopic && this.client) {
      this.client.unsubscribe(this.activeRoomTopic);
    }
    this.activeRoomTopic = `${TOPIC_PREFIX}/match/${roomId}`;
    this.client?.subscribe(this.activeRoomTopic, { qos: 0 });
  }

  public sendRoomPacket(packet: RoomPacket) {
    if (!this.client || !this.activeRoomTopic) return;
    this.client.publish(this.activeRoomTopic, JSON.stringify(packet), { qos: 0 });
  }

  public leaveRoom() {
    if (this.activeRoomTopic && this.client) {
      this.sendRoomPacket({ type: 'PEER_LEAVE', senderId: this.clientId });
      this.client.unsubscribe(this.activeRoomTopic);
      this.activeRoomTopic = null;
    }
    this.isMatched = false;
  }

  private cleanupClientOnly() {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    if (this.client) {
      try {
        this.client.end(true);
      } catch {
        // ignore
      }
      this.client = null;
    }
  }

  public destroy() {
    this.stopQueueSeeking();
    this.leaveRoom();
    this.cleanupClientOnly();
  }
}

export const onlineManager = new LiveOnlineManager();
