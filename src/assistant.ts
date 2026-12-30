import {
  proposal,
  rule,
  shift,
  weekday,
  uid,
  type Proposal,
  type Rule,
} from "./model";
export type Request = { draft: Proposal; change?: string };
interface Assistant {
  plan(input: Request): Promise<Proposal>;
  revise(input: Request): Promise<Proposal>;
  classify(input: Rule): Promise<Rule>;
}
export const templates = [
  "Основы Python",
  "Регулярное чтение",
  "Серия рисунков",
];
const content = [
  [
    "Синтаксис",
    "Написать программу с вводом и условием",
    "Структуры данных",
    "Собрать словарь и обработать список",
    "Функции",
    "Вынести вычисления в функции",
    "Проект",
    "Создать консольный трекер задач",
  ],
  [
    "Выбор",
    "Выбрать книгу и составить список вопросов",
    "Чтение",
    "Прочитать главу",
    "Итоги",
    "Записать три главные мысли",
  ],
  [
    "Подготовка",
    "Подобрать референсы",
    "Эскизы",
    "Сделать набросок",
    "Итоги",
    "Оформить серию работ",
  ],
];
export function generate(d: Proposal, index: number) {
  const r = d.rules[0];
  const subject = d.goal || d.title || r.skill;
  const rows = content[index] ?? [
    "Подготовка",
    "Оценить исходный уровень и выбрать материалы для цели «" + subject + "»",
    "Практика",
    r.activity + " · " + r.skill + " (" + d.minutes + " мин)",
    "Проверка",
    "Самостоятельно применить изученное и записать результат",
  ];
  let date = d.start;
  const rules: Rule[] = [];
  for (let i = 0; i < rows.length; i += 2) {
    while (d.days.length && !d.days.includes(weekday(date)))
      date = shift(date, 1);
    if (d.end && date > d.end)
      throw Error("Для этапов нужно больше доступных дней");
    const repeat = d.type === 1 && i === 2;
    rules.push({
      ...r,
      id: uid(),
      title: rows[i + 1].slice(0, 160),
      stage: rows[i],
      date,
      days: repeat ? (d.days.length ? d.days : [weekday(date)]) : [],
      until: d.end,
      scale: d.minutes < 20 ? 1 : 2,
      difficulty: /нович|начин/i.test(d.level) ? 1 : 2,
    });
    date = shift(date, 1);
  }
  return proposal.parse({ ...d, rules });
}
export const assistant: Assistant = {
  async plan({ draft }) {
    const text = draft.title + " " + draft.goal;
    const index = [/python|питон/i, /чтен|книг/i, /рисов|рисун/i].findIndex(
      (x) => x.test(text),
    );
    return generate(draft, index);
  },
  async revise({ draft, change }) {
    const delta = /сложнее/i.test(change || "") ? 1 : -1;
    const offset = /недел/i.test(change || "") ? 7 : 0;
    return proposal.parse({
      ...draft,
      start: shift(draft.start, offset),
      end: draft.end ? shift(draft.end, offset) : "",
      rules: draft.rules.map((r) => ({
        ...r,
        date: shift(r.date, offset),
        until: r.until ? shift(r.until, offset) : "",
        difficulty: offset
          ? r.difficulty
          : Math.min(4, Math.max(0, r.difficulty + delta)),
      })),
    });
  },
  async classify(r) {
    const i = [
      /прогул|спорт|координац/i,
      /рис|музык|дизайн/i,
      /код|python|задач/i,
      /книг|чит|истори/i,
      /общен|выступ|диалог/i,
    ].findIndex((x) => x.test(r.title));
    return rule.parse({
      ...r,
      scale: /проект/i.test(r.title) ? 3 : 2,
      weights: i < 0 ? r.weights : r.weights.map((_, j) => (j === i ? 100 : 0)),
    });
  },
};
