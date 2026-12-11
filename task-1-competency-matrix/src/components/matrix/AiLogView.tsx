import { ShieldAlert } from "lucide-react";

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
    fix: "Внедрили отдельные числовые колонки оценок и разрывов + счетчики закрытия Ядра, усилили экранирование формул (включая пробелы, табуляцию и переносы строк) и закрыли автотестами экспорта.",
  },
  {
    title: "2. Обход RBAC во вкладках, сбросе и карточке компетенции",
    cause:
      "В режиме сотрудника методология, сброс пустой таблицы, точные баллы и Bus Factor в карточке компетенции могли раскрывать чужие данные или сбрасывать роль.",
    fix: "Замкнули все вкладки, шторки, пресеты, сброс и экспорт на роль пользователя без раскрытия чужих оценок и закрепили автотестом в браузере Chrome.",
  },
  {
    title: "3. Смешение TTL и противоречия BARS / SQL",
    cause:
      "Проверка смешивала 180-дневный и 365-дневный TTL, дублировала SQL в вайбкодинге и оставляла обязательное кросс-ревью в шкале адаптивности.",
    fix: "Привязали расчет TTL к сроку каждой компетенции, развели SQL и вайбкодинг, убрали обязательное кросс-ревью из BARS и выверили документацию.",
  },
  {
    title: "4. Фильтры, политика безопасности и верстка 1440px",
    cause:
      "Фильтр критических разрывов не учитывал What-If, строгие сетевые ограничения мешали локальной отладке, а 12 столбцов и селект сотрудника не помещались в 1440px.",
    fix: "Настроили строгую политику безопасности только для итоговой сборки, починили фильтрацию и чипы возврата What-If, довели таблицу и шапку до 1440px.",
  },
];

const STAGES = [
  {
    stage: "Этап 1",
    goal: "Фиксация границ модели, шкал и правил оценки",
    artifact: "Спецификация матрицы 3x12 и шкалы BARS 0-4",
    check: "Аудит полноты и согласованности требований",
  },
  {
    stage: "Этап 2",
    goal: "Расчетное ядро, синтетический датасет и триггеры",
    artifact: "Модель данных, 10 аналитиков, формулы триггеров и экспорта",
    check: "Строгая проверка типов и модульные тесты расчетов",
  },
  {
    stage: "Этап 2.1",
    goal: "Закрытие дефектов доменного аудита и экспорта",
    artifact: "Правки CSV, RBAC-фильтров, TTL и шкал BARS",
    check: "Независимый аудит формул и безопасности выгрузок",
  },
  {
    stage: "Этап 3",
    goal: "Интерактивный интерфейс, шторки и методология",
    artifact: "Тепловая карта, шторки профиля/компетенции и документация",
    check: "Продуктовая сборка + проверка сценариев в Chrome",
  },
  {
    stage: "Этап 4",
    goal: "Многоролевой аудит и единый светлый минимализм",
    artifact: "Чистка лишних элементов, типографика Inter, AI-лог",
    check: "Многоролевой UX-аудит и полная сквозная проверка в браузере",
  },
];

