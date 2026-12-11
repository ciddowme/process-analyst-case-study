import { ShieldAlert } from "lucide-react";
import { pluralRu } from "@/lib/utils";
import { diffInUtcDays, evaluateMatrix } from "@/domain/analytics";
import type { MatrixDataset, RoleMode } from "@/domain/schema";

interface MethodologyViewProps {
  dataset: MatrixDataset;
  roleMode: RoleMode;
}

const VACANCY_MAPPING = [
  {
    requirement: "Jira + Confluence, ТЗ для IT, one-pager",
    competencyId: "it_jira_confluence",
  },
  {
    requirement: "Вайбкодинг (продвинутый уровень), поиск аномалий и прототипы",
    competencyId: "it_vibecoding",
  },
  {
    requirement: "Безопасное использование корпоративных ИИ-инструментов",
    competencyId: "it_llm_security",
  },
  {
    requirement: "Инициация и курирование проектов RPA и AI",
    competencyId: "it_rpa_ai",
  },
  {
    requirement: "BPMN 2.0 (As-Is/To-Be), владельцы процессов",
    competencyId: "fw_bpmn",
  },
  {
    requirement: "Узкие места, Lean, Kaizen, PDCA, TOC",
    competencyId: "fw_improvement",
  },
  {
    requirement:
      "Данные, SQL и 5 групп метрик (стоимость, скорость, автоматизация, качество/переделки, удовлетворенность)",
    competencyId: "fw_metrics",
  },
  {
    requirement: "Lean Six Sigma и количественный анализ дефектов",
    competencyId: "fw_six_sigma",
  },
  {
    requirement: "Критическое и системное мышление",
    competencyId: "soft_systems",
  },
  {
    requirement: "Организация рабочих групп разного уровня",
    competencyId: "soft_facilitation",
  },
  {
    requirement: "Структурность, краткость и емкость (one-pager)",
    competencyId: "soft_communication",
  },
  {
    requirement: "Коммуникабельность, адаптивность, стремление к обучению",
    competencyId: "soft_adaptability",
  },
] as const;

