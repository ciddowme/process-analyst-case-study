import { CheckCircle2, FileCheck2, ShieldCheck, Wrench } from "lucide-react";
import { Badge } from "@/components/ui/badge";

const START_RULES = [
  {
    title: "Нейтральный синтетический контур",
    text: "Без бренда заказчика, ПДн, бэкенда, внешних API и CDN: строго 10 аналитиков (1 Lead, 5 Senior, 4 Middle) и production-only CSP.",
  },
  {
    title: "Запрет усреднения 0-4 и профиля «все 4»",
    text: "Без паутинки, средних баллов (3.1/4) и процентов покрытия: только счетные триггеры, системный провал от 3+ активных, уровень 4 лишь в 5 компетенциях Lead.",
  },
  {
    title: "Уровень 3 без менторства и добровольность",
    text: "Хард-уровень 3 означает автономное мастерство; отказ от кросс-ревью и наставничества не снижает ни хард-уровень 3, ни софт-компетенцию адаптивности.",
  },
  {
    title: "Разведение SQL, 5 групп метрик и C&B",
    text: "SQL и 5 групп метрик сфокусированы в метриках, вайбкодинг - в ИИ-аномалиях и прототипах; потенциал скрыт от сотрудника и не дает автоповышения.",
  },
];

const AI_MISTAKES = [
  {
    title: "1. Порча оценок в Excel и пропуск формул в CSV",
    cause:
      "Склейки вида 1/3 и 7/10 Excel превращал в даты, а защита от формул пропускала ведущие пробелы и перенос строки.",
    fix: "Внедрили отдельные числовые колонки оценок и разрывов + счетчики закрытия Ядра, усилили экранирование префиксов (=, +, -, @, табуляция, переносы) и закрыли тестами в export.test.ts.",
  },
  {
    title: "2. Обход RBAC во вкладках, сбросе и карточке компетенции",
    cause:
      "В режиме сотрудника методология, сброс пустой таблицы, точные баллы и Bus Factor в карточке компетенции могли раскрывать чужие данные или сбрасывать роль.",
    fix: "Замкнули все вкладки, шторки, пресеты, сброс и экспорт на роль пользователя без раскрытия чужих оценок и закрепили автотестом в Chrome.",
  },
  {
    title: "3. Смешение TTL и противоречия BARS / SQL",
    cause:
      "Проверка смешивала 180-дневный и 365-дневный TTL, дублировала SQL в вайбкодинге и оставляла обязательное кросс-ревью в шкале адаптивности.",
    fix: "Привязали расчет TTL к сроку каждой компетенции, развели SQL и вайбкодинг, убрали обязательное кросс-ревью из BARS и выверили документацию.",
  },
  {
    title: "4. Фильтры, CSP в dev-режиме и верстка 1440px",
    cause:
      "Фильтр критических разрывов не учитывал What-If, жесткий CSP в index.html ломал npm run dev, а 12 столбцов и селект сотрудника не помещались в 1440px.",
    fix: "Перенесли CSP в production-сборку (с form-action 'none'), починили фильтрацию и чипы возврата What-If, довели таблицу и шапку до 1440px.",
  },
];

const STAGES = [
  {
    stage: "Этап 1 (77258fa)",
    goal: "Фиксация контракта, методологии и Non-Goals",
    artifact: "AGENTS.md, SPEC.md, модель 3x12 и BARS 0-4",
    check: "Аудит полноты и согласованности требований",
  },
  {
    stage: "Этап 2 (ff92531)",
    goal: "Доменное ядро, синтетический датасет и расчеты",
    artifact: "src/domain/ (schema, dataset, analytics, export)",
    check: "tsc --noEmit + модульные тесты Vitest (TDD)",
  },
  {
    stage: "Этап 2.1 (d4a794d)",
    goal: "Исправление блокеров доменного аудита и экспорта",
    artifact: "Правки CSV/RBAC/TTL/BARS, тесты защиты CSV/JSON",
    check: "Независимый аудит формул и экспорта",
  },
  {
    stage: "Этап 3 (40f4716)",
    goal: "Интерактивный интерфейс, шторки и документация",
    artifact:
      "src/components/matrix/*, App.tsx, docs/METHODOLOGY_AND_GOVERNANCE.md, scripts/verify-ui.mjs",
    check: "Сборка Vite + браузер Chrome + аудит UI/UX",
  },
  {
    stage: "Этап 4 (32fa654)",
    goal: "Полировка 1440px, AI-лог, закрытие замечаний 20 ролей",
    artifact:
      "docs/EXECUTIVE_AI_LOG.md, AiLogView.tsx, правки RBAC и What-If",
    check: "20-ролевой аудит + npm run check",
  },
  {
    stage: "Этап 4.1 (текущий релизный)",
    goal: "Production-only CSP, чистота методологии, фильтры и самоаудит",
    artifact:
      "Плагин CSP в vite.config.ts, чистка BARS/SQL, усиление RBAC и dev-проверка",
    check: "Живой npm run dev + полный npm run check",
  },
];

