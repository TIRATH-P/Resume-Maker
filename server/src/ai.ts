import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { HttpError } from './http.ts';
import { AiRunModel } from './models.ts';

export interface Task<T> {
  name: string;
  instructions: string;
  input: string;
  schema: z.ZodType<T>;
  /** Shown to the user, for example "read this job description". */
  doing: string;
  /** What the user can do without AI. */
  byHand: string;
}
export interface AiRun {
  model: string;
  inputTokens: number;
  outputTokens: number;
}
export type Ask = <T>(task: Task<T>) => Promise<{ result: T; run: AiRun }>;

const REST_MS = 5 * 60_000;

/**
 * Tries each model in turn. A model that fails is skipped for five minutes, so users don't wait for it on every click.
 * A rejected key fails at once, because the next model would reject it too.
 */
export function firstToAnswer(models: Ask[]): Ask {
  const restingUntil = new Map<Ask, number>();
  return async (task) => {
    let last: unknown;
    for (const [i, ask] of models.entries()) {
      const isLast = i === models.length - 1;
      if (!isLast && (restingUntil.get(ask) ?? 0) > Date.now()) continue;
      try {
        return await ask(task);
      } catch (err) {
        last = err;
        if (keyRejected(err)) break;
        restingUntil.set(ask, Date.now() + REST_MS);
      }
    }
    throw last;
  };
}

function gemini(apiKey: string, model: string, timeout: number): Ask {
  const client = new GoogleGenAI({ apiKey });
  return async (task) => {
    const { $schema: _, ...schema } = z.toJSONSchema(task.schema);
    const reply = await client.interactions.create(
      {
        model,
        store: false,
        system_instruction: task.instructions,
        input: task.input,
        response_format: { type: 'text', mime_type: 'application/json', schema },
        generation_config: { thinking_level: 'low' },
      },
      // The SDK's own retries can hide a busy free tier for minutes.
      { timeout, maxRetries: 0 },
    );
    if (reply.status !== 'completed' || !reply.output_text) throw new Error(`Gemini stopped early: ${reply.status}`);
    return {
      result: task.schema.parse(JSON.parse(reply.output_text)),
      run: { model, inputTokens: reply.usage?.total_input_tokens ?? 0, outputTokens: (reply.usage?.total_output_tokens ?? 0) + (reply.usage?.total_thought_tokens ?? 0) },
    };
  };
}

function claude(apiKey: string, model: string): Ask {
  const client = new Anthropic({ apiKey });
  return async (task) => {
    const reply = await client.beta.messages.parse({
      model,
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: task.instructions,
      messages: [{ role: 'user', content: task.input }],
      output_config: { effort: 'medium', format: betaZodOutputFormat(task.schema) },
    });
    if (reply.stop_reason !== 'end_turn' || !reply.parsed_output) throw new Error(`Claude stopped early: ${reply.stop_reason}`);
    return { result: reply.parsed_output, run: { model: reply.model, inputTokens: reply.usage.input_tokens, outputTokens: reply.usage.output_tokens } };
  };
}

/** Picks the provider from .env. Returns null when no key is set; everything can then be done by hand. */
export function askFromEnv(env: NodeJS.ProcessEnv): Ask | null {
  const provider = env.AI_PROVIDER || 'gemini';
  if (provider === 'gemini') {
    const key = env.GEMINI_API_KEY;
    // The free tier is often slow, so a lighter model takes over when the better one does not answer in time.
    return key ? firstToAnswer([gemini(key, env.AI_MODEL || 'gemini-helium', 40_000), gemini(key, 'gemini-3.5-flash-lite', 30_000)]) : null;
  }
  if (provider === 'claude') return env.ANTHROPIC_API_KEY ? claude(env.ANTHROPIC_API_KEY, env.AI_MODEL || 'claude-opus-5-6') : null;
  throw new Error('AI_PROVIDER must be "gemini" or "claude"');
}

const statusOf = (err: unknown) => {
  const e = err as { status?: unknown; statusCode?: unknown };
  return Number(e?.status ?? e?.statusCode) || 0;
};
/** Google answers 400 for a bad key. */
function keyRejected(err: unknown): boolean {
  const status = statusOf(err);
  return status === 401 || status === 403 || (status === 400 && /api key/i.test((err as Error).message ?? ''));
}

function explain(err: unknown, task: Pick<Task<unknown>, 'doing' | 'byHand'>): HttpError {
  if (keyRejected(err)) return new HttpError(503, `The AI provider did not accept the key in .env. ${task.byHand}`);
  if (statusOf(err) === 429) return new HttpError(503, `The AI limit has been reached for now. Wait a minute and try again. ${task.byHand}`);
  return new HttpError(502, `AI could not ${task.doing}. Try again. ${task.byHand}`);
}

export type RunAi = <T>(task: Task<T>, userId: string) => Promise<T>;

/** Runs a task, records what it used, and turns failures into messages a user can act on. */
export function aiRunner(ask: Ask | null): RunAi {
  return async (task, userId) => {
    if (!ask) throw new HttpError(503, `AI is not set up. Add GEMINI_API_KEY to .env and restart the app. ${task.byHand}`);
    const started = Date.now();
    const log = { task: task.name, userId };
    try {
      const { result, run } = await ask(task);
      await AiRunModel.create({ ...log, aiModel: run.model, inputTokens: run.inputTokens, outputTokens: run.outputTokens, durationMs: Date.now() - started, ok: true });
      return result;
    } catch (err) {
      console.error(`AI task ${task.name} failed:`, (err as Error).name, statusOf(err) || '');
      await AiRunModel.create({ ...log, durationMs: Date.now() - started, ok: false });
      throw explain(err, task);
    }
  };
}
