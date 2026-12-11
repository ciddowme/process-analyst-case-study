---
name: bpmn-method-and-style
description: Canonical OMG BPMN 2.0 Method & Style rules, pool architecture, planar BPMNDI layout conventions, and quality gates for the insurance policy purchase BPMN project.
---

# OMG BPMN 2.0 Method & Style (Project Standard)

## 1. Pool Architecture (Collaboration)
- Model as a single `bpmn:Collaboration` with 1 white expanded pool and 3 collapsed black-box pools:
  - `Participant_User` (`Пользователь`) - collapsed pool (no `processRef`), top.
  - `Participant_App` (`Приложение (Платформа)`) - expanded white pool (`processRef="Process_App"`), center.
  - `Participant_Insurers` (`Страховые компании (СК)`) - collapsed pool with `<bpmn:participantMultiplicity minimum="2" maximum="100" />` (`|||`), bottom-left.
  - `Participant_SelectedInsurer` (`Выбранная СК`) - single collapsed pool WITHOUT `participantMultiplicity` (`|||`), bottom-right.
- Cross-pool communication MUST use dashed `bpmn:MessageFlow`. `bpmn:SequenceFlow` MUST NEVER cross pool boundaries.

## 2. Canonical Control-Flow Patterns
- **Empty-list retry loop**: converging `Exclusive Gateway` (`Gateway_MergeSearch`) -> fan-out query (`Service Task` with `multiInstanceLoopCharacteristics isSequential="false"`) -> diverging `Exclusive Gateway` (`Gateway_PoliciesFound`) -> on empty list: `Send Task` (`Activity_NotifyEmpty`) -> `Event-Based Gateway` (`Gateway_WaitUserRetry`) branching to either:
  - `Message Intermediate Catch Event` (`Event_CatchRevisedParams`) returning to `Gateway_MergeSearch`, or
  - `Timer Intermediate Catch Event` (`Event_CatchSessionTimeout`) -> `End Event` (`EndEvent_SearchTimeout`).
- **Parallelism (`AND +`)**: `Parallel Gateway` split/join (`Gateway_SplitRankCache` / `Gateway_JoinRankCache`) for simultaneous policy ranking and quote caching (note: in production, cache write is implemented as non-blocking/async so cache degradation does not delay listing).
- **Payment timeout**: interrupting timer boundary event (`BoundaryEvent_PaymentTimeout`) attached to `Activity_ReceivePaymentConfirmation` -> `EndEvent_PaymentTimeout`.
- **Data persistence**: use explicit `bpmn:DataStore` + `bpmn:DataStoreReference` + `bpmn:DataOutputAssociation` (`Кэш котировок`, `БД Личного кабинета`).

## 3. Geometry, Planar Layout, and Labels
- Reserve a clean right-hand corridor outside the right edge of `Participant_App` for external black-box `Message Flow` (`MessageFlow_PolicyEmail`) so the edge never intersects `Participant_App`.
- Use a planar ring for the empty-list loop and keep all edges crossing-free (0 line intersections).
- Set explicit `bpmndi:BPMNLabel` bounds on events, gateways, and flows so Russian labels never overlap lines, icons, or pool borders.

## 4. Standard Compliance & Quality Gates
- Pure OMG BPMN 2.0 XML (`MODEL`, `DI`, `DC`, `DI` namespaces) only - NO Zeebe, Camunda Engine, or proprietary execution attributes (`zeebe:*`, `camunda:*`, `modeler:*`).
- Run all 4 deterministic sensors via `npm run check -- <file.bpmn>` (XSD, `bpmnlint --max-warnings=0`, headless Chrome SVG/PNG render, `check-layout.mjs`).
- Follow the Two-Strike rule: fix XML, BPMNDI geometry, or `SPEC.md` rather than weakening `.bpmnlintrc` or XSD checks, and visually inspect the rendered PNG after every layout edit.
