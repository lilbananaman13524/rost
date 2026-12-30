import { z } from "zod";

const text = z.string().trim().min(1).max(160);
const work = z.object({
  title: text,
  steps: z
    .array(z.object({ title: text }))
    .max(60)
    .optional(),
  description: z.string().trim().max(2000).default(""),
  target: z.int().min(1).max(100000),
  unit: text,
});
export const rating = z.object({
  scale: z.int().min(0).max(5),
  difficulty: z.int().min(0).max(4),
  weights: z
    .array(z.int().min(0).max(100))
    .length(5)
    .refine((values) => values.reduce((a, b) => a + b, 0) === 100),
  preliminary: z.boolean(),
});
export const questionList = z.object({ questions: z.array(text).max(5) });
export const step = work.omit({ steps: true }).extend({
  stage: text,
  skill: text,
  activity: text,
  description: z.string().trim().min(1).max(2000),
});
export const steps = z.array(step).min(1).max(16);
export const brief = z.object({
  title: text,
  goal: text,
  level: z.string().max(500),
  minutes: z.int().min(1).max(1440),
  type: z.int().min(0).max(2),
  start: z.iso.date(),
  end: z.iso.date().or(z.literal("")),
  days: z.array(z.int().min(0).max(6)).max(7),
  sessions: z.int().min(1).max(16),
  answers: z
    .array(
      z.object({ question: text, answer: z.string().trim().min(1).max(500) }),
    )
    .max(5),
});
export const stageTimeoutMs = {
  questions: 45_000,
  tasks: 90_000,
  ratings: 60_000,
  single: 45_000,
};

export const requests = {
  "classify-quest": work,
  "score-batch": z.array(work).min(1).max(16),
  classify: work,
  decompose: work,
  progress: z
    .object({
      completed: z.int().nonnegative(),
      total: z.int().positive().max(100000),
    })
    .refine((v) => v.completed <= v.total),
  feedback: z.object({ vote: z.enum(["useful", "incorrect"]) }),
  questions: brief,
  plan: brief,
  "revise-plan": brief.extend({
    change: z.enum(["Сделать легче", "Сделать сложнее"]),
    tasks: z
      .array(work.extend({ stage: text }))
      .min(1)
      .max(16),
  }),
};
