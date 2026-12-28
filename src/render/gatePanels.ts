/** The gates coming up the lane, with what they do written on them. */
import { BoxGeometry, Group, Mesh, MeshBasicMaterial } from 'three';
import type { Prize } from '../sim/gates.ts';
import { LANE_WIDTH } from '../sim/rules.ts';
import type { Gate, World } from '../sim/world.ts';
import { Sign } from './signs.ts';

const GAP = 0.2;
const WIDTH = LANE_WIDTH / 2 - GAP;
const HEIGHT = 2.4;
/** Panels in use at once: the next few rows. */
const PANELS = 8;

class Panel {
  readonly group = new Group();
  gate: Gate | null = null;
  private pulse = 0;
  private readonly sign = new Sign(WIDTH, HEIGHT, 0.86);
  private readonly bar = new Mesh(new BoxGeometry(WIDTH, 0.14, 0.12).translate(WIDTH / 2, 0, 0), new MeshBasicMaterial({ color: 0xffd23f }));

  constructor() {
    this.sign.face.position.y = HEIGHT / 2;
    this.bar.position.set(-WIDTH / 2, 0.12, 0.05);
    this.group.add(this.sign.face, this.bar);
    this.group.visible = false;
  }

  bump(strength: number): void {
    this.pulse = strength;
  }

  draw(walked: number, seconds: number): void {
    const { gate, group } = this;
    group.visible = gate !== null;
    if (!gate) return;
    const narrow = (gate.half * 2 - GAP) / WIDTH;
    this.sign.show(gate, gate.lock ? 'locked' : gate.hidden ? 'hidden' : 'open', narrow);
    this.pulse = Math.max(0, this.pulse - seconds * 6);
    const size = 1 + this.pulse * 0.07;
    group.position.set(gate.x, 0, walked - gate.at);
    group.scale.set(size * narrow, size, size);
    const needed = gate.lock || gate.hidden || gate.cost;
    this.bar.scale.x = Math.max(0.001, needed ? gate.charge / needed : 0);
  }
}

export class GatePanels {
  readonly group = new Group();
  private readonly panels = Array.from({ length: PANELS }, () => new Panel());

  constructor() {
    this.group.add(...this.panels.map(({ group }) => group));
  }

  /** Makes a gate jump, because it was raised or opened. */
  bump(prize: Prize, strength: number): void {
    this.panels.find((panel) => panel.gate === prize)?.bump(strength);
  }

  draw({ gates, nextGate }: World, walked: number, seconds: number): void {
    // A gate keeps its panel until it is behind the crew, so that its sum is written only when it changes.
    const last = Math.min(gates.length, nextGate + PANELS);
    for (const panel of this.panels) {
      const place = panel.gate ? gates.indexOf(panel.gate, nextGate) : -1;
      if (place < 0 || place >= last) panel.gate = null;
    }
    for (let i = nextGate; i < last; i++) {
      if (this.panels.some(({ gate }) => gate === gates[i])) continue;
      const free = this.panels.find(({ gate }) => gate === null);
      if (free) free.gate = gates[i];
    }
    for (const panel of this.panels) panel.draw(walked, seconds);
  }
}