export function AiLogView() {
  return (
    <article
      data-testid="ai-log-document"
      className="print-doc mx-auto flex max-w-4xl flex-col gap-6 py-4 text-[#111827]"
    >
      <header className="flex flex-col gap-2 border-b border-[#EAEAEA] pb-5">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#6B7280]">
          <span>Executive AI Log · Сопроводительный журнал</span>
        </div>
        <h2 className="text-2xl font-semibold tracking-tight text-[#111827]">
          AI-лог работы: ограничения, проверки и исправленные ошибки
        </h2>
        <p className="text-sm leading-relaxed text-[#4B5563]">
          Честная выжимка о том, какие методологические решения и правила задал
          аналитик на старте, какие автопроверки держали качество и какие
          реальные ошибки модели выявили и исправили по ходу работы.
        </p>
      </header>

      {/* 1 & 2 side by side: borderless hairline grid */}
      <div className="print-break-inside-avoid grid grid-cols-1 gap-6 border-b border-[#EAEAEA] pb-6 md:grid-cols-2 md:gap-8">
        <section className="flex flex-col gap-2.5">
          <h3 className="text-sm font-semibold text-[#111827]">
            1. Решения аналитика и ограничения
          </h3>
          <ul className="flex flex-col divide-y divide-[#F3F4F6] text-[13px] leading-relaxed text-[#374151]">
            {START_RULES.map((rule) => (
              <li key={rule.title} className="py-2 first:pt-0 last:pb-0">
                <strong className="font-medium text-[#111827]">
                  {rule.title}:
                </strong>{" "}
                {rule.text}
              </li>
            ))}
          </ul>
        </section>

        <section className="flex flex-col gap-2.5 md:border-l md:border-[#EAEAEA] md:pl-8">
          <h3 className="text-sm font-semibold text-[#111827]">
            2. Какие автопроверки держали качество
          </h3>
          <ul className="flex flex-col divide-y divide-[#F3F4F6] text-[13px] leading-relaxed text-[#374151]">
            <li className="py-2 first:pt-0">
              <strong className="font-medium text-[#111827]">
                4-уровневый конвейер качества:
              </strong>{" "}
              строгая проверка типов, валидация схемы данных, модульные тесты
              расчетов (включая крайние случаи) и сквозная проверка в живом
              браузере Chrome.
            </li>
            <li className="py-2">
              <strong className="font-medium text-[#111827]">
                Сквозная проверка интерфейса в Chrome:
              </strong>{" "}
              0 ошибок консоли, страницы и сети; строгая политика без внешних
              запросов; проверка скачивания JSON и CSV в обеих ролях на экранах
              1440x900 и 1366x768.
            </li>
            <li className="py-2 last:pb-0">
              <strong className="font-medium text-[#111827]">
                Предохранитель от правок наугад и аудиты:
              </strong>{" "}
              при повторном сбое останавливали кодинг и пересматривали модель; на
              практике ошибки закрывались через регрессионные тесты и независимую
              многоролевую проверку.
            </li>
          </ul>
        </section>
      </div>

      {/* 3. Four real AI mistakes */}
      <section className="print-break-inside-avoid flex flex-col gap-3 border-b border-[#EAEAEA] pb-6">
        <h3 className="text-base font-semibold tracking-tight text-[#111827]">
          3. Четыре реальные ошибки ИИ, которые поймали и исправили
        </h3>

        <div className="grid grid-cols-1 gap-x-8 gap-y-4 md:grid-cols-2">
          {AI_MISTAKES.map((item) => (
            <div
              key={item.title}
              className="flex flex-col gap-1 border-l-2 border-[#E5E7EB] pl-3.5 text-[13px] leading-relaxed"
            >
              <div className="flex items-center gap-1.5 font-semibold text-[#111827]">
                <ShieldAlert className="size-3.5 shrink-0 text-[#6B7280]" />
                {item.title}
              </div>
              <p className="text-[#4B5563]">
                <strong className="font-medium text-[#111827]">
                  Что пошло не так:
                </strong>{" "}
                {item.cause}
              </p>
              <p className="text-[#4B5563]">
                <strong className="font-medium text-[#111827]">
                  Как исправили:
                </strong>{" "}
                {item.fix}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 4. Compact hairline stage table */}
      <section className="print-break-inside-avoid flex flex-col gap-3">
        <h3 className="text-base font-semibold tracking-tight text-[#111827]">
          4. Итоговый маршрут по этапам
        </h3>

        <div className="overflow-x-auto border-y border-[#EAEAEA]">
          <table className="w-full border-collapse text-left text-[13px]">
            <thead className="bg-[#FAFAFA] text-xs text-[#4B5563]">
              <tr>
                <th className="border-b border-[#EAEAEA] px-3 py-2 font-medium">
                  Этап
                </th>
                <th className="border-b border-[#EAEAEA] px-3 py-2 font-medium">
                  Цель
                </th>
                <th className="border-b border-[#EAEAEA] px-3 py-2 font-medium">
                  Главный артефакт
                </th>
                <th className="border-b border-[#EAEAEA] px-3 py-2 font-medium">
                  Чем проверен
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAEAEA]">
              {STAGES.map((row) => (
                <tr key={row.stage}>
                  <td className="px-3 py-2 whitespace-nowrap font-medium text-[#111827] tabular-nums">
                    {row.stage}
                  </td>
                  <td className="px-3 py-2 text-[#111827]">{row.goal}</td>
                  <td className="px-3 py-2 text-[#4B5563]">{row.artifact}</td>
                  <td className="px-3 py-2 text-[#4B5563]">{row.check}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </article>
  );
}
