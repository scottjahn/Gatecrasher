/** What is left of a guard. Only for show, so it may use real chance. */
import { Crowd } from './crowd.ts';

const COLORS = [0xffd23f, 0xff5d8f, 0x4de1c1, 0x7aa8ff, 0xfff6e0];
const MOST = 320;
const LASTS = 0.7;
const GRAVITY = 14;

interface Piece {
  x: number;
  y: number;
  at: number;
  dx: number;
  dy: number;
  dz: number;
  left: number;
}

export class Confetti {
  readonly crowd = new Crowd(MOST, 0.16, 0.16, 0.05);
  private readonly pieces: Piece[] = Array.from({ length: MOST }, () => ({ x: 0, y: 0, at: 0, dx: 0, dy: 0, dz: 0, left: 0 }));
  private next = 0;

  constructor() {
    for (let i = 0; i < MOST; i++) this.crowd.paint(i, COLORS[i % COLORS.length]);
  }

  burst(x: number, at: number, many: number): void {
    for (let i = 0; i < many; i++) {
      // The oldest piece makes way when all are in the air.
      const piece = this.pieces[this.next];
      this.next = (this.next + 1) % MOST;
      piece.x = x;
      piece.y = 0.7;
      piece.at = at;
      piece.dx = (Math.random() - 0.5) * 5;
      piece.dy = 2 + Math.random() * 4;
      piece.dz = Math.random() * 5;
      piece.left = LASTS * (0.6 + Math.random() * 0.4);
    }
  }

  draw(walked: number, seconds: number): void {
    this.crowd.begin();
    for (const piece of this.pieces) {
      piece.left -= seconds;
      if (piece.left > 0) {
        piece.x += piece.dx * seconds;
        piece.at += piece.dz * seconds;
        piece.dy -= GRAVITY * seconds;
        piece.y = Math.max(0, piece.y + piece.dy * seconds);
      }
      // Pieces that are gone keep their place at no size, so that the colours do not jump about.
      this.crowd.put(piece.x, piece.y, walked - piece.at, piece.left > 0 ? Math.min(1, piece.left * 4) : 0);
    }
    this.crowd.end();
  }
}
