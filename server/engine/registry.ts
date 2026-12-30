import { z } from "zod";
import { requests, questionList } from "../../src/aiContract.ts";
import { skills, strictRating, proposed } from "./skills.ts";
import { operations, profiles, versions, type Operation } from "./config.ts";

const label = z.string().trim().min(1).max(160);
const tasks = z.strictObject({
  tasks: z
    .array(proposed.required().extend({ description: label }))
    .min(1)
    .max(16),
});
const outputs = {
  score: z.strictObject({ ratings: z.array(strictRating).min(1).max(16) }),
  classify: strictRating.pick({ weights: true }),
  questions: questionList.strict(),
  plan: tasks,
  revise: tasks,
  decompose: z.strictObject({ steps: z.array(label).min(1).max(12) }),
  progress: z.strictObject({ summary: label, next: label }),
};
const inputs = {
  ...requests,
  score: requests["score-batch"],
  revise: requests["revise-plan"],
};
const purposes = {
  score: "Rate scope, difficulty and skill distribution per task",
  classify: "Identify skill distribution",
  questions: "Clarify missing constraints",
  plan: "Schedule and rate a goal",
  revise: "Adjust workload while preserving stages",
  decompose: "Split work into observable steps",
  progress: "Suggest a next action from counts",
};
function entry<K extends Operation>(op: K) {
  const output = outputs[op];
  const schema = z.toJSONSchema(output, { target: "draft-7" });
  delete schema.$schema;
  return {
    id: "rost_" + op,
    version: versions.prompt,
    schemaVersion: versions.schema,
    purpose: purposes[op],
    prompt: skills[op],
    input: inputs[op],
    output,
    schema,
    profile: profiles[op],
    cache: op === "score" ? "owner-rating" : "inflight",
  };
}
export const registry = Object.fromEntries(
  operations.map((op) => [op, entry(op)]),
) as { [K in Operation]: ReturnType<typeof entry<K>> };

export function context(op: Operation, raw: unknown) {
  const value = registry[op].input.parse(raw);
  if (!("days" in value)) return value;
  return { ...value, days: [...value.days].sort((a, b) => a - b) };
}
