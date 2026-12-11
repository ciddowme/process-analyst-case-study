/* global BpmnJS, BPMN_BUNDLE_DATA */
(() => {
  'use strict';

  const RISKS = [
    {
      code: 'R1',
      priority: 'Высокий',
      priorityClass: 'is-high',
      title: 'Бизнес-отказ СК vs технический таймаут части СК',
      nodesLabel: 'Запросить котировки у СК, Полисы найдены?',
      highlightIds: [
        'Activity_QueryInsurers',
        'Gateway_PoliciesFound',
        'Flow_QueryToCheck',
        'Flow_FoundNo'
      ],
      focusIds: ['Activity_QueryInsurers', 'Gateway_PoliciesFound'],
      breaks:
        'Долгая или упавшая СК задерживает весь поиск; технический сбой маскируется под «полисов нет», и клиент уходит.',
      mitigation:
        'Прогрессивная выдача ответов 10-15 СК («Ответили N из M СК»), таймаут на каждую СК 10-20 с и общий таймаут поиска, rate limiting и circuit breaker против веерной перегрузки СК, разделение «нет предложений» и технического сбоя без сброса введенных данных.'
    },
    {
      code: 'R2',
      priority: 'Блокер запуска',
      priorityClass: 'is-blocker',
      title: 'Сессионный кэш котировок, TTL, защита от IDOR и пересчет цены',
      nodesLabel: 'Сохранить котировки в кэш, Кэш котировок, Получить выбор полиса («Оформить»), Передать заявку на оплату в СК',
      highlightIds: [
        'Activity_CacheQuotes',
        'DataStoreRef_QuoteCache',
        'DataAssoc_WriteCache',
        'Activity_SelectPolicy',
        'BoundaryEvent_SelectionTimeout',
        'Flow_SelectToInitPay',
        'Activity_InitPayment'
      ],
      focusIds: [
        'Activity_CacheQuotes',
        'DataStoreRef_QuoteCache',
        'Activity_SelectPolicy',
        'BoundaryEvent_SelectionTimeout',
        'Activity_InitPayment'
      ],
      breaks:
        'Без TTL клиент видит устаревшую цену; по чужому quote_id возможен IDOR-доступ к чужим расчетам и ПДн; при сбое неблокирующего кэша «Оформить» не находит котировку.',
      mitigation:
        'TTL 10-15 мин, непрогнозируемый quote_id (UUID) с привязкой к user_id и разрешением цены на сервере; при промахе или сбое кэша - подписанный сервером токен котировки (HMAC/JWS с TTL) либо повторный запрос тарифа в выбранную СК; пересчет тарифа перед оплатой без перехода без подтверждения новой суммы; снапшот оферты, правил и КИД СК.'
    },
    {
      code: 'R3',
      priority: 'Блокер запуска',
      priorityClass: 'is-blocker',
      title: 'Разделение return_url и серверного подтверждения оплаты',
      nodesLabel: 'Передать заявку на оплату в СК, Направить на страницу оплаты СК, Получить подтверждение оплаты от СК',
      highlightIds: [
        'Activity_InitPayment',
        'Activity_RedirectToPayment',
        'Activity_ReceivePaymentConfirmation',
        'MessageFlow_InitPayment',
        'MessageFlow_RedirectPay',
        'MessageFlow_PaymentConfirmed'
      ],
      focusIds: ['Activity_InitPayment', 'Activity_RedirectToPayment', 'Activity_ReceivePaymentConfirmation'],
      breaks:
        'Покупатель закрыл вкладку после 3DS, дважды нажал «Оформить» или подменил return_url: заказ теряется или дублируется, а подмена ссылки открывает путь к фиктивной оплате.',
      mitigation:
        'idempotency_key на передачу заявки в СК (защита от двойного клика «Оформить»); payment_url только https:// из allowlist доменов СК; браузер по return_url попадает на страницу статуса заказа (polling/SSE) и переходит в ЛК только после подписанного webhook (HMAC/mTLS, replay-окно, сверка суммы и order_id); ввод карты (PCI DSS) и фискализация по 54-ФЗ на стороне СК.'
    },
    {
      code: 'R4',
      priority: 'Блокер запуска',
      priorityClass: 'is-blocker',
      title: 'Деньги списались, а выпуск или регистрация полиса в СК/НСИС зависли',
      nodesLabel: 'Получить подтверждение оплаты от СК, Сохранить полис в личном кабинете',
      highlightIds: [
        'Activity_ReceivePaymentConfirmation',
        'BoundaryEvent_PaymentTimeout',
        'Activity_SavePolicyToAccount',
        'Flow_ConfirmToSave'
      ],
      focusIds: ['Activity_ReceivePaymentConfirmation', 'Activity_SavePolicyToAccount'],
      breaks:
        'Платеж прошел, но СК или НСИС не выпустили номер полиса или подтверждение пришло после таймера оплаты: клиент без полиса и без денег, растут обращения в поддержку.',
      mitigation:
        'Двухстадийный эквайринг на стороне СК (hold -> выпуск полиса и регистрация в НСИС -> capture, иначе мгновенный void) вместо долгого возврата средств; раздельные статусы paid и issued со статусом «Полис оформляется» в ЛК; асинхронный процесс сверки (reconciliation) по order_id после таймера оплаты.'
    },
    {
      code: 'R5',
      priority: 'Блокер запуска',
      priorityClass: 'is-blocker',
      title: 'Согласие на передачу ПДн по 152-ФЗ до веерного опроса СК',
      nodesLabel: 'Получен запрос на поиск полисов, Запросить котировки у СК',
      highlightIds: [
        'StartEvent_SearchRequested',
        'Activity_QueryInsurers',
        'MessageFlow_SearchParams',
        'MessageFlow_QuotesRequest'
      ],
      focusIds: ['StartEvent_SearchRequested', 'Activity_QueryInsurers'],
      breaks:
        'Веерная рассылка ПДн во все подключенные СК без подтвержденного согласия нарушает 152-ФЗ и несет регуляторные штрафы.',
      mitigation:
        'Отдельный непредустановленный чекбокс согласия до опроса СК (оператор, АО «НСИС», перечень СК, цели, срок, порядок отзыва), серверная fail-closed проверка согласия до опроса СК, аудит-лог версии согласия и минимизация полей на первичном скоринге.'
    },
    {
      code: 'R6',
      priority: 'Высокий',
      priorityClass: 'is-high',
      title: 'Хранение PDF полиса в ЛК, а не опора только на открытый email',
      nodesLabel: 'БД личного кабинета, Электронный полис (на email)',
      highlightIds: [
        'DataStoreRef_AccountDB',
        'Activity_SavePolicyToAccount',
        'MessageFlow_PolicyEmail',
        'DataAssoc_WriteAccountDB'
      ],
      focusIds: ['Activity_SavePolicyToAccount', 'DataStoreRef_AccountDB', 'MessageFlow_PolicyEmail'],
      breaks:
        'Письмо попадает в спам, теряется, а открытый PDF с ПДн в почте несет риск утечки при компрометации ящика.',
      mitigation:
        'Каноническая копия PDF и УКЭП (.sig) хранятся в защищенном ЛК с проверкой УКЭП, владельца и безопасной отдачей файлов (Content-Disposition: attachment, X-Content-Type-Options: nosniff); верификация email, где письмо служит уведомлением.'
    }
  ];

  const ELEMENT_META = {
    Participant_User: {
      bpmnType: 'Внешний участник · черный ящик (Collapsed Pool)',
      name: 'Пользователь',
      role: 'Внешний участник: вводит параметры поиска, выбирает полис, оплачивает на стороне СК, переходит в ЛК и получает email.',
      risks: ['R5', 'R6']
    },
    Participant_App: {
      bpmnType: 'Участник · белый пул (Pool)',
      name: 'Приложение (Платформа)',
      role: 'Основной контур оркестрации процесса поиска, ранжирования, кэширования, инициации оплаты и сохранения полиса.',
      risks: []
    },
    Participant_Insurers: {
      bpmnType: 'Внешние участники · множество СК (Multi-Instance Pool)',
      name: 'Страховые компании (СК)',
      role: 'Множественный внешний пул подключенных СК, опрашиваемых веерно для получения котировок.',
      risks: ['R1', 'R5']
    },
    Participant_SelectedInsurer: {
      bpmnType: 'Внешний участник · черный ящик (Collapsed Pool)',
      name: 'Выбранная СК',
      role: 'Конкретная СК выбранного полиса: принимает заявку на оплату, проводит платеж, отправляет подтверждение и электронный полис.',
      risks: ['R3', 'R4', 'R6']
    },
    StartEvent_SearchRequested: {
      bpmnType: 'Стартовое событие-сообщение (Message Start Event)',
      name: 'Получен запрос на поиск полисов',
      role: 'Точка входа процесса после нажатия пользователем кнопки «Найти» в разделе «Страховки».',
      risks: ['R5']
    },
    Gateway_MergeSearch: {
      bpmnType: 'Исключающий шлюз · сходящийся (Exclusive Gateway)',
      name: 'Объединение первичного и повторного поиска',
      role: 'Сводит в единую точку первичный запуск поиска и повторный поиск после корректировки параметров.',
      risks: []
    },
    Activity_QueryInsurers: {
      bpmnType: 'Сервисная задача · веерный опрос (Parallel Multi-Instance)',
      name: 'Запросить котировки у СК',
      role: 'Веерно отправляет параметры поиска во все подключенные СК и собирает ответы с тарифами.',
      risks: ['R1', 'R5']
    },
    Gateway_PoliciesFound: {
      bpmnType: 'Исключающий шлюз · расходящийся (Exclusive Gateway)',
      name: 'Полисы найдены?',
      role: 'Разделяет процесс на ветку пустого ответа СК и ветку обработки найденных предложений.',
      risks: ['R1']
    },
    Activity_NotifyEmpty: {
      bpmnType: 'Задача отправки (Send Task)',
      name: 'Вывести сообщение об отсутствии полисов',
      role: 'Показывает пользователю сообщение с предложением изменить условия поиска.',
      risks: ['R1']
    },
    Gateway_WaitUserRetry: {
      bpmnType: 'Событийный шлюз (Event-Based Gateway)',
      name: 'Ожидание действий пользователя',
      role: 'Ждет первое из двух событий: новые параметры от пользователя или истечение таймаута сессии.',
      risks: []
    },
    Event_CatchRevisedParams: {
      bpmnType: 'Промежуточное событие-сообщение (Message Catch Event)',
      name: 'Получены скорректированные параметры',
      role: 'Принимает обновленные условия поиска от пользователя и возвращает процесс на повторный опрос СК.',
      risks: []
    },
    Event_CatchSessionTimeout: {
      bpmnType: 'Промежуточный таймер (Timer Catch Event)',
      name: 'Истек таймаут сессии',
      role: 'Фиксирует отсутствие повторного поиска от пользователя в отведенное время сессии.',
      risks: []
    },
    EndEvent_SearchTimeout: {
      bpmnType: 'Конечное событие (End Event)',
      name: 'Поиск завершен (таймаут сессии)',
      role: 'Корректно завершает ветку пустого поиска без зависших операций.',
      risks: []
    },
    Gateway_SplitRankCache: {
      bpmnType: 'Параллельный шлюз · расходящийся (Parallel Gateway)',
      name: 'Параллельный запуск ранжирования и кэширования',
      role: 'Одновременно запускает ранжирование предложений и запись котировок в кэш.',
      risks: []
    },
    Activity_RankPolicies: {
      bpmnType: 'Сервисная задача (Service Task)',
      name: 'Ранжировать список полисов',
      role: 'Сортирует и подготавливает список предложений СК с описанием для отображения пользователю.',
      risks: []
    },
    Activity_CacheQuotes: {
      bpmnType: 'Сервисная задача (Service Task)',
      name: 'Сохранить котировки в кэш',
      role: 'Сохраняет полученные котировки в кэш котировок (в продакшене неблокирующе). При сбое кэша цена восстанавливается по подписанному сервером токену котировки (HMAC/JWS с TTL) либо повторным запросом тарифа в выбранную СК.',
      risks: ['R2']
    },
    DataStoreRef_QuoteCache: {
      bpmnType: 'Хранилище данных (Data Store)',
      name: 'Кэш котировок',
      role: 'Хранилище сессионных котировок с привязкой к пользователю и временем жизни (TTL).',
      risks: ['R2']
    },
    Gateway_JoinRankCache: {
      bpmnType: 'Параллельный шлюз · сходящийся (Parallel Gateway)',
      name: 'Синхронизация ранжирования и кэширования',
      role: 'Ожидает завершения обеих параллельных веток перед выдачей списка пользователю.',
      risks: []
    },
    Activity_ShowPolicies: {
      bpmnType: 'Задача отправки (Send Task)',
      name: 'Вывести список полисов с описанием',
      role: 'Передает пользователю ранжированный список предложений от СК.',
      risks: []
    },
    Activity_SelectPolicy: {
      bpmnType: 'Задача получения (Receive Task)',
      name: 'Получить выбор полиса («Оформить»)',
      role: 'Ожидает выбор конкретного полиса и нажатие кнопки «Оформить»; цена выбранного предложения разрешается на сервере по кэшу или подписанному токену котировки.',
      risks: ['R2']
    },
    BoundaryEvent_SelectionTimeout: {
      bpmnType: 'Граничный таймер (Boundary Timer Event)',
      name: 'Истек срок выбора (TTL)',
      role: 'Прерывает ожидание выбора полиса на витрине при истечении срока действия котировок (TTL 10-15 мин).',
      risks: ['R2']
    },
    EndEvent_SelectionTimeout: {
      bpmnType: 'Конечное событие (End Event)',
      name: 'Полис не выбран (таймаут витрины)',
      role: 'Корректно завершает процесс, если пользователь не выбрал полис до истечения TTL котировок.',
      risks: ['R2']
    },
    Activity_InitPayment: {
      bpmnType: 'Сервисная задача (Service Task)',
      name: 'Передать заявку на оплату в СК',
      role: 'Передает выбранный полис в Выбранную СК с ключом идемпотентности (повторный клик «Оформить» не создает второй заказ), фиксирует ознакомление с правилами и КИД, снапшот оферты и получает ссылку на оплату и номер заказа.',
      risks: ['R2', 'R3']
    },
    Activity_RedirectToPayment: {
      bpmnType: 'Задача отправки (Send Task)',
      name: 'Направить на страницу оплаты СК',
      role: 'Перенаправляет браузер пользователя на внешнюю платежную страницу Выбранной СК; ввод карты, 3DS (PCI DSS) и фискализация по 54-ФЗ остаются на стороне СК.',
      risks: ['R3']
    },
    Activity_ReceivePaymentConfirmation: {
      bpmnType: 'Задача получения (Receive Task)',
      name: 'Получить подтверждение оплаты от СК',
      role: 'Ожидает защищенное серверное подтверждение успешной оплаты и данные полиса от СК (подписанный webhook). В боевом исполнении здесь добавляется ветка явного отказа карты/3DS.',
      risks: ['R3', 'R4']
    },
    BoundaryEvent_PaymentTimeout: {
      bpmnType: 'Граничный таймер (Boundary Timer Event)',
      name: 'Истек таймаут оплаты',
      role: 'Прерывает только синхронную сессию оформления, чтобы не оставлять зависший экземпляр. Поздний webhook и сверку статуса по номеру заказа докручивает отдельный асинхронный процесс сверки (reconciliation).',
      risks: ['R3', 'R4']
    },
    EndEvent_PaymentTimeout: {
      bpmnType: 'Конечное событие (End Event)',
      name: 'Оплата не подтверждена (таймаут)',
      role: 'Корректно завершает синхронную сессию оформления, если подтверждение оплаты не поступило в срок; заказ передается в асинхронную сверку.',
      risks: ['R4']
    },
    Activity_SavePolicyToAccount: {
      bpmnType: 'Сервисная задача (Service Task)',
      name: 'Сохранить полис в личном кабинете',
      role: 'Записывает данные оформленного полиса, PDF и файл подписи (УКЭП) в хранилище личного кабинета.',
      risks: ['R4', 'R6']
    },
    DataStoreRef_AccountDB: {
      bpmnType: 'Хранилище данных (Data Store)',
      name: 'БД личного кабинета',
      role: 'Авторизованное хранилище оформленных полисов, их PDF-копий и файлов УКЭП.',
      risks: ['R6']
    },
    Activity_RedirectToAccount: {
      bpmnType: 'Задача отправки (Send Task)',
      name: 'Перенаправить в личный кабинет',
      role: 'В продакшене браузер возвращается со страницы СК по return_url на страницу статуса заказа (polling/SSE), которая переводит в авторизованный ЛК сразу после сохранения полиса: серверный webhook сам браузер не перенаправляет.',
      risks: ['R3', 'R6']
    },
    EndEvent_PolicyPurchased: {
      bpmnType: 'Конечное событие (End Event)',
      name: 'Полис оформлен и доступен в ЛК',
      role: 'Финальное успешное состояние процесса покупки страхового полиса.',
      risks: []
    }
  };

  const OFFERS = [
    {
      id: 'alfa',
      insurer: 'АльфаСтрахование',
      product: 'ОСАГО Классик',
      details: 'Электронный полис · рейтинг 4.9',
      price: '7 450 ₽',
      policyNo: 'XXX-0294817263'
    },
    {
      id: 'reso',
      insurer: 'РЕСО-Гарантия',
      product: 'ОСАГО Стандарт',
      details: 'Быстрая регистрация НСИС · рейтинг 4.8',
      price: '7 890 ₽',
      policyNo: 'XXX-0294819910'
    },
    {
      id: 'ingos',
      insurer: 'Ингосстрах',
      product: 'ОСАГО Плюс',
      details: 'Поддержка 24/7 · рейтинг 4.9',
      price: '8 320 ₽',
      policyNo: 'XXX-0294821044'
    }
  ];

  const STEP_DEFS = {
    search_ready: {
      label: 'Поиск',
      pill: 'Поиск',
      pillTone: '',
      screen: 'search',
      activeNodes: ['StartEvent_SearchRequested'],
      doneNodes: [],
      activeEdges: ['MessageFlow_SearchParams'],
      doneEdges: [],
      explanation:
        'Авторизованный покупатель вводит параметры и дает согласие на передачу ПДн по 152-ФЗ.'
    },
    query_insurers: {
      label: 'Опрос СК',
      pill: 'Опрос СК',
      pillTone: '',
      screen: 'querying',
      activeNodes: ['Activity_QueryInsurers'],
      doneNodes: ['StartEvent_SearchRequested', 'Gateway_MergeSearch'],
      activeEdges: ['Flow_StartToMerge', 'Flow_MergeToQuery', 'MessageFlow_QuotesRequest', 'MessageFlow_QuotesResponse'],
      doneEdges: ['MessageFlow_SearchParams'],
      explanation:
        'Запрос отправлен во все 12 подключенных СК; ответы собираем по мере готовности.'
    },
    query_insurers_empty: {
      label: 'Опрос СК (пусто)',
      pill: 'Нет предложений',
      pillTone: 'is-warning',
      screen: 'querying_empty',
      activeNodes: ['Activity_QueryInsurers'],
      doneNodes: ['StartEvent_SearchRequested', 'Gateway_MergeSearch'],
      activeEdges: ['Flow_StartToMerge', 'Flow_MergeToQuery', 'MessageFlow_QuotesRequest', 'MessageFlow_QuotesResponse'],
      doneEdges: ['MessageFlow_SearchParams'],
      explanation:
        'Все 12 СК ответили, но подходящих полисов нет (бизнес-отказ, а не технический сбой).'
    },
    empty_wait: {
      label: 'Пустой список',
      pill: 'Пустой ответ',
      pillTone: 'is-warning',
      screen: 'empty',
      activeNodes: ['Gateway_PoliciesFound', 'Activity_NotifyEmpty', 'Gateway_WaitUserRetry'],
      doneNodes: ['StartEvent_SearchRequested', 'Gateway_MergeSearch', 'Activity_QueryInsurers'],
      activeEdges: ['Flow_QueryToCheck', 'Flow_FoundNo', 'MessageFlow_EmptyNotice', 'Flow_NotifyToWait'],
      doneEdges: ['MessageFlow_SearchParams', 'Flow_StartToMerge', 'Flow_MergeToQuery'],
      explanation:
        'Показано уведомление «полисов нет»; ждем новых параметров или таймаута сессии.'
    },
    retry_query: {
      label: 'Повторный опрос',
      pill: 'Повтор поиска',
      pillTone: '',
      screen: 'retry_querying',
      activeNodes: ['Event_CatchRevisedParams', 'Activity_QueryInsurers'],
      doneNodes: [
        'StartEvent_SearchRequested',
        'Gateway_MergeSearch',
        'Gateway_PoliciesFound',
        'Activity_NotifyEmpty',
        'Gateway_WaitUserRetry'
      ],
      activeEdges: [
        'Flow_WaitToCatchRetry',
        'MessageFlow_RevisedParams',
        'Flow_RetryToMerge',
        'Flow_MergeToQuery',
        'MessageFlow_QuotesRequest',
        'MessageFlow_QuotesResponse'
      ],
      doneEdges: ['Flow_QueryToCheck', 'Flow_FoundNo', 'Flow_NotifyToWait'],
      explanation:
        'Параметры обновлены (снято ограничение по стажу); повторно опрашиваем страховые компании.'
    },
    search_timeout: {
      label: 'Таймаут сессии',
      pill: 'Таймаут',
      pillTone: 'is-timeout',
      screen: 'search_timeout',
      activeNodes: ['Event_CatchSessionTimeout', 'EndEvent_SearchTimeout'],
      doneNodes: [
        'StartEvent_SearchRequested',
        'Gateway_MergeSearch',
        'Activity_QueryInsurers',
        'Gateway_PoliciesFound',
        'Activity_NotifyEmpty',
        'Gateway_WaitUserRetry'
      ],
      activeEdges: ['Flow_WaitToTimeout', 'Flow_TimeoutToEnd'],
      doneEdges: ['Flow_QueryToCheck', 'Flow_FoundNo', 'Flow_NotifyToWait'],
      explanation:
        'Время ожидания истекло: новые параметры не поступили, сессия поиска автоматически закрыта.'
    },
    check_found_yes: {
      label: 'Найдено',
      pill: 'Найдено 3',
      pillTone: 'is-success',
      screen: 'querying',
      activeNodes: ['Gateway_PoliciesFound'],
      doneNodes: ['StartEvent_SearchRequested', 'Gateway_MergeSearch', 'Activity_QueryInsurers'],
      activeEdges: ['Flow_QueryToCheck', 'Flow_FoundYes'],
      doneEdges: ['MessageFlow_SearchParams', 'Flow_StartToMerge', 'Flow_MergeToQuery'],
      explanation:
        'Ответили 12 из 12 СК: найдено 3 тарифа, переходим к сортировке и сохранению расчета.'
    },
    rank_and_cache: {
      label: 'Сортировка и кэш',
      pill: 'Параллельно',
      pillTone: '',
      screen: 'rank_cache',
      activeNodes: ['Activity_RankPolicies', 'Activity_CacheQuotes', 'DataStoreRef_QuoteCache'],
      doneNodes: [
        'StartEvent_SearchRequested',
        'Gateway_MergeSearch',
        'Activity_QueryInsurers',
        'Gateway_PoliciesFound',
        'Gateway_SplitRankCache'
      ],
      activeEdges: ['Flow_SplitToRank', 'Flow_SplitToCache', 'DataAssoc_WriteCache'],
      doneEdges: ['Flow_QueryToCheck', 'Flow_FoundYes'],
      explanation:
        'Одновременно сортируем предложения и пишем котировки в кэш (при сбое - подписанный токен).'
    },
    show_policies: {
      label: 'Список полисов',
      pill: 'Выбор полиса',
      pillTone: '',
      screen: 'policies',
      activeNodes: ['Activity_ShowPolicies', 'Activity_SelectPolicy'],
      doneNodes: [
        'StartEvent_SearchRequested',
        'Gateway_MergeSearch',
        'Activity_QueryInsurers',
        'Gateway_PoliciesFound',
        'Gateway_SplitRankCache',
        'Activity_RankPolicies',
        'Activity_CacheQuotes',
        'DataStoreRef_QuoteCache',
        'Gateway_JoinRankCache'
      ],
      activeEdges: ['Flow_RankToJoin', 'Flow_CacheToJoin', 'Flow_JoinToShow', 'MessageFlow_PoliciesList', 'Flow_ShowToSelect'],
      doneEdges: ['Flow_SplitToRank', 'Flow_SplitToCache', 'DataAssoc_WriteCache'],
      explanation:
        'Покупателю показаны 3 предложения с описанием; система ждет выбора полиса и нажатия «Оформить».'
    },
    selection_timeout: {
      label: 'Таймаут витрины',
      pill: 'Таймаут витрины',
      pillTone: 'is-timeout',
      screen: 'selection_timeout',
      activeNodes: ['BoundaryEvent_SelectionTimeout', 'EndEvent_SelectionTimeout'],
      doneNodes: [
        'StartEvent_SearchRequested',
        'Gateway_MergeSearch',
        'Activity_QueryInsurers',
        'Gateway_PoliciesFound',
        'Gateway_SplitRankCache',
        'Activity_RankPolicies',
        'Activity_CacheQuotes',
        'DataStoreRef_QuoteCache',
        'Gateway_JoinRankCache',
        'Activity_ShowPolicies',
        'Activity_SelectPolicy'
      ],
      activeEdges: ['Flow_SelectTimeoutToEnd'],
      doneEdges: ['Flow_JoinToShow', 'Flow_ShowToSelect'],
      explanation:
        'Срок котировок (10-15 мин) истек: ожидание выбора полиса прервано таймером витрины.'
    },
    init_payment: {
      label: 'Заявка в СК',
      pill: 'Заявка в СК',
      pillTone: '',
      screen: 'payment_init',
      activeNodes: ['Activity_InitPayment'],
      doneNodes: [
        'StartEvent_SearchRequested',
        'Gateway_MergeSearch',
        'Activity_QueryInsurers',
        'Gateway_PoliciesFound',
        'Gateway_SplitRankCache',
        'Activity_RankPolicies',
        'Activity_CacheQuotes',
        'DataStoreRef_QuoteCache',
        'Gateway_JoinRankCache',
        'Activity_ShowPolicies',
        'Activity_SelectPolicy'
      ],
      activeEdges: ['MessageFlow_SelectPolicy', 'Flow_SelectToInitPay', 'MessageFlow_InitPayment', 'MessageFlow_PaymentSession'],
      doneEdges: ['Flow_JoinToShow', 'Flow_ShowToSelect'],
      explanation:
        'Заявка с ключом идемпотентности передана в СК; до оплаты нужно ознакомиться с правилами и КИД.'
    },
    payment_page: {
      label: 'Оплата в СК',
      pill: 'Оплата в СК',
      pillTone: 'is-warning',
      screen: 'payment',
      activeNodes: ['Activity_RedirectToPayment', 'Activity_ReceivePaymentConfirmation'],
      doneNodes: [
        'StartEvent_SearchRequested',
        'Gateway_MergeSearch',
        'Activity_QueryInsurers',
        'Gateway_PoliciesFound',
        'Gateway_SplitRankCache',
        'Activity_RankPolicies',
        'Activity_CacheQuotes',
        'DataStoreRef_QuoteCache',
        'Gateway_JoinRankCache',
        'Activity_ShowPolicies',
        'Activity_SelectPolicy',
        'Activity_InitPayment'
      ],
      activeEdges: ['Flow_InitPayToRedirect', 'MessageFlow_RedirectPay', 'Flow_RedirectToConfirm'],
      doneEdges: ['Flow_SelectToInitPay'],
      explanation:
        'Оплата в контуре СК: браузер вернется по return_url на статус заказа, факт оплаты - по webhook.'
    },
    payment_timeout: {
      label: 'Таймаут оплаты',
      pill: 'Таймаут оплаты',
      pillTone: 'is-timeout',
      screen: 'payment_timeout',
      activeNodes: ['BoundaryEvent_PaymentTimeout', 'EndEvent_PaymentTimeout'],
      doneNodes: [
        'StartEvent_SearchRequested',
        'Gateway_MergeSearch',
        'Activity_QueryInsurers',
        'Gateway_PoliciesFound',
        'Gateway_SplitRankCache',
        'Activity_RankPolicies',
        'Activity_CacheQuotes',
        'DataStoreRef_QuoteCache',
        'Gateway_JoinRankCache',
        'Activity_ShowPolicies',
        'Activity_SelectPolicy',
        'Activity_InitPayment',
        'Activity_RedirectToPayment',
        'Activity_ReceivePaymentConfirmation'
      ],
      activeEdges: ['Flow_PayTimeoutToEnd'],
      doneEdges: ['Flow_InitPayToRedirect', 'Flow_RedirectToConfirm'],
      explanation:
        'Таймер закрыл только синхронную сессию; поздний ответ СК докрутит асинхронная сверка.'
    },
    save_policy: {
      label: 'Запись в ЛК',
      pill: 'Оплата подтверждена',
      pillTone: 'is-success',
      screen: 'saving',
      activeNodes: ['Activity_SavePolicyToAccount', 'DataStoreRef_AccountDB'],
      doneNodes: [
        'StartEvent_SearchRequested',
        'Gateway_MergeSearch',
        'Activity_QueryInsurers',
        'Gateway_PoliciesFound',
        'Gateway_SplitRankCache',
        'Activity_RankPolicies',
        'Activity_CacheQuotes',
        'DataStoreRef_QuoteCache',
        'Gateway_JoinRankCache',
        'Activity_ShowPolicies',
        'Activity_SelectPolicy',
        'Activity_InitPayment',
        'Activity_RedirectToPayment',
        'Activity_ReceivePaymentConfirmation'
      ],
      activeEdges: ['MessageFlow_PaymentConfirmed', 'Flow_ConfirmToSave', 'DataAssoc_WriteAccountDB'],
      doneEdges: ['Flow_InitPayToRedirect', 'Flow_RedirectToConfirm'],
      explanation:
        'Подписанный серверный ответ СК получен: сохраняем PDF полиса и файл подписи в ЛК.'
    },
    policy_purchased: {
      label: 'Полис в ЛК',
      pill: 'Готово',
      pillTone: 'is-success',
      screen: 'account',
      activeNodes: ['Activity_RedirectToAccount', 'EndEvent_PolicyPurchased'],
      doneNodes: [
        'StartEvent_SearchRequested',
        'Gateway_MergeSearch',
        'Activity_QueryInsurers',
        'Gateway_PoliciesFound',
        'Gateway_SplitRankCache',
        'Activity_RankPolicies',
        'Activity_CacheQuotes',
        'DataStoreRef_QuoteCache',
        'Gateway_JoinRankCache',
        'Activity_ShowPolicies',
        'Activity_SelectPolicy',
        'Activity_InitPayment',
        'Activity_RedirectToPayment',
        'Activity_ReceivePaymentConfirmation',
        'Activity_SavePolicyToAccount',
        'DataStoreRef_AccountDB'
      ],
      activeEdges: ['Flow_SaveToRedirectLK', 'MessageFlow_RedirectAccount', 'Flow_RedirectLKToEnd', 'MessageFlow_PolicyEmail'],
      doneEdges: ['Flow_ConfirmToSave', 'DataAssoc_WriteAccountDB'],
      explanation:
        'Страница статуса заказа открыла ЛК: полис и файл подписи доступны, копия ушла на email.'
    }
  };

  const PRESETS = {
    happy: [
      'search_ready',
      'query_insurers',
      'check_found_yes',
      'rank_and_cache',
      'show_policies',
      'init_payment',
      'payment_page',
      'save_policy',
      'policy_purchased'
    ],
    retry_then_buy: [
      'search_ready',
      'query_insurers_empty',
      'empty_wait',
      'retry_query',
      'check_found_yes',
      'rank_and_cache',
      'show_policies',
      'init_payment',
      'payment_page',
      'save_policy',
      'policy_purchased'
    ],
    empty_timeout: [
      'search_ready',
      'query_insurers_empty',
      'empty_wait',
      'search_timeout'
    ]
  };

  const state = {
    view: 'simulator',
    preset: 'happy',
    steps: [...PRESETS.happy],
    stepIndex: 0,
    simulateEmpty: false,
    pdConsent: false,
    pdConsentAuto: false,
    offerAccepted: false,
    offerAcceptedAuto: false,
    autoNotes: [],
    offerDocOpen: null,
    insurersListOpen: false,
    customBranch: null,
    selectedOffer: OFFERS[0],
    orderId: 'ORD-2026-84192',
    isPlaying: false,
    autoTimer: null,
    selectedRiskCode: null,
    inspectedElementId: null,
    viewer: null,
    tokenAnimRaf: null,
    cameraAnimRaf: null
  };

  const dom = {
    appShell: document.getElementById('app-shell'),
    tabSimulator: document.getElementById('tab-simulator'),
    tabOnepager: document.getElementById('tab-onepager'),
    controlBar: document.getElementById('control-bar'),
    simulatorView: document.getElementById('simulator-view'),
    onepagerView: document.getElementById('onepager-view'),
    presetBtns: Array.from(document.querySelectorAll('.preset-btn')),
    branchStatusPill: document.getElementById('branch-status-pill'),
    stepCounter: document.getElementById('step-counter'),
    btnPrev: document.getElementById('btn-step-prev'),
    btnAuto: document.getElementById('btn-step-auto'),
    btnNext: document.getElementById('btn-step-next'),
    btnReset: document.getElementById('btn-step-reset'),
    protoStatePill: document.getElementById('proto-state-pill'),
    protoBody: document.getElementById('proto-body'),
    risksList: document.getElementById('risks-list'),
    riskDetail: document.getElementById('risk-detail'),
    btnClearRisk: document.getElementById('btn-clear-risk'),
    liveBadge: document.getElementById('live-badge'),
    liveText: document.getElementById('live-text'),
    canvasWorkspace: document.getElementById('canvas-workspace'),
    bpmnCanvas: document.getElementById('bpmn-canvas'),
    btnFit: document.getElementById('btn-canvas-fit'),
    btnZoomIn: document.getElementById('btn-canvas-zoom-in'),
    btnZoomOut: document.getElementById('btn-canvas-zoom-out'),
    btnFullscreen: document.getElementById('btn-canvas-fullscreen'),
    inspectorPanel: document.getElementById('inspector-panel'),
    inspectorHead: document.querySelector('.inspector-head'),
    inspectorType: document.getElementById('inspector-type'),
    inspectorTitle: document.getElementById('inspector-title'),
    inspectorContent: document.getElementById('inspector-content'),
    btnCloseInspector: document.getElementById('btn-close-inspector'),
    traceItems: document.getElementById('trace-items'),
    traceHintCount: document.getElementById('trace-hint-count'),
    onepagerRisksTbody: document.getElementById('onepager-risks-tbody'),
    btnPrintOnepager: document.getElementById('btn-print-onepager'),
    btnDownloadBpmn: document.getElementById('btn-download-bpmn'),
    btnDownloadSvg: document.getElementById('btn-download-svg'),
    btnDownloadPng: document.getElementById('btn-download-png')
  };

  function prefersReducedMotion() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function cssEscape(value) {
    const str = String(value ?? '');
    if (typeof CSS !== 'undefined' && CSS.escape) {
      return CSS.escape(str);
    }
    return str.replace(/[^a-zA-Z0-9_-]/g, (ch) => `\\${ch}`);
  }

  function currentStepKey() {
    return state.steps[state.stepIndex] || 'search_ready';
  }

  function currentStep() {
    return STEP_DEFS[currentStepKey()];
  }

  function stopAutoPlay() {
    state.isPlaying = false;
    if (state.autoTimer) {
      clearTimeout(state.autoTimer);
      state.autoTimer = null;
    }
    dom.btnAuto.textContent = 'Авто';
  }

  function scheduleAutoNext() {
    if (state.autoTimer) {
      clearTimeout(state.autoTimer);
      state.autoTimer = null;
    }
    if (!state.isPlaying) return;
    if (state.stepIndex >= state.steps.length - 1) {
      stopAutoPlay();
      return;
    }
    const delay = prefersReducedMotion() ? 450 : 1050;
    state.autoTimer = setTimeout(() => {
      state.autoTimer = null;
      if (!state.isPlaying) return;
      goToStep(state.stepIndex + 1, { fromAuto: true });
      scheduleAutoNext();
    }, delay);
  }

  function toggleAutoPlay() {
    if (state.isPlaying) {
      stopAutoPlay();
      return;
    }
    if (state.stepIndex >= state.steps.length - 1) {
      goToStep(0);
    }
    state.isPlaying = true;
    dom.btnAuto.textContent = 'Пауза';
    scheduleAutoNext();
  }

  function setView(viewName) {
    state.view = viewName;
    const isSim = viewName === 'simulator';
    if (dom.appShell) {
      dom.appShell.classList.toggle('is-onepager', !isSim);
    }
    dom.tabSimulator.classList.toggle('is-active', isSim);
    dom.tabOnepager.classList.toggle('is-active', !isSim);
    dom.controlBar.classList.toggle('is-hidden', !isSim);
    dom.simulatorView.classList.toggle('is-hidden', !isSim);
    dom.onepagerView.classList.toggle('is-hidden', isSim);
    if (!isSim) {
      stopAutoPlay();
    } else if (state.viewer) {
      state.viewer.get('canvas').resized();
      requestAnimationFrame(() => {
        state.viewer.get('canvas').resized();
      });
    }
  }

  function selectPreset(presetName) {
    stopAutoPlay();
    state.preset = presetName;
    state.steps = [...PRESETS[presetName]];
    state.customBranch = null;
    state.simulateEmpty = presetName !== 'happy';
    state.pdConsent = false;
    state.pdConsentAuto = false;
    state.offerAccepted = false;
    state.offerAcceptedAuto = false;
    state.autoNotes = [];
    state.offerDocOpen = null;
    state.insurersListOpen = false;
    state.selectedOffer = OFFERS[0];
    state.selectedRiskCode = null;
    renderRisksBlock();
    goToStep(0, { fitAll: true });
  }

  // Полный сброс сценария: исходный маршрут активного пресета, снятые согласия, без веток таймаута и риска.
  function resetScenario() {
    selectPreset(PRESETS[state.preset] ? state.preset : 'happy');
  }

  // Восстанавливает нормальный хвост маршрута пресета после шага anchorIndex,
  // сохраняя пройденный префикс (например, ветку повторного поиска), и убирает ветку таймаута.
  function restoreNormalRoute(anchorIndex) {
    const prefix = state.steps.slice(0, anchorIndex + 1);
    const anchorKey = prefix[prefix.length - 1];
    const base = PRESETS[state.preset] || PRESETS.happy;
    let baseIdx = base.indexOf(anchorKey);
    let tail = baseIdx >= 0 ? base.slice(baseIdx + 1) : [];
    if (baseIdx < 0) {
      baseIdx = PRESETS.happy.indexOf(anchorKey);
      tail = baseIdx >= 0 ? PRESETS.happy.slice(baseIdx + 1) : [];
    }
    state.steps = [...prefix, ...tail];
    state.customBranch = null;
  }

  function startBranch(branchKey) {
    stopAutoPlay();
    state.steps = [...state.steps.slice(0, state.stepIndex + 1), branchKey];
    state.customBranch = branchKey;
    goToStep(state.stepIndex + 1);
  }

  // При проходе через степпер, «Авто» или журнал пути экран и логика процесса не должны
  // противоречить друг другу: согласия отмечаются автоматически с явной пометкой.
  function syncConsentsForTarget(targetIndex) {
    const notes = [];
    if (targetIndex >= 1 && !state.pdConsent) {
      state.pdConsent = true;
      state.pdConsentAuto = true;
      notes.push('Согласие 152-ФЗ отмечено автоматически для демо-прохода');
    }
    const initPayIdx = state.steps.indexOf('init_payment');
    if (initPayIdx >= 0 && targetIndex > initPayIdx && !state.offerAccepted) {
      state.offerAccepted = true;
      state.offerAcceptedAuto = true;
      notes.push('Ознакомление с правилами страхования и КИД отмечено для демо-прохода');
    }
    return notes;
  }

  function goToStep(index, options = {}) {
    if (!options.fromAuto && state.isPlaying) {
      stopAutoPlay();
    }
    if (!options.fromAuto && state.selectedRiskCode) {
      state.selectedRiskCode = null;
      renderRisksBlock();
    }
    const clamped = Math.max(0, Math.min(index, state.steps.length - 1));

    // Возврат с ветки таймаута назад восстанавливает нормальный маршрут пресета.
    if (state.customBranch) {
      const branchIdx = state.steps.indexOf(state.customBranch);
      if (branchIdx >= 0 && clamped < branchIdx) {
        restoreNormalRoute(clamped);
      }
    }

    state.autoNotes = syncConsentsForTarget(clamped);
    if (clamped !== state.stepIndex) {
      state.offerDocOpen = null;
    }
    state.stepIndex = clamped;
    renderControlState();
    renderMiniPrototype();
    renderTraceBar();
    applyCanvasHighlights();
    if (options.fitAll || clamped === 0) {
      fitDiagram();
    } else {
      focusNodes(currentStep().activeNodes);
    }
    animateStepTokens(currentStep().activeEdges);
  }

  function renderLiveExplanation() {
    if (state.selectedRiskCode) {
      const risk = RISKS.find((r) => r.code === state.selectedRiskCode);
      if (risk) {
        dom.liveBadge.textContent = `РИСК ${risk.code}`;
        dom.liveBadge.classList.add('is-risk');
        dom.liveBadge.setAttribute(
          'data-help-tip',
          `Сейчас на схеме подсвечены узлы продакшен-риска ${risk.code} (${risk.priority}). Нажмите «Сбросить» слева, чтобы вернуться к обычному шагу.`
        );
        dom.liveText.textContent = state.inspectedElementId
          ? risk.title
          : `${risk.title} - ${risk.breaks}`;
        return;
      }
    }
    dom.liveBadge.textContent = 'Сейчас';
    dom.liveBadge.classList.remove('is-risk');
    dom.liveBadge.setAttribute(
      'data-help-tip',
      'Показывает, что именно происходит на выбранном шаге сценария. Кликните по любому узлу на схеме, чтобы открыть его технические параметры в инспекторе.'
    );
    dom.liveText.textContent = currentStep().explanation;
  }

  function renderControlState() {
    dom.stepCounter.textContent = `Шаг ${state.stepIndex + 1} / ${state.steps.length}`;
    dom.btnPrev.disabled = state.stepIndex <= 0;
    dom.btnNext.disabled = state.stepIndex >= state.steps.length - 1;

    const stepKey = currentStepKey();
    const isPaymentTimeout = stepKey === 'payment_timeout';
    const isSelectionTimeout = stepKey === 'selection_timeout';
    const isBranchTimeout = isPaymentTimeout || isSelectionTimeout;
    dom.presetBtns.forEach((btn) => {
      btn.classList.toggle('is-active', !isBranchTimeout && btn.dataset.preset === state.preset);
    });
    if (dom.branchStatusPill) {
      dom.branchStatusPill.classList.toggle('is-hidden', !isBranchTimeout);
      if (isSelectionTimeout) {
        dom.branchStatusPill.textContent = 'Ветка: Таймаут витрины';
      } else if (isPaymentTimeout) {
        dom.branchStatusPill.textContent = 'Ветка: Таймаут оплаты';
      }
    }

    renderLiveExplanation();
  }

  function renderMiniPrototype() {
    const step = currentStep();
    dom.protoStatePill.textContent = step.pill;
    dom.protoStatePill.className = `proto-state-pill ${step.pillTone}`.trim();
    dom.protoStatePill.setAttribute(
      'data-help-tip',
      `Статус экрана покупателя на шаге ${state.stepIndex + 1} (${step.pill}): отражает состояние интерфейса клиента на схеме справа.`
    );

    let html = '';
    if (step.screen === 'search') {
      html = `
        <div class="proto-screen">
          <h3 class="proto-title">Поиск страхового полиса</h3>
          <div class="param-box">
            <span class="param-k">Продукт</span><span class="param-v">ОСАГО · 12 мес.</span>
            <span class="param-k">Автомобиль</span><span class="param-v">Lada Vesta, 2022</span>
            <span class="param-k">Регион</span><span class="param-v">Москва</span>
            <span class="param-k">Водители</span><span class="param-v">1 водитель, КБМ 0.68</span>
          </div>
          <label class="toggle-row">
            <input type="checkbox" id="chk-simulate-empty" ${state.simulateEmpty ? 'checked' : ''} />
            <span>Смоделировать пустой ответ СК</span>
          </label>
          <div class="consent-box">
            <label class="consent-row">
              <input type="checkbox" id="chk-pd-consent" ${state.pdConsent ? 'checked' : ''} />
              <span>Согласен на передачу ПДн для расчета ОСАГО по 152-ФЗ: Оператору платформы (демо), АО «НСИС» (оператор АИС страхования: расчет ОСАГО и КБМ) и подключенным СК</span>
            </label>
            <div class="consent-footnote">
              <button type="button" class="link-inline" id="proto-link-insurers" aria-expanded="${state.insurersListOpen ? 'true' : 'false'}">Перечень 12 подключенных СК</button>
              · цель: расчет тарифа ОСАГО · срок: 30 дней · отзыв согласия в любой момент в ЛК или письмом оператору (ч. 4 ст. 9 152-ФЗ)
            </div>
            <div class="doc-memo ${state.insurersListOpen ? '' : 'is-hidden'}" id="insurers-list-memo">
              Демо-перечень: АльфаСтрахование, РЕСО-Гарантия, Ингосстрах и еще 9 подключенных СК. В демо показаны 3 примера из 12 СК, в продакшене агрегатора 10-15 СК.
            </div>
            <div class="consent-hint ${state.pdConsent ? 'is-hidden' : ''}" id="pd-consent-hint">
              Отметьте согласие на передачу ПДн по 152-ФЗ, чтобы начать опрос СК.
            </div>
            ${
              state.pdConsent && state.pdConsentAuto
                ? '<div class="auto-note" id="pd-consent-auto-note">Согласие 152-ФЗ отмечено автоматически для демо-прохода</div>'
                : ''
            }
          </div>
          <div class="proto-actions">
            <button type="button" class="btn-primary btn-md btn-block" id="proto-btn-find" ${state.pdConsent ? '' : 'disabled'}>Найти</button>
          </div>
        </div>
      `;
    } else if (step.screen === 'querying') {
      const isFoundCheck = currentStepKey() === 'check_found_yes';
      html = `
        <div class="proto-screen">
          <h3 class="proto-title">${isFoundCheck ? 'Ответы от СК получены' : 'Опрашиваем страховые компании'}</h3>
          <p class="proto-desc">${
            isFoundCheck
              ? 'Переходим к сортировке и сохранению расчета; карточки с ценами появятся на витрине.'
              : 'Параметры полиса отправлены во все подключенные СК; ответы показываем по мере готовности.'
          }</p>
          ${
            isFoundCheck
              ? renderInsurersStatus('Ответили 12 из 12 СК: найдено 3 подходящих тарифа (от 7 450 ₽)', 'Проверка «Полисы найдены?»: да', 100, 'is-success')
              : renderInsurersStatus('Ответили 7 из 12 СК', 'Ждем остальных: таймаут на каждую СК 10-20 с', 58, '')
          }
          <button type="button" class="btn-outline btn-md btn-block" id="proto-btn-advance">
            Продолжить шаг
          </button>
        </div>
      `;
    } else if (step.screen === 'querying_empty') {
      html = `
        <div class="proto-screen">
          <h3 class="proto-title">Ответы от СК получены</h3>
          <p class="proto-desc">Это бизнес-отказ всех СК, а не технический сбой: введенные параметры сохранятся для правки.</p>
          ${renderInsurersStatus('Ответили 12 из 12 СК', 'Нет подходящего тарифа по условиям', 100, 'is-warning')}
          <button type="button" class="btn-outline btn-md btn-block" id="proto-btn-advance">
            Продолжить шаг
          </button>
        </div>
      `;
    } else if (step.screen === 'retry_querying') {
      html = `
        <div class="proto-screen">
          <h3 class="proto-title">Повторный опрос СК</h3>
          <div class="diff-box">
            <strong>Было -&gt; Стало: параметры расширены</strong>
            Убрано ограничение по стажу водителя (любой стаж вместо порога от 5 лет), расширен перечень условий ОСАГО.
          </div>
          ${renderInsurersStatus('Параметры обновлены: ответили 12 СК, найдено 3 подходящих тарифа (от 7 450 ₽)', 'Карточки с ценами покажем на витрине', 100, 'is-success')}
          <button type="button" class="btn-outline btn-md btn-block" id="proto-btn-advance">
            Продолжить шаг
          </button>
        </div>
      `;
    } else if (step.screen === 'empty') {
      html = `
        <div class="proto-screen">
          <h3 class="proto-title">Предложения не найдены</h3>
          <div class="empty-quote-box">
            «Страховки по вашим параметрам не найдены, попробуйте изменить условия»
          </div>
          <div class="proto-actions">
            <button type="button" class="btn-primary btn-md btn-block" id="proto-btn-retry">
              Изменить условия и найти снова
            </button>
            <button type="button" class="btn-outline btn-md btn-block" id="proto-btn-session-timeout">
              Не менять (таймаут сессии)
            </button>
          </div>
        </div>
      `;
    } else if (step.screen === 'rank_cache') {
      html = `
        <div class="proto-screen">
          <h3 class="proto-title">Параллельная обработка</h3>
          <div class="param-box">
            <span class="param-k">Поток 1</span><span class="param-v">Ранжирование списка полисов</span>
            <span class="param-k">Поток 2</span><span class="param-v">Сохранение расчета в кэш (15 мин)</span>
          </div>
          <div class="note-inline is-info">
            Если кэш недоступен, сервер подписывает токен котировки или повторно запрашивает тариф в СК.
          </div>
          <button type="button" class="btn-primary btn-md btn-block" id="proto-btn-advance">
            Показать список полисов
          </button>
        </div>
      `;
    } else if (step.screen === 'policies') {
      const cards = OFFERS.map((offer) => {
        const parts = String(offer.details || '').split(' · ');
        const mainDetail = parts[0] || '';
        const ratingDetail = parts[1] || '';
        return `
          <div class="offer-card">
            <div class="offer-info">
              <div class="offer-insurer">${escapeHtml(offer.insurer)}</div>
              <div class="offer-meta">${escapeHtml(offer.product)}${mainDetail ? ` · ${escapeHtml(mainDetail)}` : ''}</div>
              ${ratingDetail ? `<div class="offer-rating">${escapeHtml(ratingDetail)}</div>` : ''}
            </div>
            <div class="offer-right">
              <span class="offer-price">${escapeHtml(offer.price)}</span>
              <button type="button" class="btn-primary btn-xs proto-btn-buy" data-offer-id="${escapeHtml(offer.id)}">
                Оформить
              </button>
            </div>
          </div>
        `;
      }).join('');
      html = `
        <div class="proto-screen">
          <h3 class="proto-title">Доступные полисы (3)</h3>
          <p class="proto-desc">Выберите подходящее предложение.</p>
          <div class="offers-list">${cards}</div>
          <div class="proto-actions" style="margin-top: 10px;">
            <button type="button" class="btn-outline btn-md btn-block" id="proto-btn-selection-timeout">
              Имитировать таймаут витрины (TTL)
            </button>
          </div>
        </div>
      `;
    } else if (step.screen === 'payment_init') {
      const docMemo =
        state.offerDocOpen === 'rules'
          ? `<strong>Правила страхования (демо)</strong> «${escapeHtml(state.selectedOffer.insurer)}»: порядок заключения договора, срок действия 12 мес., порядок расторжения и возврата премии. Стороной договора выступает выбранная СК.`
          : state.offerDocOpen === 'kid'
            ? `<strong>КИД (демо)</strong>: премия ${escapeHtml(state.selectedOffer.price)}, срок 12 мес., лимиты возмещения по закону об ОСАГО, исключения и порядок действий при страховом случае.`
            : '';
      html = `
        <div class="proto-screen">
          <h3 class="proto-title">Инициация оплаты в СК</h3>
          <p class="proto-desc">Заявка передана в «${escapeHtml(state.selectedOffer.insurer)}», получена ссылка на оплату.</p>
          <div class="param-box">
            <span class="param-k">Выбранная СК</span><span class="param-v">${escapeHtml(state.selectedOffer.insurer)}</span>
            <span class="param-k">Номер заказа</span><span class="param-v">${escapeHtml(state.orderId)}</span>
            <span class="param-k">Сумма</span><span class="param-v">${escapeHtml(state.selectedOffer.price)}</span>
          </div>
          <div class="consent-box">
            <label class="consent-row">
              <input type="checkbox" id="chk-offer-consent" ${state.offerAccepted ? 'checked' : ''} />
              <span>Я ознакомлен с правилами страхования и КИД выбранной СК и принимаю условия оферты</span>
            </label>
            <div class="doc-links">
              <button type="button" class="link-inline ${state.offerDocOpen === 'rules' ? 'is-open' : ''}" id="proto-doc-rules" aria-expanded="${state.offerDocOpen === 'rules' ? 'true' : 'false'}">Правила страхования</button>
              <button type="button" class="link-inline ${state.offerDocOpen === 'kid' ? 'is-open' : ''}" id="proto-doc-kid" aria-expanded="${state.offerDocOpen === 'kid' ? 'true' : 'false'}">КИД</button>
            </div>
            <div class="doc-memo ${docMemo ? '' : 'is-hidden'}" id="offer-doc-memo">${docMemo}</div>
            <div class="consent-hint ${state.offerAccepted ? 'is-hidden' : ''}" id="offer-consent-hint">
              Отметьте ознакомление с правилами и КИД, чтобы перейти к оплате.
            </div>
            ${
              state.offerAccepted && state.offerAcceptedAuto
                ? '<div class="auto-note">Ознакомление с правилами страхования и КИД отмечено для демо-прохода</div>'
                : ''
            }
          </div>
          <button type="button" class="btn-primary btn-md btn-block" id="proto-btn-to-pay" ${state.offerAccepted ? '' : 'disabled'}>
            Перейти на страницу оплаты СК
          </button>
        </div>
      `;
    } else if (step.screen === 'payment') {
      html = `
        <div class="proto-screen">
          <h3 class="proto-title">Платежная страница СК</h3>
          <div class="external-banner">
            <strong>Внешний контур: ${escapeHtml(state.selectedOffer.insurer)}</strong>
            Заказ ${escapeHtml(state.orderId)} на сумму ${escapeHtml(state.selectedOffer.price)}. Ввод карты и 3DS проходят на стороне СК, карта в приложении не хранится.
          </div>
          <div class="note-inline is-success">
            После оплаты вы вернетесь на страницу статуса заказа: Личный кабинет откроется, как только СК подтвердит оплату. Даже если закрыть страницу, полис появится в ЛК и придет на почту.
          </div>
          <div class="proto-actions">
            <button type="button" class="btn-primary btn-md btn-block" id="proto-btn-pay-ok">
              Подтвердить оплату (демо)
            </button>
            <button type="button" class="btn-outline btn-md btn-block" id="proto-btn-pay-timeout">
              Имитировать таймаут оплаты
            </button>
          </div>
        </div>
      `;
    } else if (step.screen === 'saving') {
      html = `
        <div class="proto-screen">
          <h3 class="proto-title">Статус заказа: сохраняем полис в ЛК</h3>
          <p class="proto-desc">Страховая компания подтвердила оплату по защищенному серверному каналу. Записываем полис в ваш личный кабинет, страница статуса откроет его сразу после записи.</p>
          <div class="param-box">
            <span class="param-k">Заказ</span><span class="param-v">${escapeHtml(state.orderId)}</span>
            <span class="param-k">Полис</span><span class="param-v">${escapeHtml(state.selectedOffer.policyNo)}</span>
            <span class="param-k">Статус</span><span class="param-v">Оплачен и выпущен</span>
          </div>
          <button type="button" class="btn-primary btn-md btn-block" id="proto-btn-advance">
            Открыть Личный кабинет
          </button>
        </div>
      `;
    } else if (step.screen === 'account') {
      html = `
        <div class="proto-screen">
          <h3 class="proto-title">Личный кабинет · Мои полисы</h3>
          <div class="lk-policy-card">
            <div class="lk-policy-num">${escapeHtml(state.selectedOffer.insurer)} · ${escapeHtml(state.selectedOffer.policyNo)}</div>
            <div class="lk-status-row">
              <span>PDF полиса и файл электронной подписи (УКЭП) доступны в авторизованном ЛК</span>
              <span>Копия и уведомление о полисе отправлены на user@example.com</span>
            </div>
          </div>
          <button type="button" class="btn-outline btn-md btn-block" id="proto-btn-restart">
            Пройти сценарий заново
          </button>
        </div>
      `;
    } else if (step.screen === 'search_timeout') {
      html = `
        <div class="proto-screen">
          <h3 class="proto-title">Поиск завершен (таймаут сессии)</h3>
          <div class="terminal-box">
            Время ожидания истекло: параметры поиска не были изменены, поэтому сессия автоматически закрыта. Вы можете начать новый подбор в любой момент.
          </div>
          <button type="button" class="btn-outline btn-md btn-block" id="proto-btn-restart">
            Начать новый поиск
          </button>
        </div>
      `;
    } else if (step.screen === 'selection_timeout') {
      html = `
        <div class="proto-screen">
          <h3 class="proto-title">Полис не выбран (таймаут витрины)</h3>
          <div class="terminal-box">
            Срок действия котировок (10-15 мин) истек: цены устарели, чтобы увидеть актуальные предложения, повторите поиск.
          </div>
          <button type="button" class="btn-outline btn-md btn-block" id="proto-btn-restart">
            Повторить поиск
          </button>
        </div>
      `;
    } else if (step.screen === 'payment_timeout') {
      html = `
        <div class="proto-screen">
          <h3 class="proto-title">Оплата еще не подтверждена</h3>
          <div class="terminal-box">
            <span class="timeout-order-badge">Заказ ${escapeHtml(state.orderId)}</span>
            <div>
              Мы не успели получить подтверждение от страховой компании за отведенное время. Повторно оплачивать не нужно - если деньги списались, статус заказа проверится автоматически и полис появится в Личном кабинете.
            </div>
          </div>
          <div class="note-inline is-info">
            Таймер закрыл только текущую сессию оформления: позднее подтверждение СК и статус заказа проверит фоновая сверка. Если банк отклонит карту или 3DS, это будет показано сразу, без ожидания таймера.
          </div>
          <button type="button" class="btn-outline btn-md btn-block" id="proto-btn-restart">
            Начать заново
          </button>
        </div>
      `;
    }

    if (state.autoNotes.length > 0 && html) {
      const notesHtml = state.autoNotes
        .map((note) => `<div class="auto-note">${escapeHtml(note)}</div>`)
        .join('');
      html = html.replace('<div class="proto-screen">', `<div class="proto-screen"><div class="auto-notes" id="auto-notes">${notesHtml}</div>`);
    }

    dom.protoBody.innerHTML = html;
    bindMiniPrototypeEvents();
  }

  function renderInsurersStatus(headline, detail, percent, tone) {
    const pct = Math.max(0, Math.min(100, Number(percent) || 0));
    return `
      <div class="insurers-status ${tone}" id="insurers-status">
        <div class="insurers-status-head">${headline}</div>
        <div class="insurers-status-detail">${detail}</div>
        <div class="insurers-progress" aria-hidden="true"><span style="width: ${pct}%;"></span></div>
      </div>
    `;
  }

  function bindMiniPrototypeEvents() {
    const chkEmpty = document.getElementById('chk-simulate-empty');
    if (chkEmpty) {
      chkEmpty.addEventListener('change', (e) => {
        state.simulateEmpty = Boolean(e.target.checked);
        if (state.simulateEmpty && state.preset === 'happy') {
          state.preset = 'retry_then_buy';
          state.steps = [...PRESETS.retry_then_buy];
        } else if (!state.simulateEmpty && state.preset !== 'happy') {
          state.preset = 'happy';
          state.steps = [...PRESETS.happy];
        }
        renderControlState();
        renderTraceBar();
      });
    }

    const chkConsent = document.getElementById('chk-pd-consent');
    const btnFind = document.getElementById('proto-btn-find');
    if (chkConsent) {
      chkConsent.addEventListener('change', (e) => {
        state.pdConsent = Boolean(e.target.checked);
        state.pdConsentAuto = false;
        if (btnFind) {
          btnFind.disabled = !state.pdConsent;
        }
        const hint = document.getElementById('pd-consent-hint');
        if (hint) {
          hint.classList.toggle('is-hidden', state.pdConsent);
        }
        const autoNote = document.getElementById('pd-consent-auto-note');
        if (autoNote) autoNote.remove();
      });
    }

    const linkInsurers = document.getElementById('proto-link-insurers');
    if (linkInsurers) {
      linkInsurers.addEventListener('click', (e) => {
        e.preventDefault();
        state.insurersListOpen = !state.insurersListOpen;
        linkInsurers.setAttribute('aria-expanded', state.insurersListOpen ? 'true' : 'false');
        const memo = document.getElementById('insurers-list-memo');
        if (memo) memo.classList.toggle('is-hidden', !state.insurersListOpen);
      });
    }

    const chkOffer = document.getElementById('chk-offer-consent');
    const btnToPay = document.getElementById('proto-btn-to-pay');
    if (chkOffer) {
      chkOffer.addEventListener('change', (e) => {
        state.offerAccepted = Boolean(e.target.checked);
        state.offerAcceptedAuto = false;
        if (btnToPay) btnToPay.disabled = !state.offerAccepted;
        const hint = document.getElementById('offer-consent-hint');
        if (hint) hint.classList.toggle('is-hidden', state.offerAccepted);
      });
    }

    ['rules', 'kid'].forEach((docKey) => {
      const btnDoc = document.getElementById(`proto-doc-${docKey}`);
      if (!btnDoc) return;
      btnDoc.addEventListener('click', (e) => {
        e.preventDefault();
        state.offerDocOpen = state.offerDocOpen === docKey ? null : docKey;
        renderMiniPrototype();
      });
    });

    if (btnToPay) {
      btnToPay.addEventListener('click', () => {
        if (!state.offerAccepted) return;
        stopAutoPlay();
        const payIdx = state.steps.indexOf('payment_page');
        goToStep(payIdx >= 0 ? payIdx : state.stepIndex + 1);
      });
    }

    if (btnFind) {
      btnFind.addEventListener('click', () => {
        if (!state.pdConsent) return;
        stopAutoPlay();
        if (state.simulateEmpty && state.preset === 'happy') {
          state.preset = 'retry_then_buy';
          state.steps = [...PRESETS.retry_then_buy];
        } else if (!state.simulateEmpty && state.preset !== 'happy') {
          state.preset = 'happy';
          state.steps = [...PRESETS.happy];
        }
        goToStep(1);
      });
    }

    const btnAdvance = document.getElementById('proto-btn-advance');
    if (btnAdvance) {
      btnAdvance.addEventListener('click', () => {
        stopAutoPlay();
        goToStep(state.stepIndex + 1);
      });
    }

    const btnRetry = document.getElementById('proto-btn-retry');
    if (btnRetry) {
      btnRetry.addEventListener('click', () => {
        stopAutoPlay();
        if (state.preset !== 'retry_then_buy') {
          state.preset = 'retry_then_buy';
          state.steps = [...PRESETS.retry_then_buy];
        }
        goToStep(3);
      });
    }

    const btnSessionTimeout = document.getElementById('proto-btn-session-timeout');
    if (btnSessionTimeout) {
      btnSessionTimeout.addEventListener('click', () => {
        stopAutoPlay();
        state.preset = 'empty_timeout';
        state.steps = [...PRESETS.empty_timeout];
        goToStep(3);
      });
    }

    document.querySelectorAll('.proto-btn-buy').forEach((btn) => {
      btn.addEventListener('click', () => {
        stopAutoPlay();
        const found = OFFERS.find((o) => o.id === btn.dataset.offerId);
        if (found) state.selectedOffer = found;
        // «Оформить» всегда ведет на нормальный хвост маршрута, даже после возврата с таймаута витрины.
        restoreNormalRoute(state.stepIndex);
        state.offerAccepted = false;
        state.offerAcceptedAuto = false;
        const initIdx = state.steps.indexOf('init_payment');
        goToStep(initIdx >= 0 ? initIdx : state.stepIndex + 1);
      });
    });

    const btnPayOk = document.getElementById('proto-btn-pay-ok');
    if (btnPayOk) {
      btnPayOk.addEventListener('click', () => {
        stopAutoPlay();
        // То же для «Подтвердить оплату» после возврата с таймаута оплаты.
        restoreNormalRoute(state.stepIndex);
        const idx = state.steps.indexOf('save_policy');
        if (idx >= 0) {
          goToStep(idx);
        } else {
          state.steps = [...state.steps.slice(0, state.stepIndex + 1), 'save_policy', 'policy_purchased'];
          goToStep(state.stepIndex + 1);
        }
      });
    }

    const btnSelectionTimeout = document.getElementById('proto-btn-selection-timeout');
    if (btnSelectionTimeout) {
      btnSelectionTimeout.addEventListener('click', () => startBranch('selection_timeout'));
    }

    const btnPayTimeout = document.getElementById('proto-btn-pay-timeout');
    if (btnPayTimeout) {
      btnPayTimeout.addEventListener('click', () => startBranch('payment_timeout'));
    }

    const btnRestart = document.getElementById('proto-btn-restart');
    if (btnRestart) {
      btnRestart.addEventListener('click', () => resetScenario());
    }
  }

  function renderTraceBar() {
    if (dom.traceHintCount) {
      dom.traceHintCount.textContent = `Шаг ${state.stepIndex + 1} из ${state.steps.length}`;
    }
    dom.traceItems.innerHTML = state.steps
      .map((stepKey, idx) => {
        const def = STEP_DEFS[stepKey];
        const cls =
          idx < state.stepIndex ? 'is-done' : idx === state.stepIndex ? 'is-current' : '';
        return `<button type="button" class="trace-chip ${cls}" data-step-index="${idx}">${idx + 1}. ${escapeHtml(def.label)}</button>`;
      })
      .join('');

    dom.traceItems.querySelectorAll('.trace-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        stopAutoPlay();
        goToStep(Number(chip.dataset.stepIndex));
      });
    });
  }

  function renderRisksBlock() {
    dom.risksList.innerHTML = RISKS.map(
      (r) => `
        <button
          type="button"
          class="risk-chip ${state.selectedRiskCode === r.code ? 'is-selected' : ''}"
          data-risk-code="${r.code}"
          id="risk-chip-${r.code}"
          data-help-tip="${escapeHtml(r.code + ' (' + r.priority + '): ' + r.title + '. Нажмите, чтобы подсветить узел на схеме.')}"
          aria-label="${escapeHtml(r.code + ': ' + r.title)}"
        >
          <span class="risk-code">${r.code}</span>
        </button>
      `
    ).join('');

    dom.risksList.querySelectorAll('.risk-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        const code = btn.dataset.riskCode;
        selectRisk(state.selectedRiskCode === code ? null : code);
      });
    });

    const selected = RISKS.find((r) => r.code === state.selectedRiskCode);
    dom.btnClearRisk.classList.toggle('is-hidden', !selected);
    const oldHint = dom.risksList.parentElement?.querySelector('.risks-empty-hint');
    if (oldHint) oldHint.remove();
    if (!selected) {
      dom.riskDetail.classList.add('is-hidden');
      dom.riskDetail.innerHTML = '';
      const hintEl = document.createElement('p');
      hintEl.className = 'risks-empty-hint';
      hintEl.textContent = 'Нажмите R1-R6, чтобы подсветить узел на схеме и увидеть разбор риска.';
      dom.risksList.insertAdjacentElement('afterend', hintEl);
    } else {
      const priorityTip =
        selected.priorityClass === 'is-blocker'
          ? 'Блокер запуска: критическая проблема, без исправления которой в продакшене возможны дубли списаний, потеря полиса или нарушение 152-ФЗ.'
          : 'Высокий риск: заметно влияет на конверсию, задержку ответа СК или перерасчет цены.';
      dom.riskDetail.classList.remove('is-hidden');
      dom.riskDetail.innerHTML = `
        <h3 class="risk-detail-title">${selected.code}: ${escapeHtml(selected.title)} <span class="risk-priority ${selected.priorityClass}" data-help-tip="${escapeHtml(priorityTip)}">${escapeHtml(selected.priority)}</span></h3>
        <div class="risk-detail-row"><span class="risk-detail-label">Узел на схеме:</span> ${escapeHtml(selected.nodesLabel)}</div>
        <div class="risk-detail-row"><span class="risk-detail-label">Что ломается:</span> ${escapeHtml(selected.breaks)}</div>
        <div class="risk-detail-row"><span class="risk-detail-label">Как закрываем:</span> ${escapeHtml(selected.mitigation)}</div>
      `;
    }
  }

  function renderOnePagerTable() {
    dom.onepagerRisksTbody.innerHTML = RISKS.map(
      (r) => {
        const priorityTip =
          r.priorityClass === 'is-blocker'
            ? 'Блокер запуска: критическая ошибка, без закрытия которой сервис нельзя выводить на реальных клиентов.'
            : 'Высокий риск: ощутимо влияет на стабильность, задержки или конверсию.';
        return `
        <tr class="op-risk-row" data-risk-code="${r.code}" title="Нажмите, чтобы показать ${r.code} на схеме">
          <td>
            <div class="op-risk-head">
              <span class="op-risk-head-left">
                <span class="op-risk-code">${r.code}.</span>
                <span class="risk-priority ${r.priorityClass}" data-help-tip="${escapeHtml(priorityTip)}">${escapeHtml(r.priority)}</span>
              </span>
              <span class="op-row-arrow" aria-hidden="true">↗</span>
            </div>
            <div>${escapeHtml(r.title)}</div>
          </td>
          <td>${escapeHtml(r.nodesLabel)}</td>
          <td>${escapeHtml(r.breaks)}</td>
          <td>${escapeHtml(r.mitigation)}</td>
        </tr>
      `;
      }
    ).join('');

    dom.onepagerRisksTbody.querySelectorAll('.op-risk-row').forEach((row) => {
      row.addEventListener('click', () => {
        const code = row.dataset.riskCode;
        setView('simulator');
        selectRisk(code);
      });
    });
  }

  function selectRisk(code) {
    state.selectedRiskCode = code;
    renderRisksBlock();
    renderLiveExplanation();
    applyCanvasHighlights();
    const risk = RISKS.find((r) => r.code === code);
    if (risk && state.viewer) {
      focusNodes(risk.focusIds);
    }
    if (risk && dom.riskDetail && typeof dom.riskDetail.scrollIntoView === 'function') {
      requestAnimationFrame(() => dom.riskDetail.scrollIntoView({ behavior: 'auto', block: 'nearest' }));
    }
  }

  function clearCanvasMarkers() {
    if (!state.viewer) return;
    const canvas = state.viewer.get('canvas');
    const registry = state.viewer.get('elementRegistry');
    const markerClasses = [
      'bpmn-node-done',
      'bpmn-node-active',
      'bpmn-node-risk',
      'bpmn-node-inspected',
      'bpmn-edge-done',
      'bpmn-edge-active',
      'bpmn-edge-risk'
    ];
    registry.getAll().forEach((el) => {
      markerClasses.forEach((cls) => {
        try {
          canvas.removeMarker(el.id, cls);
        } catch (_) {
          // ignore
        }
      });
    });
  }

  function computeDoneSets() {
    const step = currentStep();
    const activeNodesSet = new Set(step.activeNodes || []);
    const activeEdgesSet = new Set(step.activeEdges || []);
    const doneNodes = new Set();
    const doneEdges = new Set();

    for (let i = 0; i < state.stepIndex; i += 1) {
      const prev = STEP_DEFS[state.steps[i]];
      if (!prev) continue;
      (prev.activeNodes || []).forEach((id) => {
        if (!activeNodesSet.has(id)) doneNodes.add(id);
      });
      (prev.doneNodes || []).forEach((id) => {
        if (!activeNodesSet.has(id)) doneNodes.add(id);
      });
      (prev.activeEdges || []).forEach((id) => {
        if (!activeEdgesSet.has(id)) doneEdges.add(id);
      });
      (prev.doneEdges || []).forEach((id) => {
        if (!activeEdgesSet.has(id)) doneEdges.add(id);
      });
    }

    (step.doneNodes || []).forEach((id) => {
      if (!activeNodesSet.has(id)) doneNodes.add(id);
    });
    (step.doneEdges || []).forEach((id) => {
      if (!activeEdgesSet.has(id)) doneEdges.add(id);
    });

    return { doneNodes, doneEdges };
  }

  function applyCanvasHighlights() {
    if (!state.viewer) return;
    clearCanvasMarkers();
    const canvas = state.viewer.get('canvas');
    const registry = state.viewer.get('elementRegistry');
    const step = currentStep();
    const { doneNodes, doneEdges } = computeDoneSets();

    const addSafeMarker = (id, shapeCls, edgeCls) => {
      const el = registry.get(id);
      if (!el) return;
      const isEdge = Boolean(el.waypoints);
      canvas.addMarker(id, isEdge ? edgeCls : shapeCls);
    };

    doneNodes.forEach((id) => addSafeMarker(id, 'bpmn-node-done', 'bpmn-edge-done'));
    doneEdges.forEach((id) => addSafeMarker(id, 'bpmn-node-done', 'bpmn-edge-done'));
    step.activeNodes.forEach((id) => addSafeMarker(id, 'bpmn-node-active', 'bpmn-edge-active'));
    step.activeEdges.forEach((id) => addSafeMarker(id, 'bpmn-node-active', 'bpmn-edge-active'));

    if (state.selectedRiskCode) {
      const risk = RISKS.find((r) => r.code === state.selectedRiskCode);
      if (risk) {
        risk.highlightIds.forEach((id) => addSafeMarker(id, 'bpmn-node-risk', 'bpmn-edge-risk'));
      }
    }

    if (state.inspectedElementId && registry.get(state.inspectedElementId)) {
      canvas.addMarker(state.inspectedElementId, 'bpmn-node-inspected');
    }
  }

  function animateViewbox(targetVb, duration = 300) {
    if (!state.viewer || !targetVb) return;
    if (state.cameraAnimRaf) {
      cancelAnimationFrame(state.cameraAnimRaf);
      state.cameraAnimRaf = null;
    }
    const canvas = state.viewer.get('canvas');
    if (prefersReducedMotion()) {
      canvas.viewbox(targetVb);
      return;
    }
    const currentVb = canvas.viewbox();
    const startVb = {
      x: currentVb.x,
      y: currentVb.y,
      width: currentVb.width,
      height: currentVb.height
    };
    const startTs = performance.now();

    const stepAnim = (now) => {
      const raw = Math.min(1, (now - startTs) / duration);
      // Strong ease-out quart for calm, decisive Stripe/Linear camera feel
      const t = 1 - Math.pow(1 - raw, 4);
      canvas.viewbox({
        x: startVb.x + (targetVb.x - startVb.x) * t,
        y: startVb.y + (targetVb.y - startVb.y) * t,
        width: startVb.width + (targetVb.width - startVb.width) * t,
        height: startVb.height + (targetVb.height - startVb.height) * t
      });
      if (raw < 1) {
        state.cameraAnimRaf = requestAnimationFrame(stepAnim);
      } else {
        state.cameraAnimRaf = null;
      }
    };

    state.cameraAnimRaf = requestAnimationFrame(stepAnim);
  }

  function animateZoomBy(factor) {
    if (!state.viewer) return;
    const canvas = state.viewer.get('canvas');
    const vb = canvas.viewbox();
    const currentScale = vb.scale || canvas.zoom() || 1;
    const nextScale = Math.max(0.2, Math.min(2.2, currentScale * factor));
    const ratio = currentScale / nextScale;
    const newW = vb.width * ratio;
    const newH = vb.height * ratio;
    const cx = vb.x + vb.width / 2;
    const cy = vb.y + vb.height / 2;
    animateViewbox(
      {
        x: cx - newW / 2,
        y: cy - newH / 2,
        width: newW,
        height: newH
      },
      180
    );
  }

  function computeCenteredFitViewbox(canvas) {
    canvas.zoom('fit-viewport', 'auto');
    const svg = dom.bpmnCanvas.querySelector('svg');
    const viewport = svg ? svg.querySelector('g.viewport') : null;
    if (!viewport || typeof viewport.getBBox !== 'function') {
      return canvas.viewbox();
    }
    const bbox = viewport.getBBox();
    const vb = canvas.viewbox();
    if (!bbox || bbox.height <= 0 || vb.height <= bbox.height) {
      return vb;
    }
    return {
      x: vb.x,
      y: bbox.y - (vb.height - bbox.height) / 2 + 6,
      width: vb.width,
      height: vb.height
    };
  }

  function fitDiagram(animate = false) {
    if (!state.viewer) return;
    if (state.cameraAnimRaf) {
      cancelAnimationFrame(state.cameraAnimRaf);
      state.cameraAnimRaf = null;
    }
    const canvas = state.viewer.get('canvas');
    if (!animate || prefersReducedMotion()) {
      const targetVb = computeCenteredFitViewbox(canvas);
      canvas.viewbox(targetVb);
      return;
    }
    const startVb = canvas.viewbox();
    const targetVb = computeCenteredFitViewbox(canvas);
    canvas.viewbox({
      x: startVb.x,
      y: startVb.y,
      width: startVb.width,
      height: startVb.height
    });
    animateViewbox(targetVb, 280);
  }

  function focusNodes(nodeIds) {
    if (!state.viewer || !nodeIds || nodeIds.length === 0) return;
    const canvas = state.viewer.get('canvas');
    const registry = state.viewer.get('elementRegistry');

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    const extendBox = (x1, y1, x2, y2) => {
      if (![x1, y1, x2, y2].every(Number.isFinite)) return;
      minX = Math.min(minX, x1);
      minY = Math.min(minY, y1);
      maxX = Math.max(maxX, x2);
      maxY = Math.max(maxY, y2);
    };

    nodeIds.forEach((id) => {
      const el = registry.get(id);
      if (!el) return;
      if (Array.isArray(el.waypoints) && el.waypoints.length > 0) {
        // Ребра и стрелки (Sequence/Message Flow, Data Association): рамка по всем точкам излома.
        el.waypoints.forEach((pt) => extendBox(pt.x, pt.y, pt.x, pt.y));
      } else if (typeof el.x === 'number' && typeof el.width === 'number') {
        extendBox(el.x, el.y, el.x + el.width, el.y + el.height);
      }
      // Подпись элемента (например, «Электронный полис (на email)») тоже должна попасть в кадр.
      const lbl = el.label;
      if (lbl && typeof lbl.x === 'number' && typeof lbl.width === 'number') {
        extendBox(lbl.x, lbl.y, lbl.x + lbl.width, lbl.y + lbl.height);
      }
    });

    if (!Number.isFinite(minX)) return;

    const currentVb = canvas.viewbox();
    const aspect = currentVb.width / Math.max(1, currentVb.height);
    const boxW = maxX - minX;
    const boxH = maxY - minY;
    const targetW = Math.max(boxW + 580, 1280);
    const targetH = Math.max(boxH + 560, 900, targetW / Math.max(0.5, aspect));
    const finalW = Math.max(targetW, targetH * aspect);
    const finalH = finalW / Math.max(0.5, aspect);

    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    let targetY = cy - finalH / 2;
    if (targetY > 12 && targetY < 130) {
      targetY = 12;
    }
    const targetVb = {
      x: cx - finalW / 2,
      y: targetY,
      width: finalW,
      height: finalH
    };

    animateViewbox(targetVb, 340);
  }

  function animateStepTokens(edgeIds) {
    if (!state.viewer) return;
    if (state.tokenAnimRaf) {
      cancelAnimationFrame(state.tokenAnimRaf);
      state.tokenAnimRaf = null;
    }

    const svgRoot = dom.bpmnCanvas.querySelector('svg');
    if (!svgRoot) return;
    const viewport = svgRoot.querySelector('g.viewport');
    if (!viewport) return;

    const existingLayer = viewport.querySelector('g.bpmn-tokens-layer');
    if (existingLayer) existingLayer.remove();

    if (!edgeIds || edgeIds.length === 0) return;

    const ns = 'http://www.w3.org/2000/svg';
    const layer = document.createElementNS(ns, 'g');
    layer.setAttribute('class', 'bpmn-tokens-layer');
    viewport.appendChild(layer);

    const items = [];
    edgeIds.forEach((edgeId) => {
      const edgeGroup = viewport.querySelector(`g.djs-connection[data-element-id="${cssEscape(edgeId)}"]`);
      const pathEl = edgeGroup ? edgeGroup.querySelector('.djs-visual > path') : null;
      if (!pathEl || typeof pathEl.getTotalLength !== 'function') return;
      const total = pathEl.getTotalLength();
      if (!total || total <= 0) return;

      const halo = document.createElementNS(ns, 'circle');
      halo.setAttribute('class', 'bpmn-token-halo');
      halo.setAttribute('r', '10');

      const dot = document.createElementNS(ns, 'circle');
      dot.setAttribute('class', 'bpmn-token-dot');
      dot.setAttribute('r', '5');

      layer.appendChild(halo);
      layer.appendChild(dot);
      items.push({ pathEl, total, halo, dot });
    });

    if (items.length === 0) return;

    const setAtProgress = (progress) => {
      items.forEach(({ pathEl, total, halo, dot }) => {
        const pt = pathEl.getPointAtLength(total * progress);
        halo.setAttribute('cx', pt.x.toFixed(1));
        halo.setAttribute('cy', pt.y.toFixed(1));
        dot.setAttribute('cx', pt.x.toFixed(1));
        dot.setAttribute('cy', pt.y.toFixed(1));
      });
    };

    if (prefersReducedMotion()) {
      setAtProgress(0.82);
      return;
    }

    const duration = 560;
    const startTs = performance.now();
    const tick = (now) => {
      const raw = Math.min(1, (now - startTs) / duration);
      const eased = raw < 0.5 ? 2 * raw * raw : 1 - Math.pow(-2 * raw + 2, 2) / 2;
      setAtProgress(eased * 0.84);
      if (raw < 1) {
        state.tokenAnimRaf = requestAnimationFrame(tick);
      } else {
        state.tokenAnimRaf = null;
      }
    };
    state.tokenAnimRaf = requestAnimationFrame(tick);
  }

  function getElementHumanName(bo) {
    if (!bo) return 'Элемент процесса';
    const meta = bo.id ? ELEMENT_META[bo.id] : null;
    if (meta?.name) return meta.name;
    if (bo.name) return bo.name;
    return 'Элемент процесса';
  }

  function describeFlowSide(flowEl, direction) {
    const bo = flowEl.businessObject || {};
    if (bo.$type === 'bpmn:DataOutputAssociation') {
      return `Запись в: ${getElementHumanName(bo.targetRef)}`;
    }
    const peer = direction === 'incoming' ? bo.sourceRef : bo.targetRef;
    const peerName = getElementHumanName(peer);
    const prefix = direction === 'incoming' ? 'От' : 'К';
    if (bo.$type === 'bpmn:MessageFlow') {
      return bo.name ? `${prefix}: ${peerName} · сообщение «${bo.name}»` : `${prefix}: ${peerName}`;
    }
    return bo.name ? `${prefix}: ${peerName} («${bo.name}»)` : `${prefix}: ${peerName}`;
  }

  function describeFlowSummary(flowEl) {
    const bo = flowEl.businessObject || {};
    const srcName = getElementHumanName(bo.sourceRef);
    const tgtName = getElementHumanName(bo.targetRef);
    if (bo.$type === 'bpmn:DataOutputAssociation') {
      return `Запись данных в «${tgtName}»`;
    }
    const title = bo.name ? `«${bo.name}»` : 'Переход';
    return `${title}: от «${srcName}» к «${tgtName}»`;
  }

  function formatBpmnType(bo) {
    if (!bo || !bo.$type) return 'Элемент процесса (BPMN 2.0)';
    const rawType = bo.$type.replace('bpmn:', '');
    const eventDefs = Array.isArray(bo.eventDefinitions) ? bo.eventDefinitions : [];
    const firstEventType = eventDefs[0]?.$type || '';

    if (rawType === 'ServiceTask') {
      if (bo.loopCharacteristics?.$type === 'bpmn:MultiInstanceLoopCharacteristics' && !bo.loopCharacteristics.isSequential) {
        return 'Сервисная задача · веерный опрос (Parallel Multi-Instance)';
      }
      return 'Сервисная задача (Service Task)';
    }
    if (rawType === 'SendTask') return 'Задача отправки (Send Task)';
    if (rawType === 'ReceiveTask') return 'Задача получения (Receive Task)';
    if (rawType === 'UserTask') return 'Пользовательская задача (User Task)';
    if (rawType === 'ScriptTask') return 'Скриптовая задача (Script Task)';
    if (rawType === 'Task') return 'Задача (Task)';

    if (rawType === 'StartEvent') {
      if (firstEventType === 'bpmn:MessageEventDefinition') return 'Стартовое событие-сообщение (Message Start Event)';
      if (firstEventType === 'bpmn:TimerEventDefinition') return 'Стартовый таймер (Timer Start Event)';
      return 'Стартовое событие (Start Event)';
    }
    if (rawType === 'IntermediateCatchEvent') {
      if (firstEventType === 'bpmn:MessageEventDefinition') return 'Промежуточное событие-сообщение (Message Catch Event)';
      if (firstEventType === 'bpmn:TimerEventDefinition') return 'Промежуточный таймер (Timer Catch Event)';
      return 'Промежуточное событие (Intermediate Catch Event)';
    }
    if (rawType === 'BoundaryEvent') {
      if (firstEventType === 'bpmn:TimerEventDefinition') return 'Граничный таймер (Boundary Timer Event)';
      if (firstEventType === 'bpmn:MessageEventDefinition') return 'Граничное событие-сообщение (Boundary Message Event)';
      return 'Граничное событие (Boundary Event)';
    }
    if (rawType === 'EndEvent') return 'Конечное событие (End Event)';

    if (rawType === 'ExclusiveGateway') return 'Исключающий шлюз (Exclusive Gateway)';
    if (rawType === 'EventBasedGateway') return 'Событийный шлюз (Event-Based Gateway)';
    if (rawType === 'ParallelGateway') return 'Параллельный шлюз (Parallel Gateway)';
    if (rawType === 'InclusiveGateway') return 'Включающий шлюз (Inclusive Gateway)';

    if (rawType === 'DataStoreReference') return 'Хранилище данных (Data Store)';
    if (rawType === 'DataObjectReference') return 'Объект данных (Data Object)';
    if (rawType === 'Participant') {
      if (bo.participantMultiplicity) return 'Внешние участники · множество (Multi-Instance Pool)';
      return bo.processRef
        ? 'Участник · белый пул (Pool)'
        : 'Внешний участник · черный ящик (Collapsed Pool)';
    }
    if (rawType === 'Lane') return 'Дорожка (Lane)';

    if (rawType === 'MessageFlow') return 'Поток сообщений (Message Flow)';
    if (rawType === 'SequenceFlow') return 'Поток управления (Sequence Flow)';
    if (rawType === 'DataOutputAssociation') return 'Запись в хранилище (Data Association)';
    if (rawType === 'DataInputAssociation') return 'Чтение из хранилища (Data Association)';
    if (rawType === 'Association') return 'Ассоциация (Association)';

    const spaced = rawType.replace(/([a-z])([A-Z])/g, '$1 $2');
    return `Элемент BPMN (${spaced})`;
  }

  function openInspector(element) {
    if (!element || !element.id) return;
    if (element.id === 'Collaboration_InsurancePurchase' || element.id === 'Process_App') {
      return;
    }

    state.inspectedElementId = element.id;
    applyCanvasHighlights();
    renderLiveExplanation();

    const bo = element.businessObject || {};
    const meta = ELEMENT_META[element.id];
    const typeName = meta?.bpmnType || formatBpmnType(bo);
    const title = meta?.name || bo.name || (element.waypoints ? describeFlowSummary(element) : 'Элемент процесса');
    const role =
      meta?.role ||
      (element.waypoints
        ? `Связь процесса (${describeFlowSummary(element)}).`
        : 'Элемент процесса OMG BPMN 2.0.');

    const incoming = (element.incoming || []).map((f) => describeFlowSide(f, 'incoming'));
    const outgoing = (element.outgoing || []).map((f) => describeFlowSide(f, 'outgoing'));
    const risks = meta?.risks || [];

    dom.inspectorType.textContent = typeName;
    dom.inspectorTitle.textContent = title;
    dom.inspectorTitle.setAttribute('title', element.id);
    dom.inspectorPanel.setAttribute('data-element-id', element.id);

    const risksHtml =
      risks.length > 0
        ? `<div class="inspector-risk-chips">${risks
            .map(
              (code) =>
                `<button type="button" class="inspector-risk-btn" data-risk-code="${code}">${code}</button>`
            )
            .join('')}</div>`
        : '<span style="color:#5c626e;">Прямых рисков R1-R6 к этому узлу не привязано.</span>';

    dom.inspectorContent.innerHTML = `
      <div>${escapeHtml(role)}</div>
      <div>
        <div class="inspector-section-title">Входящие потоки (${incoming.length})</div>
        ${
          incoming.length
            ? `<ul class="inspector-flow-list">${incoming.map((x) => `<li>${escapeHtml(x)}</li>`).join('')}</ul>`
            : '<span style="color:#5c626e;">Нет входящих потоков</span>'
        }
      </div>
      <div>
        <div class="inspector-section-title">Исходящие потоки (${outgoing.length})</div>
        ${
          outgoing.length
            ? `<ul class="inspector-flow-list">${outgoing.map((x) => `<li>${escapeHtml(x)}</li>`).join('')}</ul>`
            : '<span style="color:#5c626e;">Нет исходящих потоков</span>'
        }
      </div>
      <div>
        <div class="inspector-section-title">Связанные риски (R1-R6)</div>
        ${risksHtml}
      </div>
    `;

    dom.inspectorContent.querySelectorAll('.inspector-risk-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectRisk(btn.dataset.riskCode);
      });
    });

    dom.inspectorPanel.classList.remove('is-hidden');
    if (state.viewer) {
      const focusTarget = state.selectedRiskCode
        ? (RISKS.find((r) => r.code === state.selectedRiskCode)?.focusIds || [element.id])
        : [element.id];
      requestAnimationFrame(() => {
        state.viewer.get('canvas').resized();
        focusNodes(focusTarget);
      });
    }
  }

  function closeInspector() {
    state.inspectedElementId = null;
    dom.inspectorPanel.classList.add('is-hidden');
    dom.inspectorPanel.removeAttribute('data-element-id');
    applyCanvasHighlights();
    renderLiveExplanation();
    if (state.viewer) {
      requestAnimationFrame(() => {
        state.viewer.get('canvas').resized();
        if (state.selectedRiskCode) {
          const risk = RISKS.find((r) => r.code === state.selectedRiskCode);
          if (risk) focusNodes(risk.focusIds);
        } else if (state.stepIndex === 0) {
          fitDiagram();
        } else {
          focusNodes(currentStep().activeNodes);
        }
      });
    }
  }

  function triggerDownload(filename, url, base64Fallback, mimeType) {
    const a = document.createElement('a');
    if (window.location.protocol !== 'file:') {
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      return;
    }
    if (base64Fallback) {
      const bin = atob(base64Fallback);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i += 1) {
        bytes[i] = bin.charCodeAt(i);
      }
      const blob = new Blob([bytes], { type: mimeType });
      const blobUrl = URL.createObjectURL(blob);
      a.href = blobUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
    }
  }

  function decodeBase64Utf8(base64) {
    const bin = atob(base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) {
      bytes[i] = bin.charCodeAt(i);
    }
    return new TextDecoder('utf-8').decode(bytes);
  }

  async function loadBpmnXml() {
    if (window.location.protocol !== 'file:') {
      try {
        const res = await fetch('./assets/insurance-policy-purchase.bpmn', { cache: 'no-store' });
        if (res.ok) {
          return await res.text();
        }
      } catch (_) {
        // Fallback to embedded bundle
      }
    }
    if (window.BPMN_BUNDLE_DATA && window.BPMN_BUNDLE_DATA.bpmnBase64) {
      return decodeBase64Utf8(window.BPMN_BUNDLE_DATA.bpmnBase64);
    }
    throw new Error('BPMN XML source not found');
  }

  async function initBpmnViewer() {
    const viewer = new BpmnJS({ container: '#bpmn-canvas' });
    state.viewer = viewer;

    const xml = await loadBpmnXml();
    const { warnings } = await viewer.importXML(xml);
    if (warnings && warnings.length > 0) {
      console.warn('BPMN import warnings:', warnings);
    }

    const eventBus = viewer.get('eventBus');
    eventBus.on('element.click', ({ element }) => {
      openInspector(element);
    });

    fitDiagram();
    applyCanvasHighlights();
    animateStepTokens(currentStep().activeEdges);
  }

  function bindGlobalEvents() {
    dom.tabSimulator.addEventListener('click', () => setView('simulator'));
    dom.tabOnepager.addEventListener('click', () => setView('onepager'));

    dom.presetBtns.forEach((btn) => {
      btn.addEventListener('click', () => selectPreset(btn.dataset.preset));
    });

    dom.btnPrev.addEventListener('click', () => {
      stopAutoPlay();
      goToStep(state.stepIndex - 1);
    });

    dom.btnNext.addEventListener('click', () => {
      stopAutoPlay();
      goToStep(state.stepIndex + 1);
    });

    dom.btnAuto.addEventListener('click', () => toggleAutoPlay());

    dom.btnReset.addEventListener('click', () => resetScenario());

    dom.btnClearRisk.addEventListener('click', () => selectRisk(null));

    dom.btnFit.addEventListener('click', () => fitDiagram(true));
    dom.btnZoomIn.addEventListener('click', () => animateZoomBy(1.2));
    dom.btnZoomOut.addEventListener('click', () => animateZoomBy(1 / 1.2));
    dom.btnFullscreen.addEventListener('click', () => {
      const isFs = dom.canvasWorkspace.classList.toggle('is-fullscreen');
      dom.btnFullscreen.textContent = isFs ? 'Свернуть' : 'На весь экран';
      if (state.viewer) {
        requestAnimationFrame(() => state.viewer.get('canvas').resized());
      }
    });

    dom.btnCloseInspector.addEventListener('click', () => closeInspector());
    dom.btnPrintOnepager.addEventListener('click', () => window.print());

    dom.btnDownloadBpmn.addEventListener('click', () => {
      triggerDownload(
        'Схема_покупки_страхового_полиса.bpmn',
        './assets/insurance-policy-purchase.bpmn',
        window.BPMN_BUNDLE_DATA?.bpmnBase64,
        'application/xml'
      );
    });
    dom.btnDownloadSvg.addEventListener('click', () => {
      triggerDownload(
        'Схема_покупки_страхового_полиса.svg',
        './assets/insurance-policy-purchase.svg',
        window.BPMN_BUNDLE_DATA?.svgBase64,
        'image/svg+xml'
      );
    });
    dom.btnDownloadPng.addEventListener('click', () => {
      triggerDownload(
        'Схема_покупки_страхового_полиса.png',
        './assets/insurance-policy-purchase.png',
        window.BPMN_BUNDLE_DATA?.pngBase64,
        'image/png'
      );
    });

    window.addEventListener('resize', () => {
      if (state.viewer && state.view === 'simulator') {
        state.viewer.get('canvas').resized();
      }
    });
  }

  function initGlobalHelpTooltips() {
    const tipEl = document.getElementById('global-help-tooltip');
    if (!tipEl) return;

    let activeBtn = null;

    function positionAndShow(btn) {
      const text = btn.getAttribute('data-help-tip');
      if (!text) return;
      activeBtn = btn;
      tipEl.textContent = text;
      tipEl.setAttribute('aria-hidden', 'false');
      tipEl.classList.add('is-visible');

      const br = btn.getBoundingClientRect();
      const tr = tipEl.getBoundingClientRect();
      const margin = 12;

      let top = br.bottom + 8;
      if (top + tr.height > window.innerHeight - margin) {
        top = Math.max(margin, br.top - tr.height - 8);
      }

      let left = br.left + br.width / 2 - tr.width / 2;
      left = Math.max(margin, Math.min(left, window.innerWidth - tr.width - margin));

      tipEl.style.top = `${Math.round(top)}px`;
      tipEl.style.left = `${Math.round(left)}px`;
    }

    function hideTooltip(targetBtn) {
      if (targetBtn && targetBtn !== activeBtn) return;
      activeBtn = null;
      tipEl.classList.remove('is-visible');
      tipEl.setAttribute('aria-hidden', 'true');
    }

    document.addEventListener('mouseover', (e) => {
      const btn = e.target?.closest?.('[data-help-tip]');
      if (btn && btn !== activeBtn) {
        positionAndShow(btn);
      }
    });

    document.addEventListener('mouseout', (e) => {
      const btn = e.target?.closest?.('[data-help-tip]');
      if (btn && (!e.relatedTarget || !btn.contains(e.relatedTarget))) {
        hideTooltip(btn);
      }
    });

    document.addEventListener('focusin', (e) => {
      const btn = e.target?.closest?.('[data-help-tip]');
      if (btn) {
        positionAndShow(btn);
      }
    });

    document.addEventListener('focusout', (e) => {
      const btn = e.target?.closest?.('[data-help-tip]');
      if (btn && (!e.relatedTarget || !btn.contains(e.relatedTarget))) {
        hideTooltip(btn);
      }
    });

    document.addEventListener('scroll', () => {
      if (activeBtn && document.contains(activeBtn) && activeBtn.matches(':hover')) {
        const r = activeBtn.getBoundingClientRect();
        if (r.bottom > 0 && r.top < window.innerHeight) {
          positionAndShow(activeBtn);
          return;
        }
      }
      hideTooltip();
    }, true);
    window.addEventListener('resize', () => hideTooltip());
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') hideTooltip();
    });
    document.addEventListener('click', (e) => {
      const helpBtn = e.target?.closest?.('.help-tip-btn');
      if (helpBtn && helpBtn.hasAttribute('data-help-tip')) {
        e.stopPropagation();
        if (activeBtn === helpBtn && tipEl.classList.contains('is-visible')) {
          hideTooltip(helpBtn);
        } else {
          positionAndShow(helpBtn);
        }
        return;
      }
      if (activeBtn && !activeBtn.contains(e.target)) {
        hideTooltip();
      }
    });
  }

  async function bootstrap() {
    renderRisksBlock();
    renderOnePagerTable();
    renderControlState();
    renderMiniPrototype();
    renderTraceBar();
    bindGlobalEvents();
    initGlobalHelpTooltips();
    await initBpmnViewer();
  }

  bootstrap().catch((err) => {
    console.error('Simulator initialization failed:', err);
    dom.liveText.textContent = `Ошибка загрузки симулятора: ${err.message}`;
  });
})();