export function AiLogView() {
  return (
    <article
      data-testid="ai-log-document"
      className="print-doc mx-auto flex max-w-4xl flex-col gap-5 py-2 text-[#1D1D1B]"
    >
      <header className="flex flex-col gap-1.5 border-b border-[#E5E5E3] pb-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge
            variant="outline"
            className="border-[#E5E5E3] bg-[#F7F7F6] text-xs font-medium text-[#4A4A46]"
          >
            1-страничный Executive AI Log · 2 минуты чтения
          </Badge>
          <Badge
            variant="outline"
            className="border-[#E5E5E3] bg-white text-xs text-[#4A4A46]"
          >
            Источник: docs/EXECUTIVE_AI_LOG.md
          </Badge>
        </div>
        <h2 className="text-2xl font-semibold tracking-tight text-[#1D1D1B]">
          AI-лог работы: ограничения, проверки и исправленные ошибки
        </h2>
        <p className="text-sm leading-relaxed text-[#4A4A46]">
          Честная выжимка о том, какие методологические решения и правила задал
          аналитик на старте, какие автопроверки держали качество и какие
          реальные ошибки модели выявили и исправили по ходу работы.
        </p>
      </header>

      {/* 1 & 2 side by side */}
      <div className="print-break-inside-avoid grid grid-cols-1 gap-3.5 md:grid-cols-2">
        <section className="flex flex-col gap-2.5 rounded-lg border border-[#E5E5E3] bg-[#F7F7F6] p-3.5">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[#1D1D1B]">
            <ShieldCheck className="size-4 text-[#2C5985]" />
            1. Решения аналитика и ограничения (SPEC.md)
          </h3>
          <ul className="flex flex-col gap-2 text-xs leading-relaxed text-[#4A4A46]">
            {START_RULES.map((rule) => (
              <li key={rule.title}>
                <strong className="text-[#1D1D1B]">{rule.title}:</strong>{" "}
                {rule.text}
              </li>
            ))}
          </ul>
        </section>

        <section className="flex flex-col gap-2.5 rounded-lg border border-[#E5E5E3] bg-white p-3.5">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[#1D1D1B]">
            <CheckCircle2 className="size-4 text-[#2C5985]" />
            2. Какие автопроверки держали качество
          </h3>
          <ul className="flex flex-col gap-2 text-xs leading-relaxed text-[#4A4A46]">
            <li>
              <strong className="text-[#1D1D1B]">
                4-уровневый конвейер npm run check:
              </strong>{" "}
              TypeScript strict -&gt; валидация контрактов Zod -&gt; модульные
              тесты Vitest по TDD (включая |A| = 0/1/2/3) -&gt; живой браузер
              Chrome.
            </li>
            <li>
              <strong className="text-[#1D1D1B]">
                Браузерная проверка (verify-ui.mjs и npm run dev):
              </strong>{" "}
              0 ошибок консоли, страницы, сети и внешних запросов;
              production-only CSP (с form-action &apos;none&apos;); проверка
              скачивания JSON и CSV в обеих ролях и скриншотов на 1440x900 и
              1366x768.
            </li>
            <li>
              <strong className="text-[#1D1D1B]">
                Предохранитель Two-Strike и аудиты:
              </strong>{" "}
              правило Two-Strike зафиксировано в AGENTS.md против правок наугад;
              на практике ошибки закрывались через падающие TDD-тесты и
              многоролевой аудит.
            </li>
          </ul>
        </section>
      </div>

      {/* 3. Four real AI mistakes */}
      <section className="print-break-inside-avoid flex flex-col gap-2.5">
        <h3 className="flex items-center gap-1.5 text-base font-semibold text-[#1D1D1B]">
          <Wrench className="size-4 text-[#2C5985]" />
          3. Четыре реальные ошибки ИИ, которые поймали и исправили
        </h3>

        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
          {AI_MISTAKES.map((item) => (
            <div
              key={item.title}
              className="flex flex-col gap-1.5 rounded-lg border border-[#E5E5E3] bg-white p-3 text-xs leading-relaxed"
            >
              <div className="font-semibold text-[#1D1D1B]">{item.title}</div>
              <p className="text-[#4A4A46]">
                <strong className="text-[#1D1D1B]">Что пошло не так:</strong>{" "}
                {item.cause}
              </p>
              <p className="text-[#4A4A46]">
                <strong className="text-[#1D1D1B]">Как исправили:</strong>{" "}
                {item.fix}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 4. Compact stage table */}
      <section className="print-break-inside-avoid flex flex-col gap-2">
        <h3 className="flex items-center gap-1.5 text-base font-semibold text-[#1D1D1B]">
          <FileCheck2 className="size-4 text-[#2C5985]" />
          4. Итоговый маршрут по этапам
        </h3>

        <div className="overflow-x-auto rounded-lg border border-[#E5E5E3]">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="bg-[#F7F7F6] text-[#4A4A46]">
              <tr>
                <th className="border-b border-[#E5E5E3] px-3 py-2 font-semibold">
                  Этап
                </th>
                <th className="border-b border-[#E5E5E3] px-3 py-2 font-semibold">
                  Цель
                </th>
                <th className="border-b border-[#E5E5E3] px-3 py-2 font-semibold">
                  Главный артефакт
                </th>
                <th className="border-b border-[#E5E5E3] px-3 py-2 font-semibold">
                  Чем проверен
                </th>
              </tr>
            </thead>
            <tbody>
              {STAGES.map((row) => (
                <tr
                  key={row.stage}
                  className="border-b border-[#E5E5E3] last:border-b-0"
                >
                  <td className="px-3 py-2 whitespace-nowrap font-medium text-[#1D1D1B]">
                    {row.stage}
                  </td>
                  <td className="px-3 py-2 text-[#1D1D1B]">{row.goal}</td>
                  <td className="px-3 py-2 text-[#4A4A46]">{row.artifact}</td>
                  <td className="px-3 py-2 text-[#4A4A46]">{row.check}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </article>
  );
}
