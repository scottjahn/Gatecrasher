/** The gates coming up the lane: balloon arches, with what they do written on the banner. */
import { BoxGeometry, type BufferGeometry, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial } from 'three';
import { COLORS } from '../art/style.ts';
import { archShape } from '../art/things.ts';
import type { Prize } from '../sim/gates.ts';
import { LANE_WIDTH } from '../sim/rules.ts';
import type { Gate, World } from '../sim/world.ts';
import { moodOf, Sign, type Mood } from './signs.ts';

const GAP = 0.3;
const WIDTH = LANE_WIDTH / 2 - GAP;
const HEIGHT = 2.4;
/** Panels in use at once: the next few rows. */
const PANELS = 8;

const ARCH = archShape(WIDTH, HEIGHT);
/** Good and bad can be told apart without their colours. */
const ARCHES: Partial<Record<Mood, BufferGeometry>> = { good: archShape(WIDTH, HEIGHT, 'up'), bad: archShape(WIDTH, HEIGHT, 'down') };
const BALLOONS = Object.fromEntries(
  (['good', 'bad', 'nothing', 'weapon', 'unknown', 'shut'] as const).map((mood) => [mood, new MeshLambertMaterial({ color: COLORS[mood], vertexColors: true, emissive: COLORS[mood], emissiveIntensity: 0.25 })]),
) as Record<Mood, MeshLambertMaterial>;

class Panel {
  readonly group = new Group();
  gate: Gate | null = null;
  private mood: Mood = 'nothing';
  private pulse = 0;
  private readonly sign = new Sign(WIDTH, HEIGHT, 0.9);
  private readonly arch = new Mesh(ARCH, BALLOONS.nothing);
  private readonly bar = new Mesh(new BoxGeometry(WIDTH, 0.18, 0.14).translate(WIDTH / 2, 0, 0), new MeshBasicMaterial({ color: COLORS.gold }));

  constructor() {
    this.sign.face.position.y = HEIGHT / 2 + 0.05;
    this.bar.position.set(-WIDTH / 2, 0.14, 0.12);
    this.group.add(this.sign.face, this.arch, this.bar);
    this.group.visible = false;
  }

  take(gate: Gate): void {
    this.gate = gate;
    this.mood = moodOf(gate);
    this.pulse = 0;
  }

  bump(strength: number): void {
    this.pulse = Math.max(this.pulse, strength);
  }

  draw(walked: number, seconds: number): void {
    const { gate, group } = this;
    group.visible = gate !== null;
    if (!gate) return;
    const narrow = (gate.half * 2 - GAP) / WIDTH;
    const mood = moodOf(gate);
    // Turning from bad to good is worth seeing.
    if (mood !== this.mood) this.bump(3);
    this.mood = mood;
    this.sign.show(gate, gate.lock ? 'locked' : gate.hidden ? 'hidden' : 'open', narrow);
    this.arch.material = BALLOONS[mood];
    this.arch.geometry = ARCHES[mood] ?? ARCH;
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
    for (const panel of this.panels) if (panel.gate === prize) panel.bump(strength);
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
      this.panels.find(({ gate }) => gate === null)?.take(gates[i]);
    }
    for (const panel of this.panels) panel.draw(walked, seconds);
  }
}
