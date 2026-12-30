import { rating } from "./aiContract";
import { day, rule, task, uid, type Rule } from "./model";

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

export const personalTemplates = [
  {
    ...task(),
    title: "Чтение",
    skill: "Обучение",
    activity: "Практика",
    target: 15,
    unit: "мин",
    weights: [0, 0, 0, 100, 0],
  },
  {
    ...task(),
    title: "Прогулка",
    skill: "Саморазвитие",
    activity: "Прогулка",
    target: 20,
    unit: "мин",
    weights: [100, 0, 0, 0, 0],
  },
  {
    ...task(),
    title: "Набросок",
    skill: "Творчество",
    activity: "Практика",
    weights: [0, 100, 0, 0, 0],
  },
];

// A suggestion can update the preview but cannot change ownership or grant XP.
export function suggestedRule(current: Rule, suggestion: unknown): Rule {
  const { scale, difficulty, weights, preliminary } = rating.parse(suggestion);
  return rule.parse({ ...current, scale, difficulty, weights, preliminary });
}
