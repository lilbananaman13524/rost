import type { z } from "zod";
import type { brief } from "../../src/aiContract.ts";
import type { Work } from "./skills.ts";

const vocabulary = new Set([
  "повторить 10 английских слов",
  "повторить десять английских слов",
  "повторить слова по английскому, 10 штук",
]);
const key = (title: string) => title.normalize("NFC").toLowerCase().trim();
const steps = [
  "Выберите 10 английских слов и закройте перевод.",
  "Вспомните перевод каждого слова и проверьте себя.",
  "Повторите слова, в которых ошиблись.",
];
export function breakdown(work: Work) {
  if (
    work.description ||
    work.steps?.length ||
    work.target !== 1 ||
    work.unit !== "раз"
  )
    return;
  if (vocabulary.has(key(work.title))) return { steps };
  if (
    [
      "собрать рюкзак по списку",
      "по списку собрать рюкзак",
      "уложить вещи в рюкзак по списку",
    ].includes(key(work.title))
  )
    return {
      steps: [
        "Сверьте вещи со списком.",
        "Положите вещи в рюкзак.",
        "Ещё раз проверьте каждый пункт списка.",
      ],
    };
}
export function studyPlan(input: z.infer<typeof brief>) {
  if (
    input.sessions !== 1 ||
    input.type !== 0 ||
    input.minutes < 15 ||
    input.answers.length ||
    input.level.trim() ||
    !vocabulary.has(key(input.title)) ||
    !vocabulary.has(key(input.goal))
  )
    return;
  return {
    tasks: [
      {
        title: input.title,
        description: steps.join(" "),
        stage: "Повторение",
        skill: "Английский язык",
        activity: "Самопроверка",
        target: 10,
        unit: "слов",
        rating: {
          scale: 1,
          difficulty: 1,
          weights: [0, 0, 20, 80, 0],
          preliminary: false,
        },
      },
    ],
  };
}
