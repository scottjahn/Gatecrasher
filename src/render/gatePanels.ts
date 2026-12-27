/** The gates coming up the lane, with their sums written on them. */
import { BoxGeometry, CanvasTexture, Group, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { gateLabel, gateMood } from '../sim/gates.ts';
import { LANE_WIDTH } from '../sim/rules.ts';
import type { Gate, World } from '../sim/world.ts';

const WIDTH = LANE_WIDTH / 2 - 0.2;
const HEIGHT = 2.4;
const COLORS = { good: '#12a594', bad: '#d6336c', nothing: '#6b6880' };
/** Panels in use at once: the next few rows. */
const PANELS = 8;

class Panel {
  readonly group = new Group();
  gate: Gate | null = null;
  private written = '';
  private pulse = 0;
  private readonly canvas = document.createElement('canvas');
  private readonly texture = new CanvasTexture(this.canvas);
  private readonly bar = new Mesh(new BoxGeometry(WIDTH, 0.14, 0.12).translate(WIDTH / 2, 0, 0), new MeshBasicMaterial({ color: 0xffd23f }));

  constructor() {
    this.canvas.width = 256;
    this.canvas.height = Math.round((256 * HEIGHT) / WIDTH);
    this.texture.colorSpace = SRGBColorSpace;
    const face = new Mesh(new PlaneGeometry(WIDTH, HEIGHT), new MeshBasicMaterial({ map: this.texture, transparent: true, opacity: 0.86 }));
    face.position.y = HEIGHT / 2;
    this.bar.position.set(-WIDTH / 2, 0.12, 0.05);
    this.group.add(face, this.bar);
    this.group.visible = false;
  }

  bump(): void {
    this.pulse = 1;
  }

  draw(walked: number, seconds: number): void {
    const { gate, group } = this;
    group.visible = gate !== null;
    if (!gate) return;
    const label = gateLabel(gate);
    if (label !== this.written) this.write(label, COLORS[gateMood(gate)]);
    this.pulse = Math.max(0, this.pulse - seconds * 6);
    group.position.set((gate.side * LANE_WIDTH) / 4, 0, walked - gate.at);
    group.scale.setScalar(1 + this.pulse * 0.07);
    this.bar.scale.x = Math.max(0.001, gate.charge / gate.cost);
  }

  private write(label: string, color: string): void {
    this.written = label;
    const { width, height } = this.canvas;
    const pen = this.canvas.getContext('2d')!;
    pen.fillStyle = color;
    pen.fillRect(0, 0, width, height);
    pen.strokeStyle = '#fff6e0';
    pen.lineWidth = 12;
    pen.strokeRect(6, 6, width - 12, height - 12);
    pen.font = `900 ${label.length > 3 ? 84 : 104}px system-ui, sans-serif`;
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.fillStyle = '#ffffff';
    pen.fillText(label, width / 2, height / 2);
    this.texture.needsUpdate = true;
  }
}

export class GatePanels {
  readonly group = new Group();
  private readonly panels = Array.from({ length: PANELS }, () => new Panel());

  constructor() {
    this.group.add(...this.panels.map(({ group }) => group));
  }

  bump(gate: Gate): void {
    this.panels.find((panel) => panel.gate === gate)?.bump();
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
