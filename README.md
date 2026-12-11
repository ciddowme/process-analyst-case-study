# Тестовое задание: Процессный аналитик Senior

Комплект из двух выполненных заданий: живые веб-стенды, готовый архив для отправки, исходный код, автопроверки, документация и очищенные логи диалогов с ИИ.

## Живые ссылки (открываются в браузере без установки ПО)

- **Общая страница проекта:** https://ciddowme.github.io/process-analyst-case-study/
- **Готовый архив со всеми файлами (.zip):** https://ciddowme.github.io/process-analyst-case-study/artifacts/Danil_Burlutskiy_Process_Analyst_Senior.zip
- **Задание 1 (Интерактивная матрица компетенций):** https://ciddowme.github.io/process-analyst-case-study/competency-matrix/
- **Задание 2 (BPMN 2.0 + симулятор + One-Pager A4):** https://ciddowme.github.io/process-analyst-case-study/insurance-bpmn/

## Состав репозитория

### 1. Готовый комплект для проверки (`delivery-package/`)
- [COVER_LETTER.md](./delivery-package/COVER_LETTER.md) - готовое сопроводительное сообщение с описанием и ссылками.
- Задание 1 (`delivery-package/task-1-competency-matrix/`):
  - [METHODOLOGY_AND_GOVERNANCE.md](./delivery-package/task-1-competency-matrix/METHODOLOGY_AND_GOVERNANCE.md) - обоснование компетенций, шкалы BARS `0-4`, ролей/грейдов, правил Governance и сценариев использования в команде (6-7 минут чтения).
  - [EXECUTIVE_AI_LOG.md](./delivery-package/task-1-competency-matrix/EXECUTIVE_AI_LOG.md) - краткий отчет о заданных ограничениях, автопроверках и 5 реальных ошибках ИИ, пойманных по ходу работы.
  - [AI_DIALOG_LOG_CLEAN.md](./delivery-package/task-1-competency-matrix/AI_DIALOG_LOG_CLEAN.md) - очищенная история промптов аналитика и ключевых ответов ИИ по всем этапам.
  - `screenshots/` - 7 актуальных скриншотов основных экранов (`1440x900`).
- Задание 2 (`delivery-package/task-2-insurance-bpmn/`):
  - [insurance-policy-purchase.bpmn](./delivery-package/task-2-insurance-bpmn/insurance-policy-purchase.bpmn) - чистый стандарт OMG BPMN 2.0 XML (открывается в Camunda Modeler и `demo.bpmn.io` с 0 ошибок и предупреждений).
  - [insurance-policy-purchase.png](./delivery-package/task-2-insurance-bpmn/insurance-policy-purchase.png) и [insurance-policy-purchase.svg](./delivery-package/task-2-insurance-bpmn/insurance-policy-purchase.svg) - растровый и векторный рендер диаграммы.
  - [ONE_PAGER.md](./delivery-package/task-2-insurance-bpmn/ONE_PAGER.md) и [one-pager-a4.pdf](./delivery-package/task-2-insurance-bpmn/one-pager-a4.pdf) - One-Pager с границами, допущениями и 6 рисками продакшена (`R1-R6`) ровно на 1 лист A4.
  - [EXECUTIVE_AI_LOG.md](./delivery-package/task-2-insurance-bpmn/EXECUTIVE_AI_LOG.md) и [AI_DIALOG_LOG_CLEAN.md](./delivery-package/task-2-insurance-bpmn/AI_DIALOG_LOG_CLEAN.md) - отчет о контроле ИИ и очищенная история промптов/ответов.
  - `screenshots/` - 6 актуальных скриншотов симулятора и One-Pager (`1440x900`).

### 2. Исходные проекты и автопроверки
- `task-1-competency-matrix/` - React + Vite + TypeScript + Tailwind + shadcn/ui + Zod + 37 модульных тестов Vitest + браузерная проверка (`npm run check`).
- `task-2-insurance-bpmn/` - схема OMG BPMN 2.0, XSD-валидатор, `bpmnlint`, геометрический анализатор макета, самотест харнесса (6/6), симулятор на `bpmn-js` и браузерная автопроверка (`npm run verify:simulator`).
- `docs/` - статические сборки и файлы для GitHub Pages.

### 3. Локальный запуск
Для локального запуска сборок и тестов нужен `Node.js 20+`. Для прогона headless браузерных автопроверок требуется установленный Google Chrome, а для офлайн XSD-валидации BPMN 2.0 в Задании 2 - утилита `xmllint`.

Все данные в проектах синтетические, персональные данные отсутствуют, оба веб-приложения работают полностью локально без внешних сетевых запросов.
