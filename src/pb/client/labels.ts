import { MAX_HP } from "../game/config";
import type { ActorFrame } from "../view3d/actors";
import type { GameView } from "../view3d/game-view";

interface Label {
  root: HTMLDivElement;
  name: HTMLSpanElement;
  bar: HTMLDivElement;
  fill: HTMLDivElement;
  say: HTMLSpanElement;
  sayUntil: number;
  key: string;
}

/** Names and health above the players: plain DOM, moved once per frame. */
export class Labels {
  private readonly all = new Map<number, Label>();

  constructor(private readonly root: HTMLElement) {}

  sync(frames: ActorFrame[], names: (id: number) => string, view: GameView): void {
    const now = performance.now();
    const seen = new Set<number>();
    for (const f of frames) {
      seen.add(f.id);
      const l = this.all.get(f.id) ?? this.make(f.id);
      const key = `${f.alive}|${f.hp}|${f.me}|${f.team}|${names(f.id)}`;
      if (key !== l.key) {
        l.key = key;
        l.root.hidden = !f.alive;
        l.root.dataset.team = String(f.team);
        l.name.textContent = f.me ? "" : names(f.id);
        l.bar.hidden = !f.me && f.hp >= MAX_HP;
        l.fill.style.width = `${(f.hp / MAX_HP) * 100}%`;
        l.fill.classList.toggle("low", f.hp <= MAX_HP * 0.3);
      }
      if (l.sayUntil && now > l.sayUntil) {
        l.sayUntil = 0;
        l.say.hidden = true;
      }
      if (f.alive) {
        const p = view.project(f.x, f.y, 1.95);
        l.root.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0)`;
      }
    }
    for (const [id, l] of this.all) {
      if (seen.has(id)) continue;
      l.root.remove();
      this.all.delete(id);
    }
  }

  say(id: number, text: string): void {
    const l = this.all.get(id);
    if (!l) return;
    l.say.textContent = text;
    l.say.hidden = false;
    l.sayUntil = performance.now() + 2400;
  }

  clear(): void {
    for (const l of this.all.values()) l.root.remove();
    this.all.clear();
  }

  private make(id: number): Label {
    const el = <K extends "div" | "span">(tag: K, cls: string) => {
      const node = document.createElement(tag);
      node.className = cls;
      return node;
    };
    const root = el("div", "tag");
    const stack = el("div", "tag-stack");
    const say = el("span", "tag-say");
    say.hidden = true;
    const name = el("span", "tag-name");
    const bar = el("div", "tag-bar");
    const fill = el("div", "tag-fill");
    bar.append(fill);
    stack.append(say, name, bar);
    root.append(stack);
    this.root.append(root);
    const label: Label = { root, name, bar, fill, say, sayUntil: 0, key: "" };
    this.all.set(id, label);
    return label;
  }
}
