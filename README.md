# Тестовое задание: Процессный аналитик Senior

Комплект из двух выполненных заданий с живыми веб-стендами, исходным кодом, документацией и очищенными логами работы с ИИ.

## Живые ссылки (открываются в браузере без установки ПО)

- **Общий хаб проекта:** https://ciddowme.github.io/process-analyst-case-study/
- **Задание 1 (Интерактивная матрица компетенций):** https://ciddowme.github.io/process-analyst-case-study/competency-matrix/
- **Задание 2 (BPMN 2.0 + интерактивный симулятор + One-Pager A4):** https://ciddowme.github.io/process-analyst-case-study/insurance-bpmn/

---

## Состав репозитория

### 1. Готовый комплект для проверки (`delivery-package/`)
- [COVER_LETTER.md](./delivery-package/COVER_LETTER.md) - краткое сопроводительное сообщение с описанием и ссылками.
- **Задание 1 (`delivery-package/task-1-competency-matrix/`):**
  - [METHODOLOGY_AND_GOVERNANCE.md](./delivery-package/task-1-competency-matrix/METHODOLOGY_AND_GOVERNANCE.md) - обоснование компетенций, шкалы BARS 0-4, идеального профиля, Governance и сценариев использования в команде (6-7 минут чтения).
  - [EXECUTIVE_AI_LOG.md](./delivery-package/task-1-competency-matrix/EXECUTIVE_AI_LOG.md) - 1-страничный отчет об ограничениях, автопроверках и реальных ошибках ИИ, пойманных по ходу работы.
  - [AI_DIALOG_LOG_CLEAN.md](./delivery-package/task-1-competency-matrix/AI_DIALOG_LOG_CLEAN.md) - очищенная история промптов аналитика и ключевых ответов ИИ по этапам.
  - `screenshots/` - 7 актуальных скриншотов основных экранов (`1440x900`).
- **Задание 2 (`delivery-package/task-2-insurance-bpmn/`):**
  - [insurance-policy-purchase.bpmn](./delivery-package/task-2-insurance-bpmn/insurance-policy-purchase.bpmn) - чистый стандарт OMG BPMN 2.0 XML (открывается в Camunda Modeler и `demo.bpmn.io` с 0 предупреждений).
  - [insurance-policy-purchase.png](./delivery-package/task-2-insurance-bpmn/insurance-policy-purchase.png) и [insurance-policy-purchase.svg](./delivery-package/task-2-insurance-bpmn/insurance-policy-purchase.svg) - векторный и растровый рендер схемы.
  - [ONE_PAGER.md](./delivery-package/task-2-insurance-bpmn/ONE_PAGER.md) и [one-pager-a4.pdf](./delivery-package/task-2-insurance-bpmn/one-pager-a4.pdf) - 1-страничный One-Pager с границами, допущениями и 6 продакшен/ИБ-рисками (`R1`-`R6`) ровно на 1 лист A4.
  - [EXECUTIVE_AI_LOG.md](./delivery-package/task-2-insurance-bpmn/EXECUTIVE_AI_LOG.md) и [AI_DIALOG_LOG_CLEAN.md](./delivery-package/task-2-insurance-bpmn/AI_DIALOG_LOG_CLEAN.md) - инженерный AI-лог и очищенная история промптов/ответов.
  - `screenshots/` - 6 актуальных скриншотов симулятора и One-Pager (`1440x900`).

### 2. Исходные проекты и автопроверки
- `task-1-competency-matrix/` - React + Vite + TypeScript + Tailwind + shadcn/ui + Zod + 37 модульных тестов Vitest + браузерная проверка (`npm run check`).
- `task-2-insurance-bpmn/` - схема OMG BPMN 2.0, XSD-валидатор, `bpmnlint`, геометрический анализатор `check-layout.mjs`, self-test харнесса (6/6), read-only симулятор на `bpmn-js` и браузерная автопроверка (`npm run verify:simulator`).
- `docs/` - опубликованные статические сборки для GitHub Pages.

### 3. Локальный запуск и системные зависимости
Для локального запуска тестов и сборок достаточно `Node.js 20+`. Для прогона headless браузерных автопроверок требуется установленный Google Chrome (`/usr/bin/google-chrome` или переменная `CHROME_BIN`), а для офлайн XSD-валидации BPMN 2.0 в Задании 2 - системная утилита `xmllint` (`libxml2-utils`).

Все данные в проектах синтетические, персональные данные отсутствуют, оба веб-приложения работают полностью локально без внешних сетевых запросов.
