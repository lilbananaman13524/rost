import { rating } from "./aiContract";
import { day, rule, uid, type Rule } from "./model";

// Reuse validated task content without carrying an occurrence identity, plan,
// progress, checked steps, or an expired schedule to a new task.
export function copyRule(source: Rule, start = day()): Rule {
  return rule.parse({
    ...source,
    id: uid(),
    date: start,
    days: [],
    until: "",
    steps: source.steps?.map((t) => ({ ...t, done: false })),
  });
}

export const quadrants = [
  "Важно и срочно",
  "Важно, не срочно",
  "Неважно, но срочно",
  "Неважно и не срочно",
] as const;

// An unset urgency keeps the task outside the matrix, even if it is starred.
export function quadrant(rule: Rule): number | undefined {
  return rule.urgent === undefined
    ? undefined
    : (rule.important ? 0 : 2) + (rule.urgent ? 0 : 1);
}

// A suggestion can update the preview but cannot change ownership or grant XP.
export function suggestedRule(current: Rule, suggestion: unknown): Rule {
  const { scale, difficulty, weights, preliminary } = rating.parse(suggestion);
  return rule.parse({ ...current, scale, difficulty, weights, preliminary });
}
