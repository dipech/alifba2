# 03. Контроль исправлений

**Закрыты 25 дефектов.** Прежние 3 P1, 19 P2 и 3 P3 прошли повторную проверку. Дополнительно обработаны вопрос A-05 и ограничение C-02. В таблице приведены исходные количества. Открытых подтверждённых дефектов в этом объёме нет.

[Исходный реестр с условиями, шагами, последствиями и снимками](before/03-defects.md) · [Новые результаты](02-test-cases.md) · [Регрессионные тесты до исправления P1](evidence/p1-before.log)

| Категория | P0 | P1 | P2 | P3 | Всего |
| --- | --- | --- | --- | --- | --- |
| BUG | 0 | 0 | 4 | 1 | 5 |
| MISSING | 0 | 0 | 3 | 0 | 3 |
| PARTIAL | 0 | 0 | 5 | 0 | 5 |
| LOGIC | 0 | 3 | 1 | 0 | 4 |
| UX | 0 | 0 | 3 | 2 | 5 |
| UI | 0 | 0 | 3 | 0 | 3 |
| SPEC | 0 | 0 | 1 | 0 | 1 |
| PROTOTYPE | 0 | 0 | 1 | 0 | 1 |
| IMPROVEMENT | 0 | 0 | 0 | 0 | 0 |
| Дефекты | 0 | 3 | 19 | 3 | 25 |
| Все записи | 0 | 3 | 21 | 3 | 27 |

