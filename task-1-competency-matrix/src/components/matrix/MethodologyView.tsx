import {
  CheckCircle2,
  Clock,
  ShieldAlert,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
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
      className="print-doc mx-auto flex max-w-4xl flex-col gap-5 py-2 text-[#1D1D1B]"
    >
      {/* Document title header */}
      <header className="flex flex-col gap-2 border-b border-[#E5E5E3] pb-4">
        <div className="flex flex-wrap items-center gap-2">
          <Badge
            variant="outline"
            className="border-[#E5E5E3] bg-[#F7F7F6] text-xs font-medium text-[#4A4A46]"
          >
            Правило 7 минут · Сопроводительный документ
          </Badge>
          <Badge
            variant="outline"
            className="border-[#E5E5E3] bg-white text-xs text-[#4A4A46]"
          >
            Условная дата среза: {dataset.asOfDate} · {dataset.syntheticNotice}
          </Badge>
        </div>
        <h2 className="text-2xl font-semibold tracking-tight text-[#1D1D1B]">
          Методология и Governance матрицы компетенций
        </h2>
        <p className="text-sm leading-relaxed text-[#4A4A46]">
          Прозрачная система оценки, контроля риска потери экспертизы и
          развития команды из {dataset.employees.length} процессных аналитиков (
          {leadCount} Lead, {seniorCount} Senior, {middleCount} Middle) без
          усреднения шкал и карательных метрик.
        </p>
      </header>

      {/* Section 1: Executive Summary (strict RBAC split) */}
      <section className="print-break-inside-avoid flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-lg font-semibold text-[#1D1D1B]">
            1. Executive Summary
          </h3>
          <span className="text-xs font-medium text-[#4A4A46]">1 минута</span>
        </div>

        <p className="text-sm leading-relaxed text-[#1D1D1B]">
          Команда закрывает классический процессный анализ (BPMN 2.0,
          оптимизацию, расчет метрик), но имеет два концентрированных риска:
          отставание в безопасном применении инструментов ИИ и концентрацию
          редких специализаций на единичных носителях.
        </p>

        {roleMode === "manager" ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-[#E5E5E3] bg-[#F7F7F6] p-3.5 text-xs">
              <div className="flex items-center gap-1.5 font-semibold text-[#7F1D1D]">
                <ShieldAlert className="size-4" />
                Bus Factor &lt;= 1 ({bfItems.length}{" "}
                {pluralRu(
                  bfItems.length,
                  "зона риска",
                  "зоны риска",
                  "зон риска"
                )}
                )
              </div>
              <ul className="mt-2 flex flex-col gap-1.5 text-[#1D1D1B]">
                {bfItems.map((item) => {
                  const carrierNames = baseline.competencyStats[
                    item.competencyId
                  ].carrierEmployeeIds
                    .map((id) => empById.get(id)?.name ?? id)
                    .join(", ");
                  const comp = compById.get(item.competencyId);
                  return (
                    <li key={item.competencyId}>
                      <strong>{item.competencyName}</strong>:{" "}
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
                <li className="text-[#4A4A46]">
                  Пограничный риск Ядра: «Безопасная работа с корпоративными
                  LLM и гигиена данных» опирается на {llmStat.carriersCount}{" "}
                  носителей 3+ ({llmCarrierNames}).
                </li>
                <li className="text-[#1D1D1B]">
                  <strong>Приоритет N1 на 1-on-1 ({rpaCarrierName}):</strong>{" "}
                  единственный носитель 3+ по пилотам RPA/AI и уровень 4 по
                  вайбкодингу, но не пройдена ресертификация по новым
                  DLP-политикам LLM.
                </li>
              </ul>
            </div>

            <div className="rounded-lg border border-[#E5E5E3] bg-[#F7F7F6] p-3.5 text-xs">
              <div className="flex items-center gap-1.5 font-semibold text-[#1D1D1B]">
                <Users className="size-4 text-[#2C5985]" />
                Разрывы Ядра и системные провалы
              </div>
              <ul className="mt-2 flex flex-col gap-1.5 text-[#1D1D1B]">
                <li>
                  <strong>Критические разрывы Ядра (Gap &gt;= 2):</strong>{" "}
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
                  <strong>Системный провал команды:</strong>{" "}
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

            <div className="rounded-lg border border-[#E5E5E3] bg-[#F7F7F6] p-3.5 text-xs">
              <div className="flex items-center gap-1.5 font-semibold text-[#132B4A]">
                <CheckCircle2 className="size-4 text-[#2C5985]" />
                Калибровка потенциала ({potentialItems.length}{" "}
                {pluralRu(
                  potentialItems.length,
                  "кандидат",
                  "кандидата",
                  "кандидатов"
                )}
                )
              </div>
              <ul className="mt-2 flex flex-col gap-1 text-[#1D1D1B]">
                {potentialItems.map((item) => (
                  <li key={item.employeeId}>
                    <strong>{item.employeeName}</strong> ({item.currentGrade}{" "}
                    -&gt; {item.nextGrade}): Ядро {item.coreClosedCount} из{" "}
                    {coreComps.length}, превышено{" "}
                    {item.exceededCoreCompetencyIds.length} растущих
                    компетенций, TTL актуален.
                  </li>
                ))}
              </ul>
              <p className="mt-1.5 text-[11px] text-[#4A4A46]">
                Только повод для калибровочной комиссии; не дает
                автоматического повышения без бизнес-результата, роли и бюджета
                ФОТ.
              </p>
            </div>

            <div className="rounded-lg border border-[#E5E5E3] bg-[#F7F7F6] p-3.5 text-xs">
              <div className="flex items-center gap-1.5 font-semibold text-[#78350F]">
                <Clock className="size-4" />
                Устаревшая AI-калибровка &gt;180 дн. ({staleAiIds.length}{" "}
                {pluralRu(
                  staleAiIds.length,
                  "аналитик",
                  "аналитика",
                  "аналитиков"
                )}
                )
              </div>
              <ul className="mt-2 flex flex-col gap-1 text-[#1D1D1B]">
                {staleAiIds.map((id) => {
                  const emp = empById.get(id);
                  const daysPassed = emp
                    ? diffInUtcDays(dataset.asOfDate, emp.lastCalibrationDate)
                    : 0;
                  const overdueDays = Math.max(0, daysPassed - 180);
                  return (
                    <li key={id}>
                      <strong>{emp?.name}</strong> ({emp?.grade}): дата{" "}
                      {emp?.lastCalibrationDate}, прошло {daysPassed} дн. с даты
                      калибровки (просрочка сверх 180-дневного порога AI-TTL
                      составляет {overdueDays} дн.).
                    </li>
                  );
                })}
              </ul>
              <p className="mt-1.5 text-[11px] text-[#4A4A46]">
                В прототипе хранится одна дата калибровки на сотрудника:
                просрочка &gt;180 дн. затрагивает только 6-месячные AI-навыки, а
                оценки методик с TTL 12 мес. (включая Six Sigma) актуальны.
              </p>
            </div>
          </div>
        ) : (
          <div
            data-testid="methodology-employee-summary"
            className="grid grid-cols-1 gap-3 sm:grid-cols-2"
          >
            <div className="rounded-lg border border-[#E5E5E3] bg-[#F7F7F6] p-3.5 text-xs">
              <div className="flex items-center gap-1.5 font-semibold text-[#7F1D1D]">
                <ShieldAlert className="size-4" />
                Фокусы устойчивости (обезличенно)
              </div>
              <ul className="mt-2 flex flex-col gap-1.5 text-[#1D1D1B]">
                {bfItems.map((item) => (
                  <li key={item.competencyId}>
                    <strong>{item.competencyName}</strong>: требуется развитие
                    резервирования в команде.
                  </li>
                ))}
                <li className="text-[#4A4A46]">
                  Пограничная зона Ядра: «Безопасная работа с корпоративными LLM
                  и гигиена данных».
                </li>
              </ul>
            </div>

            <div className="rounded-lg border border-[#E5E5E3] bg-[#F7F7F6] p-3.5 text-xs">
              <div className="flex items-center gap-1.5 font-semibold text-[#1D1D1B]">
                <Users className="size-4 text-[#2C5985]" />
                Командные фокусы обучения (обезличенно)
              </div>
              <ul className="mt-2 flex flex-col gap-1.5 text-[#1D1D1B]">
                <li>
                  <strong>Системные фокусы Ядра:</strong>{" "}
                  {systemicItems
                    .map(
                      (i) =>
                        `${i.competencyName} (${i.underTargetCount} из ${i.activeCount} ниже цели)`
                    )
                    .join("; ")}
                  .
                </li>
                <li>
                  <strong>Критические разрывы Ядра (Gap &gt;= 2):</strong>{" "}
                  {critCount}{" "}
                  {pluralRu(critCount, "разрыв", "разрыва", "разрывов")} по
                  команде в целом (индивидуальные списки доступны только в своем
                  профиле).
                </li>
              </ul>
            </div>

            <div className="rounded-lg border border-[#E5E5E3] bg-[#F7F7F6] p-3.5 text-xs">
              <div className="flex items-center gap-1.5 font-semibold text-[#78350F]">
                <Clock className="size-4" />
                Актуальность калибровки по команде (обезличенно)
              </div>
              <ul className="mt-2 flex flex-col gap-1 text-[#1D1D1B]">
                <li>
                  AI-калибровка (&gt;180 дн.) требует обновления у{" "}
                  <strong>
                    {staleAiIds.length} из {dataset.employees.length}
                  </strong>{" "}
                  аналитиков.
                </li>
                <li>
                  Годовая калибровка (TTL 12 мес., 365 дн.) актуальна у{" "}
                  <strong>
                    {dataset.employees.length - staleStdCount} из{" "}
                    {dataset.employees.length}
                  </strong>{" "}
                  аналитиков.
                </li>
              </ul>
            </div>

            <div className="rounded-lg border border-[#E5E5E3] bg-[#F7F7F6] p-3.5 text-xs">
              <div className="flex items-center gap-1.5 font-semibold text-[#132B4A]">
                <CheckCircle2 className="size-4 text-[#2C5985]" />
                Приватность и фокус развития
              </div>
              <p className="mt-2 leading-relaxed text-[#4A4A46]">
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
      <section className="print-break-inside-avoid flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-lg font-semibold text-[#1D1D1B]">
            2. Методология: {dataset.competencies.length} компетенций, шкала
            BARS 0-4 и пороги триггеров
          </h3>
          <span className="text-xs font-medium text-[#4A4A46]">2 минуты</span>
        </div>

        <p className="text-sm leading-relaxed text-[#1D1D1B]">
          Вместо размножения узких должностных профилей используется единая
          опорная матрица из {dataset.categories.length} категорий и{" "}
          {dataset.competencies.length} компетенций со 100% связью с
          требованиями к роли «Процессный аналитик Senior».{" "}
          {coreComps.length} компетенций образуют обязательное{" "}
          <strong>Ядро</strong>, {specComps.length} компетенции (
          {specComps.map((c) => c.shortName).join(" и ")}) выделены в{" "}
          <strong>Специализацию</strong> с командным требованием минимум 2
          носителей уровня 3+.
        </p>

        <div className="rounded-lg border border-[#E5E5E3] bg-white p-3.5 text-xs leading-relaxed text-[#1D1D1B]">
          <ul className="flex flex-col gap-2">
            <li>
              <strong>Запрет на усреднение шкалы:</strong> уровни 0-4 являются
              порядковой (ordinal) шкалой. Переходы между ступенями нелинейны,
              поэтому средние баллы (3.1/4) и проценты покрытия (85%)
              исключены. Все триггеры строго счетные и булевы.
            </li>
            <li>
              <strong>Разделение уровня 3 и менторства:</strong> в
              хард-компетенциях уровень 3 означает автономное индивидуальное
              мастерство на сложных сквозных задачах без необходимости
              наставничества или подшефных. SQL и выгрузки сфокусированы в
              метриках, а вайбкодинг - в ИИ-ассистированном поиске аномалий и
              прототипировании.
            </li>
            <li>
              <strong>Софт-шкала по масштабу влияния:</strong> 0 (не проявлено)
              -&gt; 1 (личная задача) -&gt; 2 (своя команда) -&gt; 3
              (кросс-функциональные рабочие группы) -&gt; 4 (уровень компании и
              дирекций).
            </li>
            <li>
              <strong>Нет «идеала = все четверки»:</strong> даже у Lead уровень
              4 требуется только в 5 архитектурно-лидерских компетенциях (BPMN
              2.0, оптимизация, системное мышление, фасилитация, коммуникация).
            </li>
            <li>
              <strong>Правила и пороги 4 триггеров:</strong> Bus Factor &lt;= 1
              (0 или 1 носитель уровня 3-4); критический разрыв Ядра (Gap
              &gt;= 2 в любой из {coreComps.length} компетенций Ядра); системный
              провал (не менее половины активного состава с округлением вверх,
              минимум 2 человека, при 3 и более активных сотрудниках);
              калибровка потенциала (закрыто{" "}
              <span className="font-mono">
                {coreComps.length}/{coreComps.length}
              </span>{" "}
              Ядра + превышение цели следующего грейда по{" "}
              <span className="font-mono">&gt;=5/10</span> растущим
              компетенциям для Middle -&gt; Senior или по{" "}
              <span className="font-mono">&gt;=3/5</span> для Senior -&gt; Lead
              + актуальный TTL).
            </li>
          </ul>
        </div>

        {/* Compact vacancy-to-competency traceability table */}
        <div className="overflow-x-auto rounded-lg border border-[#E5E5E3]">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="bg-[#F7F7F6] text-[#4A4A46]">
              <tr>
                <th className="border-b border-[#E5E5E3] px-3 py-2 font-semibold">
                  Требование вакансии
                </th>
                <th className="border-b border-[#E5E5E3] px-3 py-2 font-semibold">
                  Компетенция в матрице
                </th>
                <th className="border-b border-[#E5E5E3] px-2.5 py-2 font-semibold">
                  Статус · TTL
                </th>
                <th className="border-b border-[#E5E5E3] px-2.5 py-2 font-semibold">
                  M / S / L
                </th>
              </tr>
            </thead>
            <tbody>
              {VACANCY_MAPPING.map((row) => {
                const comp = compById.get(row.competencyId);
                if (!comp) return null;
                return (
                  <tr
                    key={comp.id}
                    className="border-b border-[#E5E5E3] last:border-b-0"
                  >
                    <td className="px-3 py-1.5 text-[#4A4A46]">
                      {row.requirement}
                    </td>
                    <td className="px-3 py-1.5 font-medium text-[#1D1D1B]">
                      {comp.name}
                    </td>
                    <td className="px-2.5 py-1.5 whitespace-nowrap text-[#4A4A46]">
                      {comp.criticality === "core" ? "Ядро" : "Спец."} ·{" "}
                      {comp.ttlMonths} мес.
                    </td>
                    <td className="px-2.5 py-1.5 whitespace-nowrap font-mono text-[#1D1D1B]">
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
      <section className="print-break-inside-avoid flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-lg font-semibold text-[#1D1D1B]">
            3. Governance и этика применения
          </h3>
          <span className="text-xs font-medium text-[#4A4A46]">2 минуты</span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-[#E5E5E3] bg-white p-3.5 text-xs leading-relaxed">
            <h4 className="flex items-center gap-1.5 font-semibold text-[#1D1D1B]">
              <ShieldCheck className="size-4 text-[#2C5985]" />
              Калибровка по артефактам и TTL
            </h4>
            <ul className="mt-2 flex flex-col gap-1.5 text-[#4A4A46]">
              <li>
                <strong>3-шаговый цикл каждые 6 месяцев:</strong> самооценка со
                ссылками на артефакты -&gt; валидация Lead/руководителем практики
                по BARS -&gt; калибровочная сессия. Руководитель практики (11-я
                роль вне таблицы) оценивает грейд Lead.
              </li>
              <li>
                <strong>Внеплановая калибровка:</strong> после испытательного
                срока или по инициативе аналитика после крупного подтверждающего
                артефакта.
              </li>
              <li>
                <strong>Разнесение с премированием на 1-2 месяца:</strong>{" "}
                калибровка проводится отдельно от цикла пересмотра премий и
                окладов, чтобы не искажать оценки развития.
              </li>
              <li>
                <strong>Право на артефакт и устойчивое отставание:</strong> при
                споре уровень фиксируется по артефакту и BARS; если отставание по
                Ядру держится 2+ цикла подряд, запускается адресный план
                выравнивания или смена участка/роли.
              </li>
              <li>
                <strong>Дифференцированный TTL и предохранитель:</strong> 6
                месяцев (180 дн.) для AI-навыков, 12 месяцев (365 дн.) для
                остальных; просрочка блокирует «Калибровку потенциала».
              </li>
            </ul>
          </div>

          <div className="rounded-lg border border-[#E5E5E3] bg-white p-3.5 text-xs leading-relaxed">
            <h4 className="flex items-center gap-1.5 font-semibold text-[#1D1D1B]">
              <ShieldAlert className="size-4 text-[#2C5985]" />
              Защита от карательного сценария, Senior IC и RBAC
            </h4>
            <ul className="mt-2 flex flex-col gap-1.5 text-[#4A4A46]">
              <li>
                <strong>Нет автосвязи с C&amp;B:</strong> матрица не
                используется для депремирования или ранжирования на сокращение и
                не дает автоматического повышения без бизнес-результата, роли и
                бюджета ФОТ.
              </li>
              <li>
                <strong>Явная гарантия для Senior IC:</strong> участие носителей
                уровня 3 в кросс-ревью и парной работе добровольно; отказ от
                менторства и кросс-ревью не снижает ни хард-уровень 3, ни
                софт-оценку «Адаптивность и обмен».
              </li>
              <li>
                <strong>Ответственность за системный провал:</strong> падение не
                менее половины активного состава (при 3+ активных) в Ядре
                является задачей руководителя по обучению, а не виной
                аналитиков.
              </li>
              <li>
                <strong>Приватность RBAC:</strong> сотрудник видит только свой
                профиль, обезличенные фокусы команды и имена экспертов 3-4 без
                точных баллов и Bus Factor. В статическом прототипе клиентский
                RBAC моделирует серверное разграничение прав.
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* Section 4: Playbook (1-2 min) */}
      <section className="print-break-inside-avoid flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-lg font-semibold text-[#1D1D1B]">
            4. Как использовать карту в работе команды
          </h3>
          <span className="text-xs font-medium text-[#4A4A46]">1-2 минуты</span>
        </div>

        <ol className="flex flex-col gap-2 rounded-lg border border-[#E5E5E3] bg-[#F7F7F6] p-4 text-xs leading-relaxed text-[#1D1D1B]">
          <li>
            <strong>1. Проведение 1-on-1 и план развития:</strong> открыть
            карточку сотрудника, нажать «Скопировать черновик повестки 1-on-1» и
            поставить в фокус закрытие критических разрывов Ядра (Gap &gt;= 2)
            или зон роста на уровень 3{" "}
            {roleMode === "manager"
              ? `(приоритет N1: ресертификация по ИБ LLM для носителя RPA/AI - ${rpaCarrierName})`
              : "(приоритет N1: закрытие личных разрывов Ядра и актуальность AI-калибровки)"}
            .
          </li>
          <li>
            <strong>2. Стресс-тест отпуска и ротации:</strong> перед длительным
            отсутствием ключевого аналитика переключить тумблер «Исключить» на
            его строке и по плашке What-If Diff проверить новые риски Bus
            Factor = 1 или 0.
          </li>
          <li>
            <strong>3. Запуск командного обучения:</strong> компетенции с
            триггером «Системный провал команды» (
            {systemicItems
              .map(
                (i) =>
                  `${i.competencyName} - ${i.underTargetCount} из ${i.activeCount}`
              )
              .join(", ")}
            ) вынести на практический воркшоп с разбором реальных обезличенных
            кейсов.
          </li>
          <li>
            <strong>4. Аргументированный найм:</strong>{" "}
            {roleMode === "manager"
              ? `устойчивый Bus Factor = 1 по специализациям (${bfItems.map((i) => i.competencyName).join(", ")})`
              : `фокусы устойчивости по специализациям (${bfItems.map((i) => i.competencyName).join(", ")})`}{" "}
            формирует доказательные требования к следующей вакансии.
          </li>
          <li>
            <strong>5. Калибровка потенциала роста:</strong> руководитель видит
            кандидатов с закрытым {coreComps.length}/{coreComps.length} Ядром и
            актуальным TTL заранее, снижая риск выгорания и субъективных
            решений.
          </li>
        </ol>
      </section>
    </article>
  );
}
