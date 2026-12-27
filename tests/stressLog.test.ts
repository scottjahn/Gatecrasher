import { expect, it } from 'vitest';
import { StressLog } from '../src/ui/stressLog.ts';

function feed(log: StressLog, seconds: number, framesPerSecond: number, quality = 3): void {
  for (let i = 0; i < seconds * framesPerSecond; i++) log.frame(1000 / framesPerSecond, quality);
}

it('passes a device that keeps up all the way', () => {
  const log = new StressLog();
  feed(log, 180, 60);
  log.close();
  expect(log.minutes).toHaveLength(3);
  expect(log.passed).toBe(true);
  expect(log.minutes[0].average).toBeCloseTo(60);
});

it('fails one that slows down later on, and shows when', () => {
  const log = new StressLog();
  feed(log, 60, 60);
  feed(log, 60, 40, 1);
  log.close();
  expect(log.passed).toBe(false);
  expect(log.minutes.map(({ average }) => Math.round(average))).toEqual([60, 40]);
  expect(log.lines(['lowest', 'low', 'medium', 'high'])[1]).toMatch(/^ {2}2 +40\.0 +40\.0 +25 {2}low$/);
});

it('fails one with a single bad second', () => {
  const log = new StressLog();
  feed(log, 30, 60);
  feed(log, 1, 20);
  feed(log, 29, 60);
  log.close();
  expect(log.passed).toBe(false);
});

it('counts pauses apart from slow frames', () => {
  const log = new StressLog();
  feed(log, 30, 60);
  log.frame(45_000, 3);
  feed(log, 31, 60);
  log.close();
  expect(log.pauses).toBe(1);
  expect(log.passed).toBe(true);
});

it('says nothing about a test that was stopped at once', () => {
  const log = new StressLog();
  feed(log, 2, 60);
  log.close();
  expect(log.minutes).toEqual([]);
  expect(log.passed).toBe(false);
});
