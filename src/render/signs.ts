/** What a gate or a crate has to offer, painted on a panel. Colour, words, pictures and stripes all say the same. */
import { CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { COLORS } from '../art/style.ts';
import { RUN, WEAPON_WORDS } from '../words.ts';
import { gateLabel, gateMood, type Prize } from '../sim/gates.ts';
import type { WeaponName } from '../sim/rules.ts';
import type { Gate } from '../sim/world.ts';

const css = (color: number) => `#${color.toString(16).padStart(6, '0')}`;
const SHUT = css(COLORS.shut);
const CREAM = css(COLORS.cream);
const INK = css(COLORS.ink);

export type Mood = 'good' | 'bad' | 'nothing' | 'weapon' | 'unknown' | 'shut';

/** What a gate promises, as far as anyone can tell yet. It decides the colour. */
export const moodOf = (gate: Gate): Mood => (gate.lock ? 'shut' : gate.hidden ? 'unknown' : gateMood(gate));

/** How much is still to be done before the crew can see or have it. */
export type Cover = 'open' | 'locked' | 'hidden';

export class Sign {
  readonly face: Mesh<PlaneGeometry, MeshBasicMaterial>;
  private written = '';
  private readonly canvas = document.createElement('canvas');
  private readonly texture = new CanvasTexture(this.canvas);
  private readonly shape: number;

  constructor(width: number, height: number, opacity: number) {
    this.shape = width / height;
    this.canvas.width = 256;
    this.canvas.height = Math.round(256 / this.shape);
    this.texture.colorSpace = SRGBColorSpace;
    this.face = new Mesh(new PlaneGeometry(width, height), new MeshBasicMaterial({ map: this.texture, transparent: true, opacity }));
  }

  /** `narrow` is how much of its width the sign has just now. What is on it keeps its shape. */
  show(prize: Prize, cover: Cover, narrow: number): void {
    const written = `${prize.kind} ${prize.value} ${prize.weapon} ${cover} ${narrow}`;
    if (written === this.written) return;
    this.written = written;
    const { width, height } = this.canvas;
    const pen = this.canvas.getContext('2d')!;
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.clearRect(0, 0, width, height);
    pen.fillStyle = css(cover === 'locked' ? COLORS.shut : cover === 'hidden' ? COLORS.unknown : COLORS[gateMood(prize)]);
    pen.strokeStyle = CREAM;
    pen.lineWidth = 9;
    if (cover === 'locked') pen.setLineDash([26, 14]);
    pen.beginPath();
    pen.roundRect(8, 8, width - 16, height - 16, [26 / narrow]);
    pen.fill();
    if (cover === 'open' && gateMood(prize) === 'bad') stripes(pen, width, height, narrow);
    pen.stroke();
    pen.setLineDash([]);
    // From here on 0, 0 is the middle of the sign.
    pen.setTransform(1 / narrow, 0, 0, 1, width / 2, height / 2);
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.fillStyle = '#ffffff';
    if (cover === 'hidden') {
      write(pen, '?', 0, 6, 128);
    } else if (cover === 'locked') {
      padlock(pen, -width * narrow * 0.26, 0, 34);
      if (prize.weapon) picture(pen, prize.weapon, width * narrow * 0.2, 0, 34);
      else offer(pen, prize, width * narrow * 0.17, 66);
    } else if (prize.weapon) {
      picture(pen, prize.weapon, 0, -20, 40);
      write(pen, WEAPON_WORDS[prize.weapon].toUpperCase(), 0, 50, 34);
    } else {
      offer(pen, prize, 0, 104);
    }
    this.texture.needsUpdate = true;
  }
}

/** The stripes of a barrier, on everything that is bad for the crew. */
function stripes(pen: CanvasRenderingContext2D, width: number, height: number, narrow: number): void {
  pen.save();
  pen.clip();
  pen.fillStyle = 'rgb(42 26 74 / 0.32)';
  const wide = 26 / narrow;
  for (let x = -height / narrow; x < width; x += wide * 2) {
    pen.beginPath();
    pen.moveTo(x, height);
    pen.lineTo(x + height / narrow, 0);
    pen.lineTo(x + height / narrow + wide, 0);
    pen.lineTo(x + wide, height);
    pen.fill();
  }
  pen.restore();
}

function write(pen: CanvasRenderingContext2D, text: string, x: number, y: number, size: number): void {
  pen.font = `900 ${size}px system-ui, sans-serif`;
  pen.strokeStyle = INK;
  pen.lineJoin = 'round';
  pen.lineWidth = size * 0.14;
  pen.strokeText(text, x, y);
  pen.fillText(text, x, y);
}

function offer(pen: CanvasRenderingContext2D, prize: Prize, x: number, size: number): void {
  const label = gateLabel(prize);
  const fitting = label.length > 3 ? size * 0.76 : size;
  if (prize.kind === 'rate') {
    write(pen, label, x, -14, fitting);
    write(pen, (prize.value < 0 ? RUN.slower : RUN.faster).toUpperCase(), x, size * 0.48, size * 0.3);
  } else {
    write(pen, label, x, 4, fitting);
  }
}

function padlock(pen: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  pen.fillStyle = '#ffd23f';
  pen.strokeStyle = '#ffd23f';
  pen.lineWidth = size * 0.28;
  pen.beginPath();
  pen.arc(x, y - size * 0.25, size * 0.5, Math.PI, 0);
  pen.stroke();
  pen.fillRect(x - size * 0.8, y - size * 0.2, size * 1.6, size * 1.2);
  pen.fillStyle = SHUT;
  pen.fillRect(x - size * 0.12, y + size * 0.15, size * 0.24, size * 0.5);
  pen.fillStyle = '#ffffff';
}

const picture = (pen: CanvasRenderingContext2D, weapon: WeaponName, x: number, y: number, size: number): void => {
  const spot = (color: string, dx: number, dy: number, w: number, h: number) => {
    pen.fillStyle = color;
    pen.fillRect(x + (dx - w / 2) * size, y + (dy - h / 2) * size, w * size, h * size);
  };
  if (weapon === 'cake') {
    spot('#fff0dc', 0, 0.35, 1.9, 0.8);
    spot('#ff5d8f', 0, 0.3, 1.9, 0.2);
    spot('#fff0dc', 0, -0.35, 1.2, 0.6);
    spot('#d62f4b', 0, -0.82, 0.3, 0.3);
  } else if (weapon === 'laser') {
    for (const [i, color] of ['#37f3ff', '#ffffff', '#ff7ab8'].entries()) spot(color, 0, (i - 1) * 0.5, 2.6, 0.2);
  } else if (weapon === 'popper') {
    pen.fillStyle = '#ffffff';
    pen.beginPath();
    pen.moveTo(x - size * 1.1, y + size * 0.9);
    pen.lineTo(x - size * 0.35, y - size * 0.35);
    pen.lineTo(x + size * 0.2, y + size * 0.2);
    pen.fill();
    for (const [dx, dy, color] of [[0.1, -0.8, '#ff7ab8'], [0.7, -0.5, '#7dffde'], [0.9, 0.1, '#ff7ab8'], [0.5, -0.05, '#37f3ff']] as const) spot(color, dx, dy, 0.28, 0.28);
  } else {
    for (const [dx, dy, color] of [[-0.8, -0.3, '#ff7ab8'], [-0.2, 0.4, '#7dffde'], [0.3, -0.5, '#ffffff'], [0.8, 0.2, '#37f3ff']] as const) spot(color, dx, dy, 0.4, 0.4);
  }
  pen.fillStyle = '#ffffff';
};