| ID | Приоритет | Тип | Первоначальное наблюдение | Повторная проверка |
| --- | --- | --- | --- | --- |
| [A-04](03-defects.md#a-04) | P1 | LOGIC | Отсутствующий товар объявляется готовым к выдаче | [C-T66](02-test-cases.md#c-t66), [A-T32](02-test-cases.md#a-t32), [A-T39](02-test-cases.md#a-t39), [A-T40](02-test-cases.md#a-t40), [A-T41](02-test-cases.md#a-t41), [A-T43](02-test-cases.md#a-t43) |
| [C-05](03-defects.md#c-05) | P1 | LOGIC | Оформляется доставка за пределы России | [C-T38](02-test-cases.md#c-t38), [C-T66](02-test-cases.md#c-t66) |
| [O-04](03-defects.md#o-04) | P1 | LOGIC | Оплата из устаревшей вкладки автоматически создаёт другую попытку после отмены | [C-T66](02-test-cases.md#c-t66), [O-T51](02-test-cases.md#o-t51) |
| [A-02](03-defects.md#a-02) | P2 | BUG | Админка сохраняет адрес, который нельзя ввести при входе | [A-T30](02-test-cases.md#a-t30), [A-T31](02-test-cases.md#a-t31), [A-T42](02-test-cases.md#a-t42) |
| [A-03](03-defects.md#a-03) | P2 | PARTIAL | Журнал решения по возврату не сохраняет ряд изменённых значений | [A-T36](02-test-cases.md#a-t36) |
| [C-01](03-defects.md#c-01) | P2 | MISSING | В корзине отсутствует тариф доставки | [C-T62](02-test-cases.md#c-t62) |
| [C-04](03-defects.md#c-04) | P2 | PARTIAL | Проигравшему гонку предлагают сверить сумму пустой корзины | [C-T15](02-test-cases.md#c-t15) |
| [C-06](03-defects.md#c-06) | P2 | UX | При смене языка пропадают контакты и сбрасывается получение | [C-T57](02-test-cases.md#c-t57) |
| [C-07](03-defects.md#c-07) | P2 | MISSING | Нет сверки возврата при пропущенном уведомлении | [C-T64](02-test-cases.md#c-t64) |
| [C-08](03-defects.md#c-08) | P2 | MISSING | Нет восстановления чека при пропущенном ответе | [C-T65](02-test-cases.md#c-t65) |
| [O-01](03-defects.md#o-01) | P2 | BUG | В кабинете пропадает решение менеджера при недоставке | [O-T52](02-test-cases.md#o-t52) |
| [O-02](03-defects.md#o-02) | P2 | BUG | Ночная заявка получает вчерашнюю дату требования | [O-T53](02-test-cases.md#o-t53) |
| [O-03](03-defects.md#o-03) | P2 | PARTIAL | В карточке нет отдельных дат обратной отправки и получения товара | [O-T35](02-test-cases.md#o-t35) |
| [O-05](03-defects.md#o-05) | P2 | UX | Исправление контактов позволяет сохранить заведомо непригодные значения | [O-T55](02-test-cases.md#o-t55) |
| [O-06](03-defects.md#o-06) | P2 | LOGIC | Кассиру уходит поручение по требованию из будущего | [O-T54](02-test-cases.md#o-t54) |
| [O-07](03-defects.md#o-07) | P2 | BUG | Системные части писем об EN-заказе остаются на русском | [O-T42](02-test-cases.md#o-t42), [O-T43](02-test-cases.md#o-t43), [O-T44](02-test-cases.md#o-t44) |
| [O-08](03-defects.md#o-08) | P2 | PARTIAL | Эмулятор не воспроизводит спорное или лишнее списание | [O-T45](02-test-cases.md#o-t45), [O-T59](02-test-cases.md#o-t59) |
| [S-01](03-defects.md#s-01) | P2 | UI | Длинный запрос расширяет страницу на 750 пикселей | [S-T41](02-test-cases.md#s-t41) |
| [S-03](03-defects.md#s-03) | P2 | PARTIAL | Скрытая исходная книга остаётся в заголовке вкладки и видна при загрузке главной | [S-T10](02-test-cases.md#s-t10), [S-T42](02-test-cases.md#s-t42) |
| [S-04](03-defects.md#s-04) | P2 | UI | Цена обрезана в поиске и перекрывает «+» в корзине | [S-T36](02-test-cases.md#s-t36), [A-T34](02-test-cases.md#a-t34) |
| [S-05](03-defects.md#s-05) | P2 | UI | Ошибка ссылки Ozon закрывает панель сохранения и собственный крестик | [S-T43](02-test-cases.md#s-t43) |
| [S-06](03-defects.md#s-06) | P2 | UX | После Escape теряется позиция клавиатуры в списке товаров | [S-T37](02-test-cases.md#s-t37) |
| [A-01](03-defects.md#a-01) | P3 | UX | После успешной записи остаётся прежняя ошибка | [A-T35](02-test-cases.md#a-t35) |
| [C-03](03-defects.md#c-03) | P3 | UX | При отказе оформления предлагается уменьшить изображения | [C-T60](02-test-cases.md#c-t60) |
| [S-02](03-defects.md#s-02) | P3 | BUG | Переключение языка теряет якорь при навигации внутри маршрута | [S-T21](02-test-cases.md#s-t21) |
| [A-05](03-defects.md#a-05) | P2 | SPEC | Изменение контакта одновременно перенаправляет обращения | [A-T33](02-test-cases.md#a-t33) |
| [C-02](03-defects.md#c-02) | P2 | PROTOTYPE | При запрете хранилища карточка не открывается | [C-T33](02-test-cases.md#c-t33) |

<a id="a-04"></a>

### A-04 · P1 · LOGIC · Отсутствующий товар объявляется готовым к выдаче

**PASS** · менеджер + покупатель · `/admin/#products, /admin/#orders/1027, /account/?order=1027` · [A26](01-requirements-matrix.md#a26) · [До исправления](before/03-defects.md#a-04)

Готовность, расчёт и выдача проверяют физический остаток против всех резервов. Уже состоявшийся расчёт можно сверить по документу и отменить с возвратом.

- [C-T66](02-test-cases.md#c-t66) — Исходные поля всех 24 заказов совпали. Защитные проверки прошли, ID №1018 сохранён. [legacy.log](evidence/legacy.log)
- [A-T32](02-test-cases.md#a-t32) — №1027 остался без оплаты, срока и писем о готовности или расчёте. Видно предупреждение о расхождении.
- [A-T39](02-test-cases.md#a-t39) — При нулевом запасе подтверждение не изменило статус «В сборке». Срока и письма о готовности нет.
- [A-T40](02-test-cases.md#a-t40) — После попытки по открытой форме заказ остаётся готовым и неоплаченным, новая дата готовности не записана, писем не добавилось.
- [A-T41](02-test-cases.md#a-t41) — После восстановления выдан 1 товар. При факте 9 и резерве 1 доступны 8. У покупателя «Выполнен», уведомления не дублированы.
- [A-T43](02-test-cases.md#a-t43) — Пробелы отклонены. После сверки в журнале один QA-CHECK-1011, выдать заказ нельзя. После отмены единственное поручение на весь платёж, факт 0.

[A-04-buyer.png](screenshots/A-04-buyer.png) · [A-04-no-stock.png](screenshots/A-04-no-stock.png) · [A-04-reconcile.png](screenshots/A-04-reconcile.png) · [A-04-recovered.png](screenshots/A-04-recovered.png) · [A-04-stale-39.png](screenshots/A-04-stale-39.png) · [A-04-stale-40.png](screenshots/A-04-stale-40.png)

<a id="c-05"></a>

### C-05 · P1 · LOGIC · Оформляется доставка за пределы России

**PASS** · гость · `/checkout/` · [C38](01-requirements-matrix.md#c38) · [До исправления](before/03-defects.md#c-05)

Для обоих перевозчиков и правки менеджером добавлена проверка адреса. Старую доставку с явно иностранным адресом нельзя оплатить или отгрузить без исправления. Адресного справочника нет.

- [C-T38](02-test-cases.md#c-t38) — Оба перевозчика отклонили Алматы. Заказы, корзина, задачи, письма и аккаунты не изменились. После исправления на Казань оформлена доставка за 300 ₽. form
- [C-T66](02-test-cases.md#c-t66) — Исходные поля всех 24 заказов совпали. Защитные проверки прошли, ID №1018 сохранён. [legacy.log](evidence/legacy.log)

[C-05-address.png](screenshots/C-05-address.png)

<a id="o-04"></a>

### O-04 · P1 · LOGIC · Оплата из устаревшей вкладки автоматически создаёт другую попытку после отмены

**PASS** · покупатель · `/payment/?order=1001` · [O51](01-requirements-matrix.md#o51) · [До исправления](before/03-defects.md#o-04)

Подтверждение и отмена проверяют ID активной попытки. Создать другую можно только явным действием до срока.

- [C-T66](02-test-cases.md#c-t66) — Исходные поля всех 24 заказов совпали. Защитные проверки прошли, ID №1018 сохранён. [legacy.log](evidence/legacy.log)
- [O-T51](02-test-cases.md#o-t51) — collision. При отмене исходный ID сохранился и подтверждений не было. При победе оплаты одно подтверждение под тем же ID. Только явный повтор после отмены сменил ID, срок остался прежним

[O-04-failed.png](screenshots/O-04-failed.png) · [O-04-paid.png](screenshots/O-04-paid.png)

<a id="a-02"></a>

### A-02 · P2 · BUG · Админка сохраняет адрес, который нельзя ввести при входе

**PASS** · администратор + менеджер + покупатель · `/admin/#staff, /admin/#customers, /login/` · [A01](01-requirements-matrix.md#a01), [A04](01-requirements-matrix.md#a04), [A05](01-requirements-matrix.md#a05) · [До исправления](before/03-defects.md#a-02)

Лимит адреса при входе и оформлении увеличен до тех же 254 символов, что и у сотрудников. Проверен доступ к прежней истории.

- [A-T30](02-test-cases.md#a-t30) — Адрес принят целиком (160 знаков), открыта админка этого менеджера с шестью разделами.
- [A-T31](02-test-cases.md#a-t31) — У покупателя с новым адресом после кода те же 11 ссылок. Сотрудник видит подтверждение почты.
- [A-T42](02-test-cases.md#a-t42) — У нового менеджера после входа в панели виден полный адрес из 254 символов.

[A-02-long-history.png](screenshots/A-02-long-history.png) · [A-02-long-login.png](screenshots/A-02-long-login.png) · [A-02-long-staff.png](screenshots/A-02-long-staff.png)

<a id="a-03"></a>

### A-03 · P2 · PARTIAL · Журнал решения по возврату не сохраняет ряд изменённых значений

**PASS** · администратор + менеджер · `/admin/#orders/1022, /admin/#journal` · [A25](01-requirements-matrix.md#a25) · [До исправления](before/03-defects.md#a-03)

Для решения фиксируются ID заявки, даты, SKU, количество, сумма и текст. В журнале сохраняются старые и новые значения.

- [A-T36](02-test-cases.md#a-t36) — У №1022 видны ID заявки, дата требования, артикул 7911, количество 1, сумма 354 ₽, решение и автор.

[A-03-refund-form.png](screenshots/A-03-refund-form.png) · [A-03-refund-log.png](screenshots/A-03-refund-log.png)

<a id="c-01"></a>

### C-01 · P2 · MISSING · В корзине отсутствует тариф доставки

**PASS** · покупатель · `/cart/, /en/cart/` · [C62](01-requirements-matrix.md#c62) · [До исправления](before/03-defects.md#c-01)

В сводке корзины отдельно видны стоимость товаров, бесплатный самовывоз и актуальный тариф. Исправлена обратная проверка в tests/browser.mjs.

- [C-T62](02-test-cases.md#c-t62) — При 842 ₽ видны бесплатный самовывоз и 300 ₽ доставки. После правки менеджера в RU и EN отображается 437 ₽. cart

[C-01-cart.png](screenshots/C-01-cart.png)

<a id="c-04"></a>

### C-04 · P2 · PARTIAL · Проигравшему гонку предлагают сверить сумму пустой корзины

**PASS** · два покупателя · `/checkout/` · [C15](01-requirements-matrix.md#c15) · [До исправления](before/03-defects.md#c-04)

Состав сравнивается с последним подтверждённым. При утрате последней единицы покупатель видит причину и сообщение, что заказ не создан.

- [C-T15](02-test-cases.md#c-t15) — Три гонки гостей и одна двух клиентов. Один №1025, второй видит, что заказ не создан из-за нехватки. Ещё четыре пары в [C-race.log](evidence/C-race.log). race1–3, clients

[C-04-race.png](screenshots/C-04-race.png)

<a id="c-06"></a>

### C-06 · P2 · UX · При смене языка пропадают контакты и сбрасывается получение

**PASS** · гость · `/checkout/ → /en/checkout/` · [C57](01-requirements-matrix.md#c57) · [До исправления](before/03-defects.md#c-06)

При смене языка вкладка однократно переносит черновик того же пользователя. Срок передачи ограничен минутой, после чтения запись удаляется.

- [C-T57](02-test-cases.md#c-t57) — После RU → EN остались ФИО, телефон, почта, адрес, доставка СДЭК и итог. Черновик удалён, следующий клиент его не получил. language

[C-06-en.png](screenshots/C-06-en.png) · [C-06-ru.png](screenshots/C-06-ru.png)

<a id="c-07"></a>

### C-07 · P2 · MISSING · Нет сверки возврата при пропущенном уведомлении

**PASS** · менеджер · `/admin/#orders/1020` · [C64](01-requirements-matrix.md#c64) · [До исправления](before/03-defects.md#c-07)

Для задержанного возврата доступны очередь сверки и проверка исходного поручения без повторной выплаты.

- [C-T64](02-test-cases.md#c-t64) — №1020 попал в очередь сверки. Проверка подтвердила возврат и чек по первоначальному ID без второго поручения. [events.log](evidence/events.log), loss × 2

[C-07-1020.png](screenshots/C-07-1020.png)

<a id="c-08"></a>

### C-08 · P2 · MISSING · Нет восстановления чека при пропущенном ответе

**PASS** · менеджер · `/admin/#orders/1018` · [C65](01-requirements-matrix.md#c65) · [До исправления](before/03-defects.md#c-08)

Чек продажи и чек возврата можно проверить по исходной операции. Ошибка и отсутствие ответа обрабатываются раздельно.

- [C-T65](02-test-cases.md#c-t65) — №1018 в очереди. Проверка восстановила чек при прежнем ID платежа, по одному письму на событие. [events.log](evidence/events.log), loss × 2

[C-08-1018.png](screenshots/C-08-1018.png)

<a id="o-01"></a>

### O-01 · P2 · BUG · В кабинете пропадает решение менеджера при недоставке

**PASS** · менеджер и покупатель · `/en/account/?order=1025` · [O52](01-requirements-matrix.md#o52) · [До исправления](before/03-defects.md#o-01)

В кабинете видно решение по недоставке, включая отменённый заказ после отправления.

- [O-T52](02-test-cases.md#o-t52) — refusal и english. После недоставки в кабинете видны ответ «Нужны документы», пояснение Please send details в отдельном заказе и решение об одобрении повторного обращения

[O-01-buyer.png](screenshots/O-01-buyer.png) · [O-01-manager.png](screenshots/O-01-manager.png)

<a id="o-02"></a>

### O-02 · P2 · BUG · Ночная заявка получает вчерашнюю дату требования

**PASS** · менеджер · `/admin/#orders/1007` · [O53](01-requirements-matrix.md#o53) · [До исправления](before/03-defects.md#o-02)

Подстановка даты требования использует календарь Москвы, включая интервал сразу после полуночи.

- [O-T53](02-test-cases.md#o-t53) — date. 22 декабря 00:15 МСК, в форме и ограничении сверху 22 декабря

[O-02-date.png](screenshots/O-02-date.png)

<a id="o-03"></a>

### O-03 · P2 · PARTIAL · В карточке нет отдельных дат обратной отправки и получения товара

**PASS** · менеджер · `/admin/#orders/1007` · [O35](01-requirements-matrix.md#o35) · [До исправления](before/03-defects.md#o-03)

У возврата раздельные даты требования, отправки и получения. Движение можно уточнить после решения. Получение не предшествует отправке.

- [O-T35](02-test-cases.md#o-t35) — delivery, date, refusal. Обращение по звонку регистрируется. После обновления карточки видны три раздельные даты — 20, 21 и 22 декабря. Дополнительные даты можно оставить пустыми

[O-03-dates.png](screenshots/O-03-dates.png)

<a id="o-05"></a>

### O-05 · P2 · UX · Исправление контактов позволяет сохранить заведомо непригодные значения

**PASS** · менеджер · `/admin/#orders/1001` · [O55](01-requirements-matrix.md#o55) · [До исправления](before/03-defects.md#o-05)

При правке данных менеджером действуют общие проверки ФИО, телефона и адреса. Неверные данные не записываются.

- [O-T55](02-test-cases.md#o-t55) — validate. Все три поля отклонены по отдельности. Одна корректная правка принята с одним уведомлением

[O-05-invalid.png](screenshots/O-05-invalid.png)

<a id="o-06"></a>

### O-06 · P2 · LOGIC · Кассиру уходит поручение по требованию из будущего

**PASS** · менеджер · `/admin/#orders/1023` · [O54](01-requirements-matrix.md#o54) · [До исправления](before/03-defects.md#o-06)

Форма и операция сохранения запрещают некорректную и будущую дату.

- [O-T54](02-test-cases.md#o-t54) — validate. Завтрашняя дата и 31.12.2099 не прошли проверку. Состояние requested, сегодня принято в обработку

[O-06-future.png](screenshots/O-06-future.png)

<a id="o-07"></a>

### O-07 · P2 · BUG · Системные части писем об EN-заказе остаются на русском

**PASS** · менеджер и покупатель · `/en/checkout/ → /account/` · [O42](01-requirements-matrix.md#o42), [O43](01-requirements-matrix.md#o43), [O44](01-requirements-matrix.md#o44) · [До исправления](before/03-defects.md#o-07)

Шаблоны писем, перевозчик и стандартная причина отказа зависят от языка заказа. Введённый человеком текст сохраняется.

- [O-T42](02-test-cases.md#o-t42) — delivery и english. Номер, сумма, срок, состав есть. Исправления не включают комментарий. В Order placed указаны Russian Post и CDEK
- [O-T43](02-test-cases.md#o-t43) — pickup, refusal и english. Точки, срок и трек пришли однократно, в Order shipped указаны Russian Post и CDEK
- [O-T44](02-test-cases.md#o-t44) — cancel, pickup. В RU последовательность корректна. В письме Order cancelled для EN после отмены из RU стандартная причина на английском

<a id="o-08"></a>

### O-08 · P2 · PARTIAL · Эмулятор не воспроизводит спорное или лишнее списание

**PASS** · менеджер · `/admin/#orders/1018` · [O45](01-requirements-matrix.md#o45), [O23](01-requirements-matrix.md#o23) · [До исправления](before/03-defects.md#o-08)

Эмулятор различает отклонение, неизвестный результат, ошибочную сумму, валюту и посторонний ID. В карточке виден спор. При отсутствии подтверждения статус оплаты не повышается.

- [O-T45](02-test-cases.md#o-t45) — №1018 спор выделен до сверки по прежнему ID. При неизвестном ответе оплата остаётся на проверке. №1017 остался отменённым, повтор не создал второе предупреждение. [events.log](evidence/events.log)
- [O-T59](02-test-cases.md#o-t59) — Появилось failed без чека. Только после нажатия «Повторить попытку» новый ID, время заказа прежнее. [events.log](evidence/events.log)

[O-08-amount.png](screenshots/O-08-amount.png) · [O-08-currency.png](screenshots/O-08-currency.png) · [O-08-extra.png](screenshots/O-08-extra.png)

<a id="s-01"></a>

### S-01 · P2 · UI · Длинный запрос расширяет страницу на 750 пикселей

**PASS** · покупатель · `/search/ и /en/search/` · [S33](01-requirements-matrix.md#s33) · [До исправления](before/03-defects.md#s-01)

Длинная непрерывная строка запроса переносится в границах экрана.

- [S-T41](02-test-cases.md#s-t41) — В обеих версиях на всех семи ширинах 120 непрерывных символов показаны целиком. Превышение ширины документа и блока — 0 px.

[S-01-search-320.png](screenshots/S-01-search-320.png) · [S-01-search-en-320.png](screenshots/S-01-search-en-320.png)

<a id="s-03"></a>

### S-03 · P2 · PARTIAL · Скрытая исходная книга остаётся в заголовке вкладки и видна при загрузке главной

**PASS** · покупатель · `/ · /product/six-of-crows/ и EN` · [S10](01-requirements-matrix.md#s10) · [До исправления](before/03-defects.md#s-03)

До чтения базы витрина показывает загрузку. Статический заголовок нейтрален, имя берётся из видимой записи.

- [S-T10](02-test-cases.md#s-t10) — Скрытая книга отсутствует в ленте из 27 позиций, выдаче Six и заголовке вкладки. Оба старых URL показывают недоступность записи.
- [S-T42](02-test-cases.md#s-t42) — При задержке JS скрытая книга и новость отсутствуют в контенте и заголовках обеих локалей. После загрузки в ленте 27 товаров, 3 события, малый баннер снят.

[S-03-hidden-en.png](screenshots/S-03-hidden-en.png) · [S-03-hidden-news-en.png](screenshots/S-03-hidden-news-en.png) · [S-03-hidden-news-ru.png](screenshots/S-03-hidden-news-ru.png) · [S-03-hidden-ru.png](screenshots/S-03-hidden-ru.png) · [S-03-loaded-en.png](screenshots/S-03-loaded-en.png) · [S-03-loaded-ru.png](screenshots/S-03-loaded-ru.png) · [S-03-loading-en.png](screenshots/S-03-loading-en.png) · [S-03-loading-ru.png](screenshots/S-03-loading-ru.png)

<a id="s-04"></a>

### S-04 · P2 · UI · Цена обрезана в поиске и перекрывает «+» в корзине

**PASS** · покупатель · `/en/search/ · /en/cart/` · [S36](01-requirements-matrix.md#s36) · [До исправления](before/03-defects.md#s-04)

Длинная цена переносится в границах блока, на узком экране итог строки расположен ниже количества. Плюс доступен.

- [S-T36](02-test-cases.md#s-t36) — Заголовок 180, адрес 350 и почта 134 видны менеджеру. Цена с валютой помещается в плитке. Все 14 кликов по плюсу изменили количество на единицу, суммы пересчитаны. Оба нажатия Enter обработаны.
- [A-T34](02-test-cases.md#a-t34) — В 21 измерении нет прокрутки страницы. На всех 7 ширинах сумма и кнопка «+» не пересекаются. См. [A-T34-cart.png](screenshots/A-T34-cart.png).

[S-04-admin.png](screenshots/S-04-admin.png) · [S-04-cart-en.png](screenshots/S-04-cart-en.png) · [S-04-cart-ru.png](screenshots/S-04-cart-ru.png) · [S-04-checkout.png](screenshots/S-04-checkout.png) · [S-04-order.png](screenshots/S-04-order.png) · [S-04-price-en.png](screenshots/S-04-price-en.png) · [S-04-price-ru.png](screenshots/S-04-price-ru.png)

<a id="s-05"></a>

### S-05 · P2 · UI · Ошибка ссылки Ozon закрывает панель сохранения и собственный крестик

**PASS** · менеджер · `/admin/#products` · [S35](01-requirements-matrix.md#s35) · [До исправления](before/03-defects.md#s-05)

У формы одно локальное предупреждение. Длинный текст переносится, кнопки остаются доступны.

- [S-T43](02-test-cases.md#s-t43) — По одному предупреждению в форме, без перекрывающего уведомления. Центр кнопки доступен. Исправление и повторное сохранение успешны на трёх ширинах.

[S-05-alert-1366-firefox.png](screenshots/S-05-alert-1366-firefox.png) · [S-05-alert-1366-webkit.png](screenshots/S-05-alert-1366-webkit.png) · [S-05-alert-1366.png](screenshots/S-05-alert-1366.png) · [S-05-alert-320-firefox.png](screenshots/S-05-alert-320-firefox.png) · [S-05-alert-320-webkit.png](screenshots/S-05-alert-320-webkit.png) · [S-05-alert-320.png](screenshots/S-05-alert-320.png) · [S-05-alert-375-firefox.png](screenshots/S-05-alert-375-firefox.png) · [S-05-alert-375-webkit.png](screenshots/S-05-alert-375-webkit.png) · [S-05-alert-375.png](screenshots/S-05-alert-375.png)

<a id="s-06"></a>

### S-06 · P2 · UX · После Escape теряется позиция клавиатуры в списке товаров

**PASS** · менеджер · `/admin/#products` · [S37](01-requirements-matrix.md#s37) · [До исправления](before/03-defects.md#s-06)

При закрытии модального окна фокус возвращается на элемент, открывший его.

- [S-T37](02-test-cases.md#s-t37) — Главная и меню доступны с клавиатуры. После Escape активна исходная кнопка «Скрыть» на 320, 375 и 1366 px, поведение следующего Tab совпало с контрольным обходом без диалога в каждом движке.

[S-06-escape-1366-firefox.png](screenshots/S-06-escape-1366-firefox.png) · [S-06-escape-1366-webkit.png](screenshots/S-06-escape-1366-webkit.png) · [S-06-escape-1366.png](screenshots/S-06-escape-1366.png) · [S-06-escape-320-firefox.png](screenshots/S-06-escape-320-firefox.png) · [S-06-escape-320-webkit.png](screenshots/S-06-escape-320-webkit.png) · [S-06-escape-320.png](screenshots/S-06-escape-320.png) · [S-06-escape-375-firefox.png](screenshots/S-06-escape-375-firefox.png) · [S-06-escape-375-webkit.png](screenshots/S-06-escape-375-webkit.png) · [S-06-escape-375.png](screenshots/S-06-escape-375.png)

<a id="a-01"></a>

### A-01 · P3 · UX · После успешной записи остаётся прежняя ошибка

**PASS** · администратор · `/admin/#staff` · [A01](01-requirements-matrix.md#a01) · [До исправления](before/03-defects.md#a-01)

Ошибки диалога локальны. При изменении полей предупреждение сбрасывается, после сохранения оно не дублируется.

- [A-T35](02-test-cases.md#a-t35) — staff@example.org активен. После успешного создания предупреждений нет.

[A-01-staff-added.png](screenshots/A-01-staff-added.png)

<a id="c-03"></a>

### C-03 · P3 · UX · При отказе оформления предлагается уменьшить изображения

**PASS** · покупатель · `/checkout/` · [C60](01-requirements-matrix.md#c60) · [До исправления](before/03-defects.md#c-03)

При нехватке места покупателю сообщается, что заказ не создан. Совет об уменьшении фото относится к редактору.

- [C-T60](02-test-cases.md#c-t60) — Показаны причина, отсутствие заказа и варианты действий без советов о фото. После освобождения места повтор успешен. quota

[C-03-quota.png](screenshots/C-03-quota.png)

<a id="s-02"></a>

### S-02 · P3 · BUG · Переключение языка теряет якорь при навигации внутри маршрута

**PASS** · покупатель · `/delivery/ · /search/?q=e` · [S21](01-requirements-matrix.md#s21) · [До исправления](before/03-defects.md#s-02)

При выборе языка учитываются текущие якорь и параметры выдачи, включая переходы без события hashchange.

- [S-T21](02-test-cases.md#s-t21) — Сохранились путь товара, #products, #returns и ?q=e&page=2#search-results. Оба направления переключения, раздел возврата в видимой области.

[S-02-returns-en-firefox.png](screenshots/S-02-returns-en-firefox.png) · [S-02-returns-en-webkit.png](screenshots/S-02-returns-en-webkit.png) · [S-02-returns-en.png](screenshots/S-02-returns-en.png) · [S-02-returns-ru-firefox.png](screenshots/S-02-returns-ru-firefox.png) · [S-02-returns-ru-webkit.png](screenshots/S-02-returns-ru-webkit.png) · [S-02-returns-ru.png](screenshots/S-02-returns-ru.png)

<a id="a-05"></a>

### A-05 · P2 · SPEC · Изменение контакта одновременно перенаправляет обращения

**PASS** · менеджер · `/admin/#settings/contact, /contacts/` · [A27](01-requirements-matrix.md#a27) · [До исправления](before/03-defects.md#a-05)

По §10 стр. 423 получателем обращений остаётся info@alifba.me независимо от публичной почты. Это принятое для прототипа толкование.

- [A-T33](02-test-cases.md#a-t33) — При видимом qa@example.org все три обращения направлены на info@alifba.me.

<a id="c-02"></a>

### C-02 · P2 · PROTOTYPE · При запрете хранилища карточка не открывается

**PASS** · покупатель · `/product/1984/` · [C33](01-requirements-matrix.md#c33) · [До исправления](before/03-defects.md#c-02)

При недоступном хранилище показаны причина и действие повторного чтения. Для продолжения по-прежнему требуется браузерное хранилище.

- [C-T33](02-test-cases.md#c-t33) — Вместо загрузки показана причина. После возврата доступа и нажатия «Повторить» доступна покупка. denied

[C-02-storage.png](screenshots/C-02-storage.png)