export function MethodologyView({ dataset, roleMode }: MethodologyViewProps) {
  const baseline = evaluateMatrix(dataset, []);
  const empById = new Map(dataset.employees.map((e) => [e.id, e]));
  const compById = new Map(dataset.competencies.map((c) => [c.id, c]));

  const leadCount = dataset.employees.filter((e) => e.grade === "Lead").length;
  const seniorCount = dataset.employees.filter(
    (e) => e.grade === "Senior"
  ).length;
  const middleCount = dataset.employees.filter(
    (e) => e.grade === "Middle"
  ).length;

  const coreComps = dataset.competencies.filter((c) => c.criticality === "core");
  const specComps = dataset.competencies.filter(
    (c) => c.criticality === "specialization"
  );

  const bfItems = baseline.triggers.busFactor.items;
  const critCount = baseline.triggers.criticalCoreGap.count;
  const critPeopleCount =
    baseline.triggers.criticalCoreGap.affectedEmployeeIds.length;
  const potentialItems = baseline.triggers.potentialCalibration.items;
  const staleAiIds = baseline.staleAiCalibrationEmployeeIds;
  const staleStdCount = baseline.staleStandardCalibrationEmployeeIds.length;
  const systemicItems = baseline.triggers.systemicFailure.items;

  const llmStat = baseline.competencyStats.it_llm_security;
  const llmCarrierNames = llmStat.carrierEmployeeIds
    .map((id) => empById.get(id)?.name ?? id)
    .join(", ");
  const rpaCarrierName =
    baseline.competencyStats.it_rpa_ai.carrierEmployeeIds
      .map((id) => empById.get(id)?.name ?? id)
      .join(", ") || "не назначен";

  return (
    <article
      data-testid="methodology-document"
      className="print-doc mx-auto flex max-w-4xl flex-col gap-6 py-4 text-[#111827]"
    >
      {/* Document title header */}
      <header className="flex flex-col gap-2 border-b border-[#EAEAEA] pb-5">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#6B7280]">
          <span>Сопроводительный документ</span>
          <span className="text-[#D1D5DB]">·</span>
          <span>
            Условная дата среза: {dataset.asOfDate} · {dataset.syntheticNotice}
          </span>
        </div>
        <h2 className="text-2xl font-semibold tracking-tight text-[#111827]">
          Методология и Governance матрицы компетенций
        </h2>
        <p className="text-sm leading-relaxed text-[#4B5563]">
          Прозрачная система оценки, контроля риска потери экспертизы и
          развития команды из {dataset.employees.length} процессных аналитиков (
          {leadCount} Lead, {seniorCount} Senior, {middleCount} Middle) без
          усреднения шкал и карательных метрик.
        </p>
      </header>

      {/* Section 1: Executive Summary (strict RBAC split) */}
      <section className="print-break-inside-avoid flex flex-col gap-3 border-b border-[#EAEAEA] pb-6">
        <h3 className="text-base font-semibold tracking-tight text-[#111827]">
          1. Executive Summary
        </h3>

        <p className="text-sm leading-relaxed text-[#374151]">
          Команда закрывает классический процессный анализ (BPMN 2.0,
          оптимизацию, расчет метрик), но имеет два концентрированных риска:
          отставание в безопасном применении инструментов ИИ и концентрацию
          редких специализаций на единичных носителях.
        </p>

        {roleMode === "manager" ? (
          <div className="grid grid-cols-1 gap-x-8 gap-y-5 pt-1 sm:grid-cols-2">
            <div className="border-l-2 border-[#DC2626]/40 pl-3.5 text-[13px]">
              <div className="flex items-center gap-1.5 font-semibold text-[#991B1B]">
                <ShieldAlert className="size-3.5 shrink-0" />
                Bus Factor &lt;= 1 ({bfItems.length}{" "}
                {pluralRu(
                  bfItems.length,
                  "зона риска",
                  "зоны риска",
                  "зон риска"
                )}
                )
              </div>
              <ul className="mt-2 flex flex-col gap-1.5 leading-relaxed text-[#374151]">
                {bfItems.map((item) => {
                  const carrierNames = baseline.competencyStats[
                    item.competencyId
                  ].carrierEmployeeIds
                    .map((id) => empById.get(id)?.name ?? id)
                    .join(", ");
                  const comp = compById.get(item.competencyId);
                  return (
                    <li key={item.competencyId}>
                      <strong className="font-medium text-[#111827]">
                        {item.competencyName}:
                      </strong>{" "}
                      {item.carriersCount}{" "}
                      {pluralRu(
                        item.carriersCount,
                        "носитель",
                        "носителя",
                        "носителей"
                      )}{" "}
                      3+ ({carrierNames}
                      {item.competencyId === "fw_six_sigma" && comp
                        ? `; для Six Sigma действует ${comp.ttlMonths}-месячный TTL, оценка актуальна`
                        : ""}
                      ).
                    </li>
                  );
                })}
                <li className="text-[#4B5563]">
                  Пограничный риск Ядра: «Безопасная работа с корпоративными
                  LLM и гигиена данных» опирается на {llmStat.carriersCount}{" "}
                  носителей 3+ ({llmCarrierNames}).
                </li>
                <li>
                  <strong className="font-medium text-[#111827]">
                    Приоритет N1 на 1-on-1 ({rpaCarrierName}):
                  </strong>{" "}
                  единственный носитель 3+ по пилотам RPA/AI и уровень 4 по
                  вайбкодингу, но не пройдена ресертификация по новым
                  DLP-политикам LLM.
                </li>
              </ul>
            </div>

            <div className="border-l-2 border-[#E5E7EB] pl-3.5 text-[13px]">
              <div className="font-semibold text-[#111827]">
                Разрывы Ядра и системные провалы
              </div>
              <ul className="mt-2 flex flex-col gap-1.5 leading-relaxed text-[#374151]">
                <li>
                  <strong className="font-medium text-[#111827]">
                    Критические разрывы Ядра (Gap &gt;= 2):
                  </strong>{" "}
                  {critCount}{" "}
                  {pluralRu(critCount, "разрыв", "разрыва", "разрывов")} у{" "}
                  {critPeopleCount}{" "}
                  {pluralRu(
                    critPeopleCount,
                    "аналитика",
                    "аналитиков",
                    "аналитиков"
                  )}{" "}
                  (
                  {baseline.triggers.criticalCoreGap.affectedEmployeeIds
                    .map((id) => empById.get(id)?.name ?? id)
                    .join(", ")}
                  ).
                </li>
                <li>
                  <strong className="font-medium text-[#111827]">
                    Системный провал команды:
                  </strong>{" "}
                  {systemicItems
                    .map(
                      (i) =>
                        `${i.competencyName} (${i.underTargetCount} из ${i.activeCount} ниже цели)`
                    )
                    .join("; ")}
                  .
                </li>
              </ul>
            </div>

            <div className="border-l-2 border-[#255384]/40 pl-3.5 text-[13px]">
              <div className="font-semibold text-[#1E3A5F]">
                Калибровка потенциала ({potentialItems.length}{" "}
                {pluralRu(
                  potentialItems.length,
                  "кандидат",
                  "кандидата",
                  "кандидатов"
                )}
                )
              </div>
              <ul className="mt-2 flex flex-col gap-1 leading-relaxed text-[#374151]">
                {potentialItems.map((item) => (
                  <li key={item.employeeId}>
                    <strong className="font-medium text-[#111827]">
                      {item.employeeName}
                    </strong>{" "}
                    (переход с {item.currentGrade} на {item.nextGrade}): Ядро{" "}
                    {item.coreClosedCount} из {coreComps.length}, превышено{" "}
                    {item.exceededCoreCompetencyIds.length} растущих
                    компетенций, TTL актуален.
                  </li>
                ))}
              </ul>
              <p className="mt-1.5 text-xs text-[#4B5563]">
                Только повод для калибровочной комиссии; не дает
                автоматического повышения без бизнес-результата, роли и бюджета
                ФОТ.
              </p>
            </div>

            <div className="border-l-2 border-[#D97706]/50 pl-3.5 text-[13px]">
              <div className="font-semibold text-[#92400E]">
                Устаревшая AI-калибровка &gt;180 дн. ({staleAiIds.length}{" "}
                {pluralRu(
                  staleAiIds.length,
                  "аналитик",
                  "аналитика",
                  "аналитиков"
                )}
                )
              </div>
              <ul className="mt-2 flex flex-col gap-1 leading-relaxed text-[#374151]">
                {staleAiIds.map((id) => {
                  const emp = empById.get(id);
                  const daysPassed = emp
                    ? diffInUtcDays(dataset.asOfDate, emp.lastCalibrationDate)
                    : 0;
                  const overdueDays = Math.max(0, daysPassed - 180);
                  return (
                    <li key={id}>
                      <strong className="font-medium text-[#111827]">
                        {emp?.name}
                      </strong>{" "}
                      ({emp?.grade}): дата {emp?.lastCalibrationDate}, прошло{" "}
                      {daysPassed} дн. с даты калибровки (просрочка сверх
                      180-дневного порога AI-TTL составляет {overdueDays} дн.).
                    </li>
                  );
                })}
              </ul>
              <p className="mt-1.5 text-xs text-[#4B5563]">
                В прототипе хранится одна дата калибровки на сотрудника:
                просрочка &gt;180 дн. затрагивает только 6-месячные AI-навыки, а
                оценки методик с TTL 12 мес. (включая Six Sigma) актуальны.
              </p>
            </div>
          </div>
        ) : (
          <div
            data-testid="methodology-employee-summary"
            className="grid grid-cols-1 gap-x-8 gap-y-5 pt-1 sm:grid-cols-2"
          >
            <div className="border-l-2 border-[#DC2626]/40 pl-3.5 text-[13px]">
              <div className="flex items-center gap-1.5 font-semibold text-[#991B1B]">
                <ShieldAlert className="size-3.5 shrink-0" />
                Фокусы устойчивости (обезличенно)
              </div>
              <ul className="mt-2 flex flex-col gap-1.5 leading-relaxed text-[#374151]">
                {bfItems.map((item) => (
                  <li key={item.competencyId}>
                    <strong className="font-medium text-[#111827]">
                      {item.competencyName}:
                    </strong>{" "}
                    требуется развитие резервирования в команде.
                  </li>
                ))}
                <li className="text-[#4B5563]">
                  Пограничная зона Ядра: «Безопасная работа с корпоративными LLM
                  и гигиена данных».
                </li>
              </ul>
            </div>

            <div className="border-l-2 border-[#E5E7EB] pl-3.5 text-[13px]">
              <div className="font-semibold text-[#111827]">
                Командные фокусы обучения (обезличенно)
              </div>
              <ul className="mt-2 flex flex-col gap-1.5 leading-relaxed text-[#374151]">
                <li>
                  <strong className="font-medium text-[#111827]">
                    Системные фокусы Ядра:
                  </strong>{" "}
                  {systemicItems
                    .map(
                      (i) =>
                        `${i.competencyName} (${i.underTargetCount} из ${i.activeCount} ниже цели)`
                    )
                    .join("; ")}
                  .
                </li>
                <li>
                  <strong className="font-medium text-[#111827]">
                    Критические разрывы Ядра (Gap &gt;= 2):
                  </strong>{" "}
                  {critCount}{" "}
                  {pluralRu(critCount, "разрыв", "разрыва", "разрывов")} по
                  команде в целом (индивидуальные списки доступны только в своем
                  профиле).
                </li>
              </ul>
            </div>

            <div className="border-l-2 border-[#D97706]/50 pl-3.5 text-[13px]">
              <div className="font-semibold text-[#92400E]">
                Актуальность калибровки по команде (обезличенно)
              </div>
              <ul className="mt-2 flex flex-col gap-1 leading-relaxed text-[#374151]">
                <li>
                  AI-калибровка (&gt;180 дн.) требует обновления у{" "}
                  <strong className="font-medium text-[#111827]">
                    {staleAiIds.length} из {dataset.employees.length}
                  </strong>{" "}
                  аналитиков.
                </li>
                <li>
                  Годовая калибровка (TTL 12 мес., 365 дн.) актуальна у{" "}
                  <strong className="font-medium text-[#111827]">
                    {dataset.employees.length - staleStdCount} из{" "}
                    {dataset.employees.length}
                  </strong>{" "}
                  аналитиков.
                </li>
              </ul>
            </div>

            <div className="border-l-2 border-[#255384]/40 pl-3.5 text-[13px]">
              <div className="font-semibold text-[#1E3A5F]">
                Приватность и фокус развития
              </div>
              <p className="mt-2 leading-relaxed text-[#4B5563]">
                В режиме сотрудника скрыты чужие индивидуальные оценки, статус
                Bus Factor, статусы TTL коллег и управленческие сигналы
                потенциала. Свои зоны роста и список коллег уровня 3-4 для
                добровольной консультации доступны в личной карточке.
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Section 2: Methodology (2 min) */}
      <section className="print-break-inside-avoid flex flex-col gap-3 border-b border-[#EAEAEA] pb-6">
        <h3 className="text-base font-semibold tracking-tight text-[#111827]">
          2. Методология: {dataset.competencies.length} компетенций, шкала BARS
          0-4 и пороги триггеров
        </h3>

        <p className="text-sm leading-relaxed text-[#374151]">
          Вместо размножения узких должностных профилей используется единая
          опорная матрица из {dataset.categories.length} категорий и{" "}
          {dataset.competencies.length} компетенций со 100% связью с
          требованиями к роли «Процессный аналитик Senior».{" "}
          {coreComps.length} компетенций образуют обязательное{" "}
          <strong className="font-medium text-[#111827]">Ядро</strong>,{" "}
          {specComps.length} компетенции (
          {specComps.map((c) => c.shortName).join(" и ")}) выделены в{" "}
          <strong className="font-medium text-[#111827]">Специализацию</strong>{" "}
          с командным требованием минимум 2 носителей уровня 3+.
        </p>

        <ul className="flex flex-col divide-y divide-[#F3F4F6] text-[13px] leading-relaxed text-[#374151]">
          <li className="py-2 first:pt-0">
            <strong className="font-medium text-[#111827]">
              Запрет на усреднение шкалы:
            </strong>{" "}
            уровни 0-4 являются порядковой (ordinal) шкалой. Переходы между
            ступенями нелинейны, поэтому средние баллы (3.1/4) и проценты
            покрытия (85%) исключены. Все триггеры строго счетные и булевы.
          </li>
          <li className="py-2">
            <strong className="font-medium text-[#111827]">
              Разделение уровня 3 и менторства:
            </strong>{" "}
            в хард-компетенциях уровень 3 означает автономное индивидуальное
            мастерство на сложных сквозных задачах без необходимости
            наставничества или подшефных. SQL и выгрузки сфокусированы в
            метриках, а вайбкодинг - в ИИ-ассистированном поиске аномалий и
            прототипировании.
          </li>
          <li className="py-2">
            <strong className="font-medium text-[#111827]">
              Софт-шкала по масштабу влияния:
            </strong>{" "}
            от 0 (не проявлено) через 1 (личная задача), 2 (своя команда) и 3
            (кросс-функциональные рабочие группы) к 4 (уровень компании и
            дирекций).
          </li>
          <li className="py-2">
            <strong className="font-medium text-[#111827]">
              Нет «идеала = все четверки»:
            </strong>{" "}
            даже у Lead уровень 4 требуется только в 5 архитектурно-лидерских
            компетенциях (BPMN 2.0, оптимизация, системное мышление, фасилитация,
            коммуникация).
          </li>
          <li className="py-2 last:pb-0">
            <strong className="font-medium text-[#111827]">
              Правила и пороги 4 триггеров:
            </strong>{" "}
            Bus Factor &lt;= 1 (0 или 1 носитель уровня 3-4); критический разрыв
            Ядра (Gap &gt;= 2 в любой из {coreComps.length} компетенций Ядра);
            системный провал (не менее половины активного состава с округлением
            вверх, минимум 2 человека, при 3 и более активных сотрудниках);
            калибровка потенциала (закрыто{" "}
            <span className="font-mono text-[#111827]">
              {coreComps.length}/{coreComps.length}
            </span>{" "}
            Ядра + превышение цели следующего грейда по{" "}
            <span className="font-mono text-[#111827]">&gt;=5/10</span> растущим
            компетенциям для перехода с Middle на Senior или по{" "}
            <span className="font-mono text-[#111827]">&gt;=3/5</span> для
            перехода с Senior на Lead + актуальный TTL).
          </li>
        </ul>

        {/* Compact hairline vacancy-to-competency traceability table */}
        <div className="overflow-x-auto border-y border-[#EAEAEA]">
          <table className="w-full border-collapse text-left text-[13px]">
            <thead className="bg-[#FAFAFA] text-xs text-[#4B5563]">
              <tr>
                <th className="border-b border-[#EAEAEA] px-3 py-2 font-medium">
                  Требование вакансии
                </th>
                <th className="border-b border-[#EAEAEA] px-3 py-2 font-medium">
                  Компетенция в матрице
                </th>
                <th className="border-b border-[#EAEAEA] px-2.5 py-2 whitespace-nowrap font-medium">
                  Статус · TTL
                </th>
                <th className="border-b border-[#EAEAEA] px-2.5 py-2 whitespace-nowrap font-medium">
                  M / S / L
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAEAEA]">
              {VACANCY_MAPPING.map((row) => {
                const comp = compById.get(row.competencyId);
                if (!comp) return null;
                return (
                  <tr key={comp.id}>
                    <td className="px-3 py-1.5 text-[#4B5563]">
                      {row.requirement}
                    </td>
                    <td className="px-3 py-1.5 font-medium text-[#111827]">
                      {comp.name}
                    </td>
                    <td className="px-2.5 py-1.5 whitespace-nowrap text-[#4B5563] tabular-nums">
                      {comp.criticality === "core" ? "Ядро" : "Спец."} ·{" "}
                      {comp.ttlMonths} мес.
                    </td>
                    <td className="px-2.5 py-1.5 whitespace-nowrap font-mono text-[#111827] tabular-nums">
                      {comp.targets.Middle}/{comp.targets.Senior}/
                      {comp.targets.Lead}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Section 3: Governance & Ethics (2 min) */}
      <section className="print-break-inside-avoid flex flex-col gap-3 border-b border-[#EAEAEA] pb-6">
        <h3 className="text-base font-semibold tracking-tight text-[#111827]">
          3. Governance и этика применения
        </h3>

        <div className="grid grid-cols-1 gap-6 pt-1 sm:grid-cols-2 sm:gap-8">
          <div className="text-[13px] leading-relaxed">
            <h4 className="font-semibold text-[#111827]">
              Калибровка по артефактам и TTL
            </h4>
            <ul className="mt-2 flex flex-col divide-y divide-[#F3F4F6] text-[#4B5563]">
              <li className="py-1.5 first:pt-0">
                <strong className="font-medium text-[#111827]">
                  3-шаговый цикл каждые 6 месяцев:
                </strong>{" "}
                самооценка со ссылками на артефакты, затем валидация
                Lead/руководителем практики по BARS и калибровочная сессия.
                Руководитель практики (11-я роль вне таблицы) оценивает грейд
                Lead.
              </li>
              <li className="py-1.5">
                <strong className="font-medium text-[#111827]">
                  Внеплановая калибровка:
                </strong>{" "}
                после испытательного срока или по инициативе аналитика после
                крупного подтверждающего артефакта.
              </li>
              <li className="py-1.5">
                <strong className="font-medium text-[#111827]">
                  Разнесение с премированием на 1-2 месяца:
                </strong>{" "}
                калибровка проводится отдельно от цикла пересмотра премий и
                окладов, чтобы не искажать оценки развития.
              </li>
              <li className="py-1.5">
                <strong className="font-medium text-[#111827]">
                  Право на артефакт и устойчивое отставание:
                </strong>{" "}
                при споре уровень фиксируется по артефакту и BARS; если
                отставание по Ядру держится 2+ цикла подряд, запускается
                адресный план выравнивания или смена участка/роли.
              </li>
              <li className="py-1.5 last:pb-0">
                <strong className="font-medium text-[#111827]">
                  Дифференцированный TTL и предохранитель:
                </strong>{" "}
                6 месяцев (180 дн.) для AI-навыков, 12 месяцев (365 дн.) для
                остальных; просрочка блокирует «Калибровку потенциала».
              </li>
            </ul>
          </div>

          <div className="text-[13px] leading-relaxed sm:border-l sm:border-[#EAEAEA] sm:pl-8">
            <h4 className="font-semibold text-[#111827]">
              Защита от карательного сценария, Senior IC и RBAC
            </h4>
            <ul className="mt-2 flex flex-col divide-y divide-[#F3F4F6] text-[#4B5563]">
              <li className="py-1.5 first:pt-0">
                <strong className="font-medium text-[#111827]">
                  Нет автосвязи с C&amp;B:
                </strong>{" "}
                матрица не используется для депремирования или ранжирования на
                сокращение и не дает автоматического повышения без
                бизнес-результата, роли и бюджета ФОТ.
              </li>
              <li className="py-1.5">
                <strong className="font-medium text-[#111827]">
                  Явная гарантия для Senior IC:
                </strong>{" "}
                участие носителей уровня 3 в кросс-ревью и парной работе
                добровольно; отказ от менторства и кросс-ревью не снижает ни
                хард-уровень 3, ни софт-оценку «Адаптивность и обмен».
              </li>
              <li className="py-1.5">
                <strong className="font-medium text-[#111827]">
                  Ответственность за системный провал:
                </strong>{" "}
                падение не менее половины активного состава (при 3+ активных) в
                Ядре является задачей руководителя по обучению, а не виной
                аналитиков.
              </li>
              <li className="py-1.5 last:pb-0">
                <strong className="font-medium text-[#111827]">
                  Приватность RBAC:
                </strong>{" "}
                сотрудник видит только свой профиль, обезличенные фокусы команды
                и имена экспертов 3-4 без точных баллов и Bus Factor. В
                статическом прототипе клиентский RBAC моделирует серверное
                разграничение прав.
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* Section 4: Playbook (1-2 min) */}
      <section className="print-break-inside-avoid flex flex-col gap-3">
        <h3 className="text-base font-semibold tracking-tight text-[#111827]">
          4. Как использовать карту в работе команды
        </h3>

        <ol className="flex flex-col divide-y divide-[#F3F4F6] border-t border-[#EAEAEA] pt-2 text-[13px] leading-relaxed text-[#374151]">
          <li className="py-2 first:pt-1">
            <strong className="font-medium text-[#111827]">
              1. Проведение 1-on-1 и план развития:
            </strong>{" "}
            открыть карточку сотрудника, нажать «Скопировать повестку 1-on-1» и
            поставить в фокус закрытие критических разрывов Ядра (Gap &gt;= 2)
            или зон роста на уровень 3{" "}
            {roleMode === "manager"
              ? `(приоритет N1: ресертификация по ИБ LLM для носителя RPA/AI - ${rpaCarrierName})`
              : "(приоритет N1: закрытие личных разрывов Ядра и актуальность AI-калибровки)"}
            .
          </li>
          <li className="py-2">
            <strong className="font-medium text-[#111827]">
              2. Стресс-тест отпуска и ротации:
            </strong>{" "}
            перед длительным отсутствием ключевого аналитика переключить
            тумблер What-If на его строке и по плашке What-If Diff проверить
            новые риски Bus Factor = 1 или 0.
          </li>
          <li className="py-2">
            <strong className="font-medium text-[#111827]">
              3. Запуск командного обучения:
            </strong>{" "}
            компетенции с триггером «Системный провал команды» (
            {systemicItems
              .map(
                (i) =>
                  `${i.competencyName} - ${i.underTargetCount} из ${i.activeCount}`
              )
              .join(", ")}
            ) вынести на практический воркшоп с разбором реальных обезличенных
            кейсов.
          </li>
          <li className="py-2">
            <strong className="font-medium text-[#111827]">
              4. Аргументированный найм:
            </strong>{" "}
            {roleMode === "manager"
              ? `устойчивый Bus Factor = 1 по специализациям (${bfItems.map((i) => i.competencyName).join(", ")})`
              : `фокусы устойчивости по специализациям (${bfItems.map((i) => i.competencyName).join(", ")})`}{" "}
            формирует доказательные требования к следующей вакансии.
          </li>
          <li className="py-2 last:pb-0">
            <strong className="font-medium text-[#111827]">
              5. Калибровка потенциала роста:
            </strong>{" "}
            руководитель видит кандидатов с закрытым {coreComps.length}/
            {coreComps.length} Ядром и актуальным TTL заранее, снижая риск
            выгорания и субъективных решений.
          </li>
        </ol>
      </section>
    </article>
  );
}
