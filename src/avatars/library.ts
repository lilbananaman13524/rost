import { outfitSchema } from "../wardrobe/catalog";
import { z } from "zod";
export type Option = { id: string; name: string; color?: string };
function variants(prefix: string, names: string): Option[] {
  return names.split("|").map((name, i) => ({ name, id: prefix + i }));
}
function palette(s: string): Option[] {
  return s.split("|").map((pair) => {
    const [name, hex] = pair.split(":");
    return { name, color: "#" + hex, id: hex };
  });
}
import { builds } from "./builds";
export const library = {
  shoes: {
    title: "Обувь",
    items: variants("shoe", "Кроссовки|Кеды|Лоферы|Ботинки|Туфли|Берцы"),
  },
  body: { title: "Телосложение", items: variants("body", builds.join("|")) },
  face: {
    title: "Форма лица",
    items: variants(
      "face",
      "Классика|Овал|Круг|Квадрат|Сердце|Вытянутая|Ромб|Трапеция|Прямоугольник|Компактная",
    ),
  },
  skin: {
    title: "Оттенок кожи",
    items: palette(
      "Фарфор:ffe3d5|Слоновая кость:ffdfbb|Розовый беж:f6c7b5|Ваниль:f9ce99|Песочный:e8c49c|Миндаль:edb389|Персик:e9a47b|Мёд:e4a05d|Тёплый беж:d99876|Оливковый:c59562|Корица:c68058|Карамель:b97247|Терракота:ae6147|Орех:9c5e40|Бронза:925134|Каштан:804732|Какао:704335|Мокко:60362c|Эспрессо:502f29|Эбен:382327",
    ),
  },
  eyes: {
    title: "Глаза",
    items: variants(
      "eyes",
      "Классика|Круглые|Узкие|Кошачьи|Мягкий наклон|Тяжёлое веко|Миндальные|Распахнутые",
    ),
  },
  iris: {
    title: "Цвет глаз",
    items: palette(
      "Карие:b26b36|Тёмно-карие:683b28|Янтарные:e8a438|Ореховые:a69945|Зелёные:529663|Морская волна:379891|Голубые:66b4e1|Синие:4168ab|Серые:8196a2|Серо-зелёные:83a896",
    ),
  },
  brows: {
    title: "Брови",
    items: variants("brows", "Классика|Прямые|Дуга|Излом|Домиком"),
  },
  nose: {
    title: "Нос",
    items: variants("nose", "Классика|Курносый|Прямой|Широкий|Округлый"),
  },
  lips: {
    title: "Губы",
    items: variants(
      "lips",
      "Классика|Объёмные|Тонкие|Бантик|Улыбка|Спокойные|Пухлый низ|Пухлый верх|Усмешка|Асимметрия",
    ),
  },
  hair: {
    title: "Причёска",
    items: variants(
      "hair",
      "Волны Мики|Кроп|Шипы|Квифф|Косой пробор|Цезарь|Кудри|Ирокез|Зачёс назад|Узел|Волны Лины|Каре|Высокий пучок|Два пучка|Длинный хвост|Два хвоста|Чёлка|Асимметрия|Косы|Локоны",
    ),
  },
  dye: {
    title: "Цвет волос",
    items: palette(
      "Графит:211c28|Чёрный кофе:30232a|Каштан:553333|Шоколад:764434|Медь:bc5730|Рыжий:e37d3a|Русый:92715c|Пшеница:d2a567|Блонд:f4d490|Платина:f4e7d6|Пепельный:a19a99|Вишня:8b294d|Розовый:e789a5|Сирень:9461c9|Индиго:3a538f",
    ),
  },
};
export type Category = keyof typeof library;
export const categories = Object.keys(library) as Category[];
export const appearanceSchema = z.object({
  outfit: outfitSchema.optional(),
  ...(Object.fromEntries(
    categories.map((k) => [
      k,
      z
        .string()
        .refine((id) => library[k].items.some((o) => o.id === id))
        .optional(),
    ]),
  ) as Record<Category, z.ZodOptional<z.ZodString>>),
});
export type Appearance = z.infer<typeof appearanceSchema>;
export function choice(a: Appearance, k: Category, female: boolean) {
  return (
    library[k].items.find((o) => o.id === a[k]) ??
    library[k].items[
      k === "hair" && female ? 10 : k === "skin" ? 6 : k === "dye" ? 2 : 0
    ]
  );
}
export function assetURL(file: string) {
  return (
    (globalThis as { avatarFiles?: Record<string, string> }).avatarFiles?.[
      file
    ] ?? "/avatars/" + file
  );
}
export function thumbnail(id: string, female: boolean) {
  return assetURL("thumb/" + (female ? "f" : "m") + "-" + id + ".webp");
}
