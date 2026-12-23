# Alifba · Сверка бизнес-требований с ТЗ

Основа — [ТЗ 1.5 от 23 декабря 2026 года](Alifba_требования_и_реализованные_доработки_2026-11-25.md). Из §§3–6 сохранены действующие правила витрины. При расхождениях приоритет у §§10–12. §§1–2 и 7–9 содержат историю, технические сведения о макете и прежние варианты решений.

Коды пунктов совпадают с идентификаторами в выгрузке комментариев. Номера строк относятся к исходному Markdown. В таблице каждая непустая строка с текстом или данными учитывается один раз, заголовки и разделители пропущены.

В редакции 12 разделов. Пунктов — 55. Из 188 строк ТЗ сопоставлено 183, для остальных указаны причины исключения. Проверены ссылки на все 28 сценариев приёмки из §12.

В [матрице QA](qa-audit/01-requirements-matrix.md) 166 из 177 проверок ссылаются на строки этих разделов. Связи для §12 дополнены из таблицы приёмки аудита. Совпадение ссылки помогает найти материал, но само по себе не доказывает полноту формулировки.

## Границы редакции

- Примеры наполнения описывают стартовый ассортимент. Число публикаций и товаров не задаёт лимита. Для переводов и Ozon действуют строки 449–451 вместо старых формулировок §§3–5.
- Форма обратной связи (§5) и вход по почте (§10) — разные сценарии. Получатель обращений и отправка писем определены в строке 423.
- Автозаполнение получателя из последнего заказа учтено в ТЗ 1.5 и BUY-01 ([C30](qa-audit/01-requirements-matrix.md#c30)). Перенос полей незавершённого оформления при смене языка описан в LANG-01 ([C57](qa-audit/01-requirements-matrix.md#c57)). Матрица QA отражает прошлую редакцию. Для кассира и возвратов действуют обновлённые критерии §12.
- Пункты о запуске сохраняют требования к нагрузке, проверке реквизитов и договоров. Исключены бюджет, имена участников, закрытые реквизиты и пути к служебным файлам.
- [Вопросы 14–22](Alifba_вопросы_к_ТЗ_2026-12-14.md) уточняют условия запуска. Выбор кассы, регламент возвратов и условия поставщиков требуют согласования.
- Отдельные проверки прототипа без прямой ссылки на §§3–6 и 10–12 не создают обязательств для коммерческой версии. Это [S35](qa-audit/01-requirements-matrix.md#s35), [S36](qa-audit/01-requirements-matrix.md#s36), [S37](qa-audit/01-requirements-matrix.md#s37), [C01](qa-audit/01-requirements-matrix.md#c01), [C02](qa-audit/01-requirements-matrix.md#c02), [C03](qa-audit/01-requirements-matrix.md#c03), [C30](qa-audit/01-requirements-matrix.md#c30), [C33](qa-audit/01-requirements-matrix.md#c33), [C34](qa-audit/01-requirements-matrix.md#c34), [C36](qa-audit/01-requirements-matrix.md#c36), [C60](qa-audit/01-requirements-matrix.md#c60).

## Справочник пунктов

| Раздел | Код для YAML | Пункт | Источники в ТЗ |
| --- | --- | --- | --- |
| Витрина и товары | HOME-01 | Что продаёт магазин | §10:334, §10:336, §10:394, §11:518, §12:598 |
| Витрина и товары | HOME-02 | Главная страница | §3:97, §6:216, §6:218, §10:334 |
| Витрина и товары | HOME-03 | Баннеры и события | §3:101, §3:103, §3:107, §3:109, §10:447-448, §10:452 |
| Витрина и товары | HOME-04 | Подборка товаров | §3:113, §3:115, §10:334, §10:336, §10:447 |
| Витрина и товары | HOME-05 | Карточка товара и наличие | §3:119, §3:121, §10:439, §10:449, §12:563 |
| Витрина и товары | HOME-06 | Покупка на Ozon | §5:169, §5:173, §6:202, §6:204, §10:449, §12:563 |
| Поиск и языки | FIND-01 | Как работает поиск | §4:127, §4:129, §10:334 |
| Поиск и языки | FIND-02 | Результаты и ссылки | §4:131, §4:135, §4:149 |
| Поиск и языки | LANG-01 | Переход между русским и английским | §4:139, §4:141, §4:143, §4:145, §4:149, §10:450-451, §12:564, §12:596-598 |
| Магазины и связь | INFO-01 | Адреса и часы работы | §6:189-190, §6:192, §6:194, §6:198, §6:202, §10:365, §12:593 |
| Магазины и связь | INFO-02 | Контакты и справка | §6:198, §6:202, §6:206, §6:208, §6:210, §6:214, §6:216 |
| Магазины и связь | INFO-03 | Как задать вопрос магазину | §5:177, §5:179, §10:336, §10:423, §12:597 |
| Вход и личный кабинет | AUTH-01 | Регистрация и заказ без входа | §10:342, §10:403-405, §10:413, §12:565 |
| Вход и личный кабинет | AUTH-02 | Вход по электронной почте | §10:406, §10:414, §12:566 |
| Вход и личный кабинет | AUTH-03 | Исправление почты и восстановление доступа | §10:407, §10:413, §10:430, §10:433, §12:567 |
| Вход и личный кабинет | AUTH-04 | Что видно в кабинете | §10:409, §10:379, §12:598 |
| Вход и личный кабинет | MAIL-01 | Какие письма получает покупатель | §10:413-421, §10:423, §10:450, §12:597 |
| Корзина и оформление | CART-01 | Состав корзины | §5:155, §5:157, §10:340, §10:366, §12:564 |
| Корзина и оформление | CART-02 | Если товара стало меньше | §10:341, §10:447, §12:568 |
| Корзина и оформление | BUY-01 | Что проверяет покупатель перед заказом | §5:161, §10:342, §10:365-367, §12:568-569, §12:592 |
| Корзина и оформление | BUY-02 | Номер заказа и резерв | §5:165, §10:343-344, §12:569-570 |
| Корзина и оформление | BUY-03 | Какие данные можно изменить | §10:348, §10:352-353, §10:355, §12:571, §12:578 |
| Корзина и оформление | BUY-04 | Как повторить заказ | §10:354, §10:357, §10:359, §12:571 |
| Доставка и самовывоз | SHIP-01 | Перевозчик и стоимость | §10:365-368, §10:371, §12:592 |
| Доставка и самовывоз | SHIP-02 | Отправка и вручение | §10:368-369, §10:373, §10:418, §12:592 |
| Доставка и самовывоз | SHIP-03 | К согласованию · условия доставки | §10:371, §10:369, §10:463 |
| Доставка и самовывоз | PICK-01 | Получение в магазине | §10:365-369, §10:373, §10:375, §10:397, §12:593 |
| Доставка и самовывоз | PICK-02 | Срок хранения заказа | §10:369, §10:373, §10:385, §12:593-594 |
| Статусы заказов | FLOW-01 | Шесть статусов исполнения | §10:379, §10:383-388, §12:591 |
| Статусы заказов | FLOW-02 | Что происходит при запросе отмены | §10:392-395, §10:397, §12:581-582, §12:593 |
| Управление магазином | TEAM-01 | Полномочия сотрудников | §10:429-431, §10:433, §12:595 |
| Управление магазином | TEAM-02 | Список заказов и журнал действий | §10:431, §10:433, §10:435, §12:595 |
| Управление магазином | STOCK-01 | Как считается доступный остаток | §10:440-442, §12:570, §12:583 |
| Управление магазином | STOCK-02 | Расхождения и границы учёта | §10:442-443 |
| Управление магазином | EDIT-01 | Что можно менять на витрине | §10:336, §10:447-448, §12:568, §12:596 |
| Управление магазином | EDIT-02 | Перевод и проверка материалов | §10:450, §10:452, §12:596 |
| Оплата и сверка платежей | PAY-01 | Где и сколько платит покупатель | §10:367, §10:451, §11:477, §12:578 |
| Оплата и сверка платежей | PAY-02 | Один час на начало оплаты заказа с доставкой | §10:367, §11:477, §11:501, §11:503, §12:577, §12:579 |
| Оплата и сверка платежей | PAY-03 | Как магазин узнаёт результат | §11:479, §11:507-510, §12:577, §12:580, §12:585 |
| Оплата и сверка платежей | PAY-04 | Платёж начат на 59-й минуте | §10:393, §11:512, §11:514, §12:580 |
| Кассы и чеки | FISC-01 | Чек для покупателя | §11:483, §11:494-497, §11:524, §12:585 |
| Кассы и чеки | FISC-02 | Если чек задержался или произошла ошибка | §11:495, §11:497, §11:524, §12:585, §12:591, §12:595 |
| Кассы и чеки | FISC-03 | К согласованию · выбор кассы | §11:471, §11:487-488, §11:490, §11:494-497, §11:552 |
| Отказы и возвраты | REF-01 | Если покупатель отказывается от заказа | §10:392-395, §10:397, §11:528-531, §12:581-582 |
| Отказы и возвраты | REF-02 | Заявка на возврат после получения | §10:387, §11:518-519, §11:531, §12:583 |
| Отказы и возвраты | REF-03 | Кто возвращает деньги и как проверить результат | §10:431, §11:520-522, §11:524, §12:582-584, §12:595 |
| Отказы и возвраты | REF-04 | Когда товар снова доступен для продажи | §11:524, §11:530-531, §12:583 |
| Отказы и возвраты | REF-05 | К согласованию · сроки и расчёт суммы | §11:524, §11:528-531, §11:533, §11:545, §11:552 |
| Подготовка к запуску | LAUNCH-01 | Подключение ЮKassa | §11:469, §11:478-479, §11:551-552, §12:557, §12:585 |
| Подготовка к запуску | LAUNCH-02 | К согласованию · условия приёма платежей | §11:469, §11:490, §11:537, §11:551-552 |
| Подготовка к запуску | LAUNCH-03 | Что проверить на витрине | §10:443, §10:452, §11:473, §11:537, §11:541-544, §11:552 |
| Подготовка к запуску | LAUNCH-04 | Документы для покупателей | §10:429, §10:450, §11:501, §11:533, §11:545, §11:547 |
| Подготовка к запуску | LAUNCH-05 | Размещение и восстановление магазина | §10:456-457, §10:460, §12:600 |
| Подготовка к запуску | LAUNCH-06 | Поисковые системы и аналитика | §10:458-459, §12:599 |
| Подготовка к запуску | LAUNCH-07 | Приёмка и обучение сотрудников | §10:461, §12:557, §12:585, §12:598-600 |

## §3 · Главная страница и товары

| Строка | Тема | Пункты редакции или причина исключения | Связанные строки QA |
| --- | --- | --- | --- |
| 97 | Актуальная структура главной | HOME-02 | [S01](qa-audit/01-requirements-matrix.md#s01) |
| 101 | Большой баннер | HOME-03 | [S02](qa-audit/01-requirements-matrix.md#s02) |
| 103 | Большой баннер | HOME-03 | [S02](qa-audit/01-requirements-matrix.md#s02) |
| 107 | Маленький баннер и события | HOME-03 | [S03](qa-audit/01-requirements-matrix.md#s03) |
| 109 | Маленький баннер и события | HOME-03 | [S03](qa-audit/01-requirements-matrix.md#s03) |
| 113 | Единая лента товаров | HOME-04 | [S04](qa-audit/01-requirements-matrix.md#s04) |
| 115 | Единая лента товаров | HOME-04 | [S04](qa-audit/01-requirements-matrix.md#s04), [S05](qa-audit/01-requirements-matrix.md#s05), [S06](qa-audit/01-requirements-matrix.md#s06) |
| 119 | Подробная карточка | HOME-05 | [S07](qa-audit/01-requirements-matrix.md#s07) |
| 121 | Подробная карточка | HOME-05 | — |

## §4 · Поиск и языковые версии

| Строка | Тема | Пункты редакции или причина исключения | Связанные строки QA |
| --- | --- | --- | --- |
| 127 | Поиск | FIND-01 | [S13](qa-audit/01-requirements-matrix.md#s13) |
| 129 | Поиск | FIND-01 | [S13](qa-audit/01-requirements-matrix.md#s13), [S14](qa-audit/01-requirements-matrix.md#s14), [S15](qa-audit/01-requirements-matrix.md#s15) |
| 131 | Поиск | FIND-02 | [S16](qa-audit/01-requirements-matrix.md#s16), [S17](qa-audit/01-requirements-matrix.md#s17), [S18](qa-audit/01-requirements-matrix.md#s18) |
| 135 | Старые адреса каталога | FIND-02 | [S19](qa-audit/01-requirements-matrix.md#s19) |
| 139 | Русский и английский языки | LANG-01 | [S20](qa-audit/01-requirements-matrix.md#s20) |
| 141 | Русский и английский языки | LANG-01 | [S20](qa-audit/01-requirements-matrix.md#s20) |
| 143 | Русский и английский языки | LANG-01 | [S17](qa-audit/01-requirements-matrix.md#s17), [S20](qa-audit/01-requirements-matrix.md#s20), [S21](qa-audit/01-requirements-matrix.md#s21), [C57](qa-audit/01-requirements-matrix.md#c57) |
| 145 | Русский и английский языки | LANG-01 | [S20](qa-audit/01-requirements-matrix.md#s20) |
| 149 | Минимальные адреса страниц | FIND-02, LANG-01 | [S21](qa-audit/01-requirements-matrix.md#s21) |

## §5 · Корзина оплата и обратная связь

| Строка | Тема | Пункты редакции или причина исключения | Связанные строки QA |
| --- | --- | --- | --- |
| 155 | Корзина | CART-01 | [C05](qa-audit/01-requirements-matrix.md#c05), [C06](qa-audit/01-requirements-matrix.md#c06) |
| 157 | Корзина | CART-01 | — |
| 161 | Оформление и платёжный экран | BUY-01 | — |
| 163 | Оформление и платёжный экран | Прежний платёжный экран. Создание заказа и очистка корзины теперь регулируются §10, оплата — §11. | — |
| 165 | Оформление и платёжный экран | BUY-02 | — |
| 169 | Покупка через Ozon | HOME-06 | — |
| 171 | Покупка через Ozon | Общая ссылка на одну книгу отменена. Действует §10, строка 449. | — |
| 173 | Покупка через Ozon | HOME-06 | — |
| 177 | Обратная связь и вход | INFO-03 | [S22](qa-audit/01-requirements-matrix.md#s22) |
| 179 | Обратная связь и вход | INFO-03 | [S23](qa-audit/01-requirements-matrix.md#s23), [S24](qa-audit/01-requirements-matrix.md#s24), [S25](qa-audit/01-requirements-matrix.md#s25) |
| 181 | Обратная связь и вход | Информационный экран входа заменён личным кабинетом по §10, строки 403–409. | — |

## §6 · Актуальные контакты и информационные страницы

| Строка | Тема | Пункты редакции или причина исключения | Связанные строки QA |
| --- | --- | --- | --- |
| 185 | Актуальные контакты и информационные страницы | История публикации правок адресов. Действующие контакты приведены ниже. | — |
| 189 | Махачкала | INFO-01 | [S26](qa-audit/01-requirements-matrix.md#s26) |
| 190 | Каспийск | INFO-01 | [S26](qa-audit/01-requirements-matrix.md#s26) |
| 192 | Актуальные контакты и информационные страницы | INFO-01 | [S26](qa-audit/01-requirements-matrix.md#s26) |
| 194 | Актуальные контакты и информационные страницы | INFO-01 | [S26](qa-audit/01-requirements-matrix.md#s26) |
| 198 | Телефон и почта | INFO-01, INFO-02 | [S27](qa-audit/01-requirements-matrix.md#s27) |
| 202 | Где купить и социальные сети | HOME-06, INFO-01, INFO-02 | [S28](qa-audit/01-requirements-matrix.md#s28) |
| 204 | Где купить и социальные сети | HOME-06 | [S28](qa-audit/01-requirements-matrix.md#s28) |
| 206 | Где купить и социальные сети | INFO-02 | [S28](qa-audit/01-requirements-matrix.md#s28) |
| 208 | Где купить и социальные сети | INFO-02 | [S28](qa-audit/01-requirements-matrix.md#s28) |
| 210 | Где купить и социальные сети | INFO-02 | [S28](qa-audit/01-requirements-matrix.md#s28) |
| 214 | Футер и справочные страницы | INFO-02 | [S27](qa-audit/01-requirements-matrix.md#s27), [S29](qa-audit/01-requirements-matrix.md#s29) |
| 216 | Футер и справочные страницы | HOME-02, INFO-02 | [S29](qa-audit/01-requirements-matrix.md#s29) |
| 218 | Футер и справочные страницы | HOME-02 | [S30](qa-audit/01-requirements-matrix.md#s30) |

## §10 · Уточнения для коммерческого запуска

| Строка | Тема | Пункты редакции или причина исключения | Связанные строки QA |
| --- | --- | --- | --- |
| 334 | Границы первой версии | HOME-01, HOME-02, HOME-04, FIND-01 | [S01](qa-audit/01-requirements-matrix.md#s01), [S04](qa-audit/01-requirements-matrix.md#s04), [S32](qa-audit/01-requirements-matrix.md#s32), [S33](qa-audit/01-requirements-matrix.md#s33), [C38](qa-audit/01-requirements-matrix.md#c38) |
| 336 | Границы первой версии | HOME-01, HOME-04, INFO-03, EDIT-01 | [S22](qa-audit/01-requirements-matrix.md#s22), [C38](qa-audit/01-requirements-matrix.md#c38), [C40](qa-audit/01-requirements-matrix.md#c40), [C41](qa-audit/01-requirements-matrix.md#c41) |
| 340 | От корзины до заказа | CART-01 | [C04](qa-audit/01-requirements-matrix.md#c04), [C07](qa-audit/01-requirements-matrix.md#c07) |
| 341 | От корзины до заказа | CART-02 | [C06](qa-audit/01-requirements-matrix.md#c06), [C08](qa-audit/01-requirements-matrix.md#c08), [C09](qa-audit/01-requirements-matrix.md#c09), [C10](qa-audit/01-requirements-matrix.md#c10) |
| 342 | От корзины до заказа | AUTH-01, BUY-01 | [C11](qa-audit/01-requirements-matrix.md#c11), [C12](qa-audit/01-requirements-matrix.md#c12), [C13](qa-audit/01-requirements-matrix.md#c13), [C14](qa-audit/01-requirements-matrix.md#c14), [C39](qa-audit/01-requirements-matrix.md#c39), [C59](qa-audit/01-requirements-matrix.md#c59), [O55](qa-audit/01-requirements-matrix.md#o55) |
| 343 | От корзины до заказа | BUY-02 | [C15](qa-audit/01-requirements-matrix.md#c15), [C16](qa-audit/01-requirements-matrix.md#c16), [C17](qa-audit/01-requirements-matrix.md#c17), [C37](qa-audit/01-requirements-matrix.md#c37), [C39](qa-audit/01-requirements-matrix.md#c39), [C58](qa-audit/01-requirements-matrix.md#c58), [C61](qa-audit/01-requirements-matrix.md#c61) |
| 344 | От корзины до заказа | BUY-02 | [C09](qa-audit/01-requirements-matrix.md#c09), [C16](qa-audit/01-requirements-matrix.md#c16), [C18](qa-audit/01-requirements-matrix.md#c18), [C37](qa-audit/01-requirements-matrix.md#c37), [C39](qa-audit/01-requirements-matrix.md#c39) |
| 348 | Что фиксируется при оформлении | BUY-03 | [C19](qa-audit/01-requirements-matrix.md#c19) |
| 352 | Исправить опечатку | BUY-03 | [C56](qa-audit/01-requirements-matrix.md#c56), [O02](qa-audit/01-requirements-matrix.md#o02), [O55](qa-audit/01-requirements-matrix.md#o55) |
| 353 | Добавить, убрать или заменить товар, изменить количество, цену, способ получения или тариф | BUY-03 | [O03](qa-audit/01-requirements-matrix.md#o03) |
| 354 | Повторить заказ | BUY-04 | [C31](qa-audit/01-requirements-matrix.md#c31), [C32](qa-audit/01-requirements-matrix.md#c32) |
| 355 | Вернуть часть покупки | BUY-03 | [C31](qa-audit/01-requirements-matrix.md#c31), [C32](qa-audit/01-requirements-matrix.md#c32), [O36](qa-audit/01-requirements-matrix.md#o36) |
| 357 | Что фиксируется при оформлении | BUY-04 | [C31](qa-audit/01-requirements-matrix.md#c31), [C32](qa-audit/01-requirements-matrix.md#c32) |
| 359 | Что фиксируется при оформлении | BUY-04 | [C32](qa-audit/01-requirements-matrix.md#c32) |
| 365 | Выбор покупателя | INFO-01, BUY-01, SHIP-01, PICK-01 | [C12](qa-audit/01-requirements-matrix.md#c12), [C20](qa-audit/01-requirements-matrix.md#c20), [C21](qa-audit/01-requirements-matrix.md#c21) |
| 366 | Стоимость | CART-01, BUY-01, SHIP-01, PICK-01 | [C12](qa-audit/01-requirements-matrix.md#c12), [C20](qa-audit/01-requirements-matrix.md#c20), [C21](qa-audit/01-requirements-matrix.md#c21), [C62](qa-audit/01-requirements-matrix.md#c62), [A21](qa-audit/01-requirements-matrix.md#a21) |
| 367 | Оплата | BUY-01, SHIP-01, PICK-01, PAY-01, PAY-02 | [C12](qa-audit/01-requirements-matrix.md#c12), [C20](qa-audit/01-requirements-matrix.md#c20), [C21](qa-audit/01-requirements-matrix.md#c21), [O09](qa-audit/01-requirements-matrix.md#o09), [O22](qa-audit/01-requirements-matrix.md#o22) |
| 368 | Действия сотрудников | SHIP-01, SHIP-02, PICK-01 | [O07](qa-audit/01-requirements-matrix.md#o07), [O09](qa-audit/01-requirements-matrix.md#o09) |
| 369 | Контроль | SHIP-02, SHIP-03, PICK-01, PICK-02 | [O07](qa-audit/01-requirements-matrix.md#o07), [O10](qa-audit/01-requirements-matrix.md#o10) |
| 371 | Получение и оплата | SHIP-01, SHIP-03 | [C14](qa-audit/01-requirements-matrix.md#c14), [C53](qa-audit/01-requirements-matrix.md#c53), [A21](qa-audit/01-requirements-matrix.md#a21) |
| 373 | Получение и оплата | SHIP-02, PICK-01, PICK-02 | [O10](qa-audit/01-requirements-matrix.md#o10) |
| 375 | Получение и оплата | PICK-01 | [O11](qa-audit/01-requirements-matrix.md#o11) |
| 379 | Статусы и отмена | AUTH-04, FLOW-01 | [O06](qa-audit/01-requirements-matrix.md#o06) |
| 383 | Новый | FLOW-01 | [O06](qa-audit/01-requirements-matrix.md#o06) |
| 384 | В сборке | FLOW-01 | [O06](qa-audit/01-requirements-matrix.md#o06) |
| 385 | Готов к выдаче | PICK-02, FLOW-01 | [A26](qa-audit/01-requirements-matrix.md#a26), [O09](qa-audit/01-requirements-matrix.md#o09) |
| 386 | Отправлен | FLOW-01 | [O07](qa-audit/01-requirements-matrix.md#o07) |
| 387 | Выполнен | FLOW-01, REF-02 | [O08](qa-audit/01-requirements-matrix.md#o08), [O11](qa-audit/01-requirements-matrix.md#o11) |
| 388 | Отменён | FLOW-01 | [O14](qa-audit/01-requirements-matrix.md#o14), [O18](qa-audit/01-requirements-matrix.md#o18) |
| 392 | Покупатель отменяет неоплаченный заказ | FLOW-02, REF-01 | [O12](qa-audit/01-requirements-matrix.md#o12), [O14](qa-audit/01-requirements-matrix.md#o14) |
| 393 | Покупатель просит отмену, пока результат оплаты неизвестен | FLOW-02, PAY-04, REF-01 | [O30](qa-audit/01-requirements-matrix.md#o30), [O31](qa-audit/01-requirements-matrix.md#o31) |
| 394 | Покупатель отказывается от оплаченной доставки до отправки | HOME-01, FLOW-02, REF-01 | [O15](qa-audit/01-requirements-matrix.md#o15) |
| 395 | Посылка уже отправлена | FLOW-02, REF-01 | [O17](qa-audit/01-requirements-matrix.md#o17) |
| 397 | Статусы и отмена | PICK-01, FLOW-02, REF-01 | [C56](qa-audit/01-requirements-matrix.md#c56), [A26](qa-audit/01-requirements-matrix.md#a26), [O13](qa-audit/01-requirements-matrix.md#o13), [O15](qa-audit/01-requirements-matrix.md#o15), [O16](qa-audit/01-requirements-matrix.md#o16) |
| 403 | Регистрация | AUTH-01 | [C22](qa-audit/01-requirements-matrix.md#c22) |
| 404 | Заказ без входа | AUTH-01 | [C23](qa-audit/01-requirements-matrix.md#c23) |
| 405 | Уже зарегистрированный email | AUTH-01 | [C24](qa-audit/01-requirements-matrix.md#c24) |
| 406 | Вход покупателя | AUTH-02 | [C25](qa-audit/01-requirements-matrix.md#c25), [C26](qa-audit/01-requirements-matrix.md#c26), [C27](qa-audit/01-requirements-matrix.md#c27), [C28](qa-audit/01-requirements-matrix.md#c28) |
| 407 | Исправление email и восстановление доступа | AUTH-03 | [A04](qa-audit/01-requirements-matrix.md#a04), [A05](qa-audit/01-requirements-matrix.md#a05) |
| 409 | Кабинет и письма | AUTH-04 | [C29](qa-audit/01-requirements-matrix.md#c29), [C42](qa-audit/01-requirements-matrix.md#c42), [O01](qa-audit/01-requirements-matrix.md#o01) |
| 413 | Регистрация, автоматическая регистрация или смена email | AUTH-01, AUTH-03, MAIL-01 | [A05](qa-audit/01-requirements-matrix.md#a05), [O41](qa-audit/01-requirements-matrix.md#o41) |
| 414 | Новый вход покупателя | AUTH-02, MAIL-01 | [O41](qa-audit/01-requirements-matrix.md#o41) |
| 415 | Создан заказ | MAIL-01 | [O42](qa-audit/01-requirements-matrix.md#o42) |
| 416 | Оплата подтверждена | MAIL-01 | [O42](qa-audit/01-requirements-matrix.md#o42) |
| 417 | Менеджер исправил данные получателя | MAIL-01 | [O02](qa-audit/01-requirements-matrix.md#o02), [O42](qa-audit/01-requirements-matrix.md#o42) |
| 418 | Заказ отправлен | MAIL-01, SHIP-02 | [O43](qa-audit/01-requirements-matrix.md#o43) |
| 419 | Самовывоз готов | MAIL-01 | [O43](qa-audit/01-requirements-matrix.md#o43) |
| 420 | Заказ отменён | MAIL-01 | [O44](qa-audit/01-requirements-matrix.md#o44) |
| 421 | Получен результат возврата | MAIL-01 | [O44](qa-audit/01-requirements-matrix.md#o44) |
| 423 | Кабинет и письма | INFO-03, MAIL-01 | [S25](qa-audit/01-requirements-matrix.md#s25), [C51](qa-audit/01-requirements-matrix.md#c51), [C55](qa-audit/01-requirements-matrix.md#c55), [A27](qa-audit/01-requirements-matrix.md#a27), [O41](qa-audit/01-requirements-matrix.md#o41), [O42](qa-audit/01-requirements-matrix.md#o42), [O43](qa-audit/01-requirements-matrix.md#o43), [O44](qa-audit/01-requirements-matrix.md#o44) |
| 429 | Владелец | TEAM-01, LAUNCH-04 | [C29](qa-audit/01-requirements-matrix.md#c29), [A01](qa-audit/01-requirements-matrix.md#a01) |
| 430 | Менеджер | AUTH-03, TEAM-01 | [C29](qa-audit/01-requirements-matrix.md#c29), [A03](qa-audit/01-requirements-matrix.md#a03), [A04](qa-audit/01-requirements-matrix.md#a04) |
| 431 | Кассир | TEAM-01, TEAM-02, REF-03 | [C29](qa-audit/01-requirements-matrix.md#c29), [A03](qa-audit/01-requirements-matrix.md#a03), [O13](qa-audit/01-requirements-matrix.md#o13) |
| 433 | Админка и полномочия | AUTH-03, TEAM-01, TEAM-02 | [C29](qa-audit/01-requirements-matrix.md#c29), [C51](qa-audit/01-requirements-matrix.md#c51), [A01](qa-audit/01-requirements-matrix.md#a01), [A02](qa-audit/01-requirements-matrix.md#a02), [A06](qa-audit/01-requirements-matrix.md#a06), [A07](qa-audit/01-requirements-matrix.md#a07), [A25](qa-audit/01-requirements-matrix.md#a25) |
| 435 | Админка и полномочия | TEAM-02 | [C41](qa-audit/01-requirements-matrix.md#c41), [O19](qa-audit/01-requirements-matrix.md#o19) |
| 439 | Товары и остатки | HOME-05 | [S07](qa-audit/01-requirements-matrix.md#s07), [S08](qa-audit/01-requirements-matrix.md#s08), [S09](qa-audit/01-requirements-matrix.md#s09), [A08](qa-audit/01-requirements-matrix.md#a08), [A09](qa-audit/01-requirements-matrix.md#a09), [A12](qa-audit/01-requirements-matrix.md#a12) |
| 440 | Товары и остатки | STOCK-01 | [A10](qa-audit/01-requirements-matrix.md#a10), [O20](qa-audit/01-requirements-matrix.md#o20) |
| 441 | Товары и остатки | STOCK-01 | [O20](qa-audit/01-requirements-matrix.md#o20), [O40](qa-audit/01-requirements-matrix.md#o40) |
| 442 | Товары и остатки | STOCK-01, STOCK-02 | [A11](qa-audit/01-requirements-matrix.md#a11), [A26](qa-audit/01-requirements-matrix.md#a26), [O21](qa-audit/01-requirements-matrix.md#o21) |
| 443 | Товары и остатки | STOCK-02, LAUNCH-03 | [C42](qa-audit/01-requirements-matrix.md#c42), [C54](qa-audit/01-requirements-matrix.md#c54) |
| 447 | Контент и языки | HOME-03, HOME-04, CART-02, EDIT-01 | [S10](qa-audit/01-requirements-matrix.md#s10), [A08](qa-audit/01-requirements-matrix.md#a08), [A13](qa-audit/01-requirements-matrix.md#a13), [A14](qa-audit/01-requirements-matrix.md#a14), [A15](qa-audit/01-requirements-matrix.md#a15) |
| 448 | Контент и языки | HOME-03, EDIT-01 | [C42](qa-audit/01-requirements-matrix.md#c42), [A15](qa-audit/01-requirements-matrix.md#a15), [A16](qa-audit/01-requirements-matrix.md#a16), [A17](qa-audit/01-requirements-matrix.md#a17), [A18](qa-audit/01-requirements-matrix.md#a18), [A27](qa-audit/01-requirements-matrix.md#a27) |
| 449 | Контент и языки | HOME-05, HOME-06 | [S07](qa-audit/01-requirements-matrix.md#s07), [S11](qa-audit/01-requirements-matrix.md#s11), [S12](qa-audit/01-requirements-matrix.md#s12), [S28](qa-audit/01-requirements-matrix.md#s28), [A19](qa-audit/01-requirements-matrix.md#a19) |
| 450 | Контент и языки | LANG-01, MAIL-01, EDIT-02, LAUNCH-04 | [S31](qa-audit/01-requirements-matrix.md#s31), [A20](qa-audit/01-requirements-matrix.md#a20), [O01](qa-audit/01-requirements-matrix.md#o01) |
| 451 | Контент и языки | LANG-01, PAY-01 | — |
| 452 | Контент и языки | HOME-03, EDIT-02, LAUNCH-03 | [C48](qa-audit/01-requirements-matrix.md#c48) |
| 456 | Размещение, нагрузка и запуск | LAUNCH-05 | [C43](qa-audit/01-requirements-matrix.md#c43) |
| 457 | Размещение, нагрузка и запуск | LAUNCH-05 | [C44](qa-audit/01-requirements-matrix.md#c44), [C55](qa-audit/01-requirements-matrix.md#c55) |
| 458 | Размещение, нагрузка и запуск | LAUNCH-06 | [C45](qa-audit/01-requirements-matrix.md#c45) |
| 459 | Размещение, нагрузка и запуск | LAUNCH-06 | [C46](qa-audit/01-requirements-matrix.md#c46) |
| 460 | Размещение, нагрузка и запуск | LAUNCH-05 | [C47](qa-audit/01-requirements-matrix.md#c47) |
| 461 | Размещение, нагрузка и запуск | LAUNCH-07 | [C47](qa-audit/01-requirements-matrix.md#c47) |
| 463 | Размещение, нагрузка и запуск | SHIP-03 | — |

## §11 · Оплата через ЮKassa, чеки и возвраты

| Строка | Тема | Пункты редакции или причина исключения | Связанные строки QA |
| --- | --- | --- | --- |
| 469 | Что сообщила бухгалтерия | LAUNCH-01, LAUNCH-02 | — |
| 471 | Что сообщила бухгалтерия | FISC-03 | — |
| 473 | Что сообщила бухгалтерия | LAUNCH-03 | — |
| 477 | Оплата на сайте | PAY-01, PAY-02 | [C49](qa-audit/01-requirements-matrix.md#c49), [O22](qa-audit/01-requirements-matrix.md#o22), [O51](qa-audit/01-requirements-matrix.md#o51) |
| 478 | Оплата на сайте | LAUNCH-01 | [C49](qa-audit/01-requirements-matrix.md#c49), [O45](qa-audit/01-requirements-matrix.md#o45), [O51](qa-audit/01-requirements-matrix.md#o51) |
| 479 | Оплата на сайте | PAY-03, LAUNCH-01 | [C49](qa-audit/01-requirements-matrix.md#c49), [C63](qa-audit/01-requirements-matrix.md#c63), [O45](qa-audit/01-requirements-matrix.md#o45), [O51](qa-audit/01-requirements-matrix.md#o51) |
| 483 | Как выбрать способ фискализации | FISC-01 | [C50](qa-audit/01-requirements-matrix.md#c50) |
| 487 | Чеки от ЮKassa | FISC-03 | [C50](qa-audit/01-requirements-matrix.md#c50) |
| 488 | Облачная ККТ на ИП | FISC-03 | [C50](qa-audit/01-requirements-matrix.md#c50) |
| 490 | Как выбрать способ фискализации | FISC-03, LAUNCH-02 | [C50](qa-audit/01-requirements-matrix.md#c50) |
| 494 | Чеки по событиям заказа | FISC-01, FISC-03 | [C50](qa-audit/01-requirements-matrix.md#c50), [O32](qa-audit/01-requirements-matrix.md#o32) |
| 495 | Чеки по событиям заказа | FISC-01, FISC-02, FISC-03 | [C50](qa-audit/01-requirements-matrix.md#c50) |
| 496 | Чеки по событиям заказа | FISC-01, FISC-03 | [C50](qa-audit/01-requirements-matrix.md#c50), [O32](qa-audit/01-requirements-matrix.md#o32) |
| 497 | Чеки по событиям заказа | FISC-01, FISC-02, FISC-03 | [C50](qa-audit/01-requirements-matrix.md#c50), [C65](qa-audit/01-requirements-matrix.md#c65), [O32](qa-audit/01-requirements-matrix.md#o32), [O33](qa-audit/01-requirements-matrix.md#o33), [O57](qa-audit/01-requirements-matrix.md#o57) |
| 501 | Час на оплату и сверка | PAY-02, LAUNCH-04 | [O23](qa-audit/01-requirements-matrix.md#o23), [O24](qa-audit/01-requirements-matrix.md#o24), [O25](qa-audit/01-requirements-matrix.md#o25) |
| 503 | Час на оплату и сверка | PAY-02 | [O26](qa-audit/01-requirements-matrix.md#o26), [O51](qa-audit/01-requirements-matrix.md#o51) |
| 507 | Платёж не начинался или все попытки окончательно завершились без списания (`canceled`) | PAY-03 | [O23](qa-audit/01-requirements-matrix.md#o23), [O25](qa-audit/01-requirements-matrix.md#o25), [O29](qa-audit/01-requirements-matrix.md#o29), [O31](qa-audit/01-requirements-matrix.md#o31) |
| 508 | Операция ещё выполняется (`pending`), ответ потерян, недоступна ЮKassa либо данные расходятся | PAY-03 | [O27](qa-audit/01-requirements-matrix.md#o27) |
| 509 | Сумма авторизована (`waiting_for_capture`), если согласована двухстадийная схема | PAY-03 | — |
| 510 | Успешный платёж (`succeeded`), совпадают заказ, сумма и валюта | PAY-03 | [O22](qa-audit/01-requirements-matrix.md#o22), [O28](qa-audit/01-requirements-matrix.md#o28), [O30](qa-audit/01-requirements-matrix.md#o30) |
| 512 | Час на оплату и сверка | PAY-04 | [O28](qa-audit/01-requirements-matrix.md#o28), [O29](qa-audit/01-requirements-matrix.md#o29) |
| 514 | Час на оплату и сверка | PAY-04 | [O45](qa-audit/01-requirements-matrix.md#o45) |
| 518 | Заявка покупателя и возврат денег | HOME-01, REF-02 | [O34](qa-audit/01-requirements-matrix.md#o34), [O35](qa-audit/01-requirements-matrix.md#o35) |
| 519 | Заявка покупателя и возврат денег | REF-02 | [O35](qa-audit/01-requirements-matrix.md#o35), [O36](qa-audit/01-requirements-matrix.md#o36), [O52](qa-audit/01-requirements-matrix.md#o52), [O53](qa-audit/01-requirements-matrix.md#o53), [O54](qa-audit/01-requirements-matrix.md#o54) |
| 520 | Заявка покупателя и возврат денег | REF-03 | [O37](qa-audit/01-requirements-matrix.md#o37), [O38](qa-audit/01-requirements-matrix.md#o38), [O56](qa-audit/01-requirements-matrix.md#o56) |
| 521 | Заявка покупателя и возврат денег | REF-03 | [O38](qa-audit/01-requirements-matrix.md#o38), [O56](qa-audit/01-requirements-matrix.md#o56) |
| 522 | Заявка покупателя и возврат денег | REF-03 | [C63](qa-audit/01-requirements-matrix.md#c63), [C64](qa-audit/01-requirements-matrix.md#c64), [O39](qa-audit/01-requirements-matrix.md#o39), [O56](qa-audit/01-requirements-matrix.md#o56) |
| 524 | Заявка покупателя и возврат денег | FISC-01, FISC-02, REF-03, REF-04, REF-05 | [O33](qa-audit/01-requirements-matrix.md#o33), [O39](qa-audit/01-requirements-matrix.md#o39), [O56](qa-audit/01-requirements-matrix.md#o56), [O57](qa-audit/01-requirements-matrix.md#o57) |
| 528 | Отказ до отправки оплаченного заказа | REF-01, REF-05 | [O38](qa-audit/01-requirements-matrix.md#o38) |
| 529 | Оплаченного товара фактически нет | REF-01, REF-05 | [A11](qa-audit/01-requirements-matrix.md#a11), [A26](qa-audit/01-requirements-matrix.md#a26), [O21](qa-audit/01-requirements-matrix.md#o21) |
| 530 | Отказ в пути или недоставка | REF-01, REF-04, REF-05 | [O17](qa-audit/01-requirements-matrix.md#o17), [O18](qa-audit/01-requirements-matrix.md#o18), [O52](qa-audit/01-requirements-matrix.md#o52) |
| 531 | Возврат после получения | REF-01, REF-02, REF-04, REF-05 | [O36](qa-audit/01-requirements-matrix.md#o36), [O40](qa-audit/01-requirements-matrix.md#o40) |
| 533 | Заявка покупателя и возврат денег | REF-05, LAUNCH-04 | — |
| 537 | Проверка сайта при подключении | LAUNCH-02, LAUNCH-03 | — |
| 541 | Сайт открывается под заявленным доменом, разделы заполнены, страницы и ссылки работают | LAUNCH-03 | [C43](qa-audit/01-requirements-matrix.md#c43), [C48](qa-audit/01-requirements-matrix.md#c48) |
| 542 | Покупатель может оформить заказ | LAUNCH-03 | [C48](qa-audit/01-requirements-matrix.md#c48) |
| 543 | Карточки содержат фото, описание и характеристики, ассортимент соответствует заявленному бизнесу | LAUNCH-03 | [C48](qa-audit/01-requirements-matrix.md#c48), [C54](qa-audit/01-requirements-matrix.md#c54) |
| 544 | Указаны реквизиты и способы связи с продавцом | LAUNCH-03 | [C48](qa-audit/01-requirements-matrix.md#c48), [C54](qa-audit/01-requirements-matrix.md#c54) |
| 545 | Опубликованы условия покупки и политика конфиденциальности | REF-05, LAUNCH-04 | [S31](qa-audit/01-requirements-matrix.md#s31), [S40](qa-audit/01-requirements-matrix.md#s40), [C48](qa-audit/01-requirements-matrix.md#c48), [C54](qa-audit/01-requirements-matrix.md#c54) |
| 547 | Проверка сайта при подключении | LAUNCH-04 | [S40](qa-audit/01-requirements-matrix.md#s40), [C48](qa-audit/01-requirements-matrix.md#c48), [C54](qa-audit/01-requirements-matrix.md#c54) |
| 551 | Что подтвердить перед оценкой подключения | LAUNCH-01, LAUNCH-02 | [C52](qa-audit/01-requirements-matrix.md#c52) |
| 552 | Что подтвердить перед оценкой подключения | FISC-03, REF-05, LAUNCH-01, LAUNCH-02, LAUNCH-03 | — |
| 553 | Что подтвердить перед оценкой подключения | Служебные телефоны поставщиков не относятся к требованиям магазина. | — |

## §12 · Приёмка коммерческой версии

| Строка | Тема | Пункты редакции или причина исключения | Связанные строки QA |
| --- | --- | --- | --- |
| 557 | Приёмка коммерческой версии | LAUNCH-01, LAUNCH-07 | [C47](qa-audit/01-requirements-matrix.md#c47), [C49](qa-audit/01-requirements-matrix.md#c49) |
| 563 | Карточка, остатки и Ozon | HOME-05, HOME-06 | [S08](qa-audit/01-requirements-matrix.md#s08), [S09](qa-audit/01-requirements-matrix.md#s09), [S11](qa-audit/01-requirements-matrix.md#s11), [S12](qa-audit/01-requirements-matrix.md#s12), [A08](qa-audit/01-requirements-matrix.md#a08), [A09](qa-audit/01-requirements-matrix.md#a09), [A12](qa-audit/01-requirements-matrix.md#a12), [A19](qa-audit/01-requirements-matrix.md#a19), [S07](qa-audit/01-requirements-matrix.md#s07) |
| 564 | Корзина, язык и второе устройство | LANG-01, CART-01 | [C04](qa-audit/01-requirements-matrix.md#c04), [C03](qa-audit/01-requirements-matrix.md#c03), [C28](qa-audit/01-requirements-matrix.md#c28) |
| 565 | Регистрация и первый заказ без входа | AUTH-01 | [C22](qa-audit/01-requirements-matrix.md#c22), [C23](qa-audit/01-requirements-matrix.md#c23), [C24](qa-audit/01-requirements-matrix.md#c24) |
| 566 | Вход по email | AUTH-02 | [C25](qa-audit/01-requirements-matrix.md#c25), [C26](qa-audit/01-requirements-matrix.md#c26), [C27](qa-audit/01-requirements-matrix.md#c27), [C28](qa-audit/01-requirements-matrix.md#c28), [C51](qa-audit/01-requirements-matrix.md#c51) |
| 567 | Смена email | AUTH-03 | [A04](qa-audit/01-requirements-matrix.md#a04), [A05](qa-audit/01-requirements-matrix.md#a05), [A06](qa-audit/01-requirements-matrix.md#a06) |
| 568 | Скрытие и нехватка | CART-02, BUY-01, EDIT-01 | [S10](qa-audit/01-requirements-matrix.md#s10), [C08](qa-audit/01-requirements-matrix.md#c08), [C10](qa-audit/01-requirements-matrix.md#c10), [A13](qa-audit/01-requirements-matrix.md#a13), [C09](qa-audit/01-requirements-matrix.md#c09), [C39](qa-audit/01-requirements-matrix.md#c39) |
| 569 | Создание заказа и потеря ответа | BUY-01, BUY-02 | [C17](qa-audit/01-requirements-matrix.md#c17), [C16](qa-audit/01-requirements-matrix.md#c16), [C18](qa-audit/01-requirements-matrix.md#c18), [C37](qa-audit/01-requirements-matrix.md#c37) |
| 570 | Два покупателя оформляют последнюю единицу | BUY-02, STOCK-01 | [C15](qa-audit/01-requirements-matrix.md#c15), [C58](qa-audit/01-requirements-matrix.md#c58), [C61](qa-audit/01-requirements-matrix.md#c61), [A10](qa-audit/01-requirements-matrix.md#a10), [O20](qa-audit/01-requirements-matrix.md#o20) |
| 571 | Изменение и повтор заказа | BUY-03, BUY-04 | [O02](qa-audit/01-requirements-matrix.md#o02), [O03](qa-audit/01-requirements-matrix.md#o03), [C31](qa-audit/01-requirements-matrix.md#c31), [C32](qa-audit/01-requirements-matrix.md#c32), [C56](qa-audit/01-requirements-matrix.md#c56) |
| 577 | Платёж отклонён, затем истёк час | PAY-02, PAY-03 | [O23](qa-audit/01-requirements-matrix.md#o23), [O24](qa-audit/01-requirements-matrix.md#o24), [O25](qa-audit/01-requirements-matrix.md#o25) |
| 578 | Изменились цена книги и тариф | BUY-03, PAY-01 | [C13](qa-audit/01-requirements-matrix.md#c13), [C19](qa-audit/01-requirements-matrix.md#c19), [C59](qa-audit/01-requirements-matrix.md#c59), [A21](qa-audit/01-requirements-matrix.md#a21), [C14](qa-audit/01-requirements-matrix.md#c14) |
| 579 | Покупатель закрыл страницу активного платежа | PAY-02 | [O26](qa-audit/01-requirements-matrix.md#o26), [O51](qa-audit/01-requirements-matrix.md#o51) |
| 580 | Покупатель закрыл страницу после начала оплаты на 59-й минуте | PAY-03, PAY-04 | [O27](qa-audit/01-requirements-matrix.md#o27), [O28](qa-audit/01-requirements-matrix.md#o28), [O29](qa-audit/01-requirements-matrix.md#o29), [O30](qa-audit/01-requirements-matrix.md#o30), [O31](qa-audit/01-requirements-matrix.md#o31) |
| 581 | Отмена и отправка происходят одновременно | FLOW-02, REF-01 | [O14](qa-audit/01-requirements-matrix.md#o14), [O15](qa-audit/01-requirements-matrix.md#o15), [O16](qa-audit/01-requirements-matrix.md#o16), [O12](qa-audit/01-requirements-matrix.md#o12), [O17](qa-audit/01-requirements-matrix.md#o17) |
| 582 | Отмена оплаченной доставки | FLOW-02, REF-01, REF-03 | [O15](qa-audit/01-requirements-matrix.md#o15), [O38](qa-audit/01-requirements-matrix.md#o38), [O39](qa-audit/01-requirements-matrix.md#o39) |
| 583 | Возврат одной из двух полученных единиц | STOCK-01, REF-02, REF-03, REF-04 | [O34](qa-audit/01-requirements-matrix.md#o34), [O36](qa-audit/01-requirements-matrix.md#o36), [O40](qa-audit/01-requirements-matrix.md#o40), [O56](qa-audit/01-requirements-matrix.md#o56), [O35](qa-audit/01-requirements-matrix.md#o35), [O53](qa-audit/01-requirements-matrix.md#o53), [O54](qa-audit/01-requirements-matrix.md#o54) |
| 584 | Полный или частичный возврат по решению менеджера | REF-03 | [C63](qa-audit/01-requirements-matrix.md#c63), [C64](qa-audit/01-requirements-matrix.md#c64), [O37](qa-audit/01-requirements-matrix.md#o37), [O39](qa-audit/01-requirements-matrix.md#o39), [O45](qa-audit/01-requirements-matrix.md#o45), [O56](qa-audit/01-requirements-matrix.md#o56), [O38](qa-audit/01-requirements-matrix.md#o38) |
| 585 | ЮKassa повторяет уведомление или ответ ККТ запаздывает | PAY-03, FISC-01, FISC-02, LAUNCH-01, LAUNCH-07 | [C63](qa-audit/01-requirements-matrix.md#c63), [C65](qa-audit/01-requirements-matrix.md#c65), [O32](qa-audit/01-requirements-matrix.md#o32), [O33](qa-audit/01-requirements-matrix.md#o33), [O45](qa-audit/01-requirements-matrix.md#o45), [O57](qa-audit/01-requirements-matrix.md#o57) |
| 591 | Получение и статусы | FLOW-01, FISC-02 | [O06](qa-audit/01-requirements-matrix.md#o06), [O08](qa-audit/01-requirements-matrix.md#o08), [O07](qa-audit/01-requirements-matrix.md#o07), [O09](qa-audit/01-requirements-matrix.md#o09), [O11](qa-audit/01-requirements-matrix.md#o11), [O14](qa-audit/01-requirements-matrix.md#o14) |
| 592 | Почта России и СДЭК | BUY-01, SHIP-01, SHIP-02 | [C20](qa-audit/01-requirements-matrix.md#c20), [O07](qa-audit/01-requirements-matrix.md#o07), [C38](qa-audit/01-requirements-matrix.md#c38), [C62](qa-audit/01-requirements-matrix.md#c62), [O43](qa-audit/01-requirements-matrix.md#o43) |
| 593 | Самовывоз в каждой точке | INFO-01, PICK-01, PICK-02, FLOW-02 | [C21](qa-audit/01-requirements-matrix.md#c21), [O09](qa-audit/01-requirements-matrix.md#o09), [O11](qa-audit/01-requirements-matrix.md#o11), [O12](qa-audit/01-requirements-matrix.md#o12), [O13](qa-audit/01-requirements-matrix.md#o13) |
| 594 | Заказ не забрали за 7 дней | PICK-02 | [O10](qa-audit/01-requirements-matrix.md#o10) |
| 595 | Права и журнал | TEAM-01, TEAM-02, FISC-02, REF-03 | [A01](qa-audit/01-requirements-matrix.md#a01), [A02](qa-audit/01-requirements-matrix.md#a02), [A03](qa-audit/01-requirements-matrix.md#a03), [A06](qa-audit/01-requirements-matrix.md#a06), [A07](qa-audit/01-requirements-matrix.md#a07), [A25](qa-audit/01-requirements-matrix.md#a25), [O19](qa-audit/01-requirements-matrix.md#o19), [O38](qa-audit/01-requirements-matrix.md#o38) |
| 596 | Контент и переводы | LANG-01, EDIT-01, EDIT-02 | [A13](qa-audit/01-requirements-matrix.md#a13), [A14](qa-audit/01-requirements-matrix.md#a14), [A15](qa-audit/01-requirements-matrix.md#a15), [A16](qa-audit/01-requirements-matrix.md#a16), [A17](qa-audit/01-requirements-matrix.md#a17), [A18](qa-audit/01-requirements-matrix.md#a18), [A20](qa-audit/01-requirements-matrix.md#a20), [A08](qa-audit/01-requirements-matrix.md#a08) |
| 597 | Письма и обращения | LANG-01, INFO-03, MAIL-01 | [S25](qa-audit/01-requirements-matrix.md#s25), [A27](qa-audit/01-requirements-matrix.md#a27), [O41](qa-audit/01-requirements-matrix.md#o41), [O42](qa-audit/01-requirements-matrix.md#o42), [O43](qa-audit/01-requirements-matrix.md#o43), [O44](qa-audit/01-requirements-matrix.md#o44) |
| 598 | Мобильная версия | HOME-01, LANG-01, AUTH-04, LAUNCH-07 | [S32](qa-audit/01-requirements-matrix.md#s32), [S34](qa-audit/01-requirements-matrix.md#s34), [C35](qa-audit/01-requirements-matrix.md#c35), [O01](qa-audit/01-requirements-matrix.md#o01), [C36](qa-audit/01-requirements-matrix.md#c36), [S33](qa-audit/01-requirements-matrix.md#s33), [S35](qa-audit/01-requirements-matrix.md#s35), [S36](qa-audit/01-requirements-matrix.md#s36) |
| 599 | Индексация и Google Analytics | LAUNCH-06, LAUNCH-07 | [C45](qa-audit/01-requirements-matrix.md#c45), [C46](qa-audit/01-requirements-matrix.md#c46) |
| 600 | Мониторинг и восстановление | LAUNCH-05, LAUNCH-07 | [C44](qa-audit/01-requirements-matrix.md#c44) |

Сформировано командой `node --import tsx tests/requirements-coverage.ts --write`. Проверка без перезаписи — та же команда без `--write`.
