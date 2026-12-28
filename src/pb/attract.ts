import { BotBrain } from "./game/bots";
import { DT, MARKER_LIST, type Team } from "./game/config";
import { MAPS } from "./game/maps";
import { World } from "./game/world";
import type { ActorFrame } from "./view3d/actors";
import type { GameView } from "./view3d/game-view";

/**
 * The match behind the home screen. It is the real game running locally with eight robots,
 * drying its paint slowly so the logo always has clean floor around it.
 */
export class Attract {
  private readonly world: World;
  private readonly prev = new Map<number, { x: number; y: number; a: number }>();
  private readonly teams = new Map<number, Team>();
  private acc = 0;
  private dry = 0;

  constructor(private readonly view: GameView) {
    this.world = new World({
      map: MAPS.stage,
      mode: "turf",
      seed: (Math.random() * 2 ** 31) | 0,
      endless: true,
    });
    view.loadMap(MAPS.stage);
    for (let i = 0; i < 8; i++) {
      this.world.addPlayer({
        name: "",
        team: (i % 2) as Team,
        marker: MARKER_LIST[(i >> 1) % 3].id,
        bot: new BotBrain(0.4),
      });
    }
    // Start in the middle of the action rather than with everyone at their base.
    const w = this.world;
    [...w.players.values()].forEach((p, i) => {
      const y = 9 + (i >> 1) * 1.6;
      p.sim.x = 5 + (i >> 1) * 4.6;
      p.sim.y = p.team === 0 ? y : MAPS.stage.h - y;
    });
    w.begin(1);
    w.events = [];
  }

  frame(dt: number): void {
    const w = this.world;
    this.acc += Math.min(dt, 0.1);
    while (this.acc >= DT) {
      this.acc -= DT;
      for (const p of w.players.values()) this.prev.set(p.id, { x: p.sim.x, y: p.sim.y, a: p.sim.a });
      w.step();
      this.play();
    }

    this.dry += dt;
    if (this.dry > 0.45) {
      this.dry = 0;
      this.view.paint.fade(0.028);
      for (let i = 0; i < 110; i++) w.grid[(Math.random() * w.grid.length) | 0] = 0;
    }

    const k = this.acc / DT;
    const frames: ActorFrame[] = [];
    for (const p of w.players.values()) {
      const from = this.prev.get(p.id) ?? p.sim;
      const jumped = Math.abs(from.x - p.sim.x) + Math.abs(from.y - p.sim.y) > 2;
      frames.push({
        id: p.id,
        team: p.team,
        mk: p.sim.mk,
        x: jumped ? p.sim.x : from.x + (p.sim.x - from.x) * k,
        y: jumped ? p.sim.y : from.y + (p.sim.y - from.y) * k,
        a: p.sim.a,
        vx: p.sim.vx,
        vy: p.sim.vy,
        alive: p.alive,
        hp: p.hp,
        flags: 0,
        me: false,
      });
    }
    this.view.actors.sync(frames, dt);
  }

  private play(): void {
    const { fx, paint, actors } = this.view;
    for (const e of this.world.events) {
      switch (e[0]) {
        case "b": {
          const team = this.world.players.get(e[3])?.team ?? 0;
          this.teams.set(e[2], team);
          fx.fire({ key: e[2], x: e[4] / 100, y: e[5] / 100, a: e[6] / 1000, mk: e[7], team, seed: e[9] });
          actors.kick(e[3]);
          break;
        }
        case "x":
          fx.end(e[2], e[3] / 100, e[4] / 100, e[5], e[6] / 1000, this.teams.get(e[2]) ?? 0);
          this.teams.delete(e[2]);
          break;
        case "p":
          paint.add(e[2] / 100, e[3] / 100, e[4] / 100, e[5], e[6]);
          break;
        case "h":
          actors.flash(e[2]);
          break;
        case "k": {
          const p = this.world.players.get(e[2]);
          if (p) fx.spray(p.sim.x, p.sim.y, 0.8, p.team === 0 ? 1 : 0, 26, 4);
          break;
        }
        case "n": {
          const team = this.world.players.get(e[3])?.team ?? 0;
          fx.throwNade(e[2], e[4] / 100, e[5] / 100, e[6] / 100, e[7] / 100, team);
          break;
        }
        case "o":
          fx.burstNade(e[2], e[3] / 100, e[4] / 100, e[5]);
          break;
      }
    }
    this.world.events = [];
  }
}
