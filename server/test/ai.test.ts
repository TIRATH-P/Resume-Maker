import { describe, expect, it, vi } from 'vitest';
import { firstToAnswer } from '../src/ai.ts';
import type { Ask, Task } from '../src/ai.ts';

const task = {} as Task<unknown>;
const fail = (status?: number) => Object.assign(new Error('x'), { status });
const model = () => vi.fn();
const pair = (a: ReturnType<typeof model>, b: ReturnType<typeof model>) => firstToAnswer([a, b] as unknown as Ask[], 0);

describe('choosing a model', () => {
  it('retries a briefly overloaded model when the other has reached its limit, and does not rest it', async () => {
    const [a, b] = [model(), model()];
    const ask = pair(a, b);
    a.mockRejectedValueOnce(fail(503)).mockResolvedValue('ok');
    b.mockRejectedValue(fail(429));
    expect(await ask(task)).toBe('ok');
    expect(await ask(task)).toBe('ok');
    expect([a.mock.calls.length, b.mock.calls.length]).toEqual([3, 1]);
  });
  it('gives up after one retry', async () => {
    const [a, b] = [model(), model()];
    a.mockRejectedValue(fail(503));
    b.mockRejectedValue(fail(503));
    await expect(pair(a, b)(task)).rejects.toMatchObject({ status: 503 });
    expect([a.mock.calls.length, b.mock.calls.length]).toEqual([2, 1]);
  });
  it('rests a model that timed out, and stops at once on a rejected key', async () => {
    const [a, b] = [model(), model()];
    const ask = pair(a, b);
    a.mockRejectedValueOnce(fail());
    b.mockResolvedValue('ok');
    await ask(task);
    await ask(task);
    expect([a.mock.calls.length, b.mock.calls.length]).toEqual([1, 2]);
    const [c, d] = [model(), model()];
    c.mockRejectedValue(fail(401));
    await expect(pair(c, d)(task)).rejects.toMatchObject({ status: 401 });
    expect(d).not.toHaveBeenCalled();
  });
});
