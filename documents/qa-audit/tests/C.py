from pathlib import Path
import json
root=Path(__file__).resolve().parents[1]/'evidence'
facts="""Node 24.21.0, Next 16.4.6. Обе сборки завершены, 108/108 страниц, прямые пути открыты. server.log, static.log, routes.log
tsc без ошибок, 19/19, браузерный сценарий до конца, 6/6 раундов гонки. types.log, unit.log, browser.log, tabs.log
28/24, после покупки в другом контексте здесь корзина пуста. cart, штатный test:browser
2 × 421 ₽ сохранились в EN, после reload и входа RU, минус и удаление отражены в EN. cart
Счётчик 2, 842 → 421 ₽, ссылка и удаление работают. cart
Оба адреса показывают пустую корзину, ссылка ведёт к #products. cart
При факте 120 на 99 шт. плюс выключен, в карточке вместо покупки ссылка, 19 404 ₽. limit
Скрытие удалило 18708 из общей корзины, счётчик обнулился. mixed
В корзине 1984 и 2 недоступных 18708. В заказе только 1984 за 219 ₽, 18708 остался. mixed
Переход закрыт при 3 из 2, ручное уменьшение разблокировало заказ. mixed
Три пустых поля отклонены, адрес без доменной зоны, пробел в имени, 9 и 16 цифр, пустой и трёхзначный адрес не прошли. form
Доставка 700 + 300, час и ЮKassa. Самовывоз 196 + 0, на кассе, 7 дней. quote, guest
Кнопка создания заменена на подтверждение после 700 → 800 ₽. Итог 1 100 ₽. quote
После 300 → 400 ₽ итог 1 200 ₽, повторное согласие обязательно. quote
Три гонки гостей и одна двух клиентов. Один №1025, второй видит, что заказ не создан из-за нехватки. Ещё четыре пары в C-race.log. race1–3, clients
После отказа 24 заказа, 5 аккаунтов, корзина 18708 × 1 цела. После освобождения места 25 заказов. quota
Двойной клик дал только №1025 и одну строку × 1, одно подтверждение адреса и одно письмо о заказе. guest
До оплаты пусто, после остановки попытки пусто. Оба самовывоза тоже очистили корзину. guest, stock
№1025 оплачен за 1 000 ₽ с прежним названием, новый №1026 за 1 200 ₽. Проверены поля заказа и старые строки. quote, stock
Два заказа по 496 ₽ с адресом в Казани, по 300 ₽ за получение. guest
№1027 в Махачкале и №1028 в Каспийске по 196 ₽. Нет онлайн-оплаты. guest
До ввода создан неподтверждённый пользователь, код входа подтверждает почту. Пустая история после входа. access
Один новый неподтверждённый пользователь, запрос подтверждения, оплата до входа, №1025 доступен после кода. guest
CLIENT1 принят без дубликата, /account/ требует вход, чужой №1001 на /payment/ закрыт. guest
Нет кода для no-at, 123455 не даёт сессию, правильный код открывает кабинет. access
Выход обнулил сеансы, Назад не дал доступа, новый вход создал второе письмо. Числа совпадают по условию эмуляции. access
Вкладка активна на 29-й день, после перехода к 31-му осталась форма входа. Закрытие вкладки см. C28. days
Корзина 18708 × 1 восстановилась, «Мои заказы» сменились на «Вход». restart
Гостю предложен вход, клиенту отказ в админке. Кабинет и платёж другого клиента закрыты. Менеджер и владелец видят заказы. access, clients, browser.log
Амина Алиева → Тестовый покупатель с новым телефоном, гость и владелец изолированы. browser.log
Одна книга стала тремя, повторно три, четыре остались четырьмя. 253709 сохранён. repeat
Из трёх доступны две по 870 ₽, скрытая 1984 отмечена отдельно, заказов по-прежнему 25. repeat
Вместо загрузки показана причина. После возврата доступа и нажатия «Повторить» доступна покупка. denied
105 HTML-маршрутов, 229 уникальных локальных целей, нет ошибок JS, HTTP и найденных битых якорей. Назад и вперёд сохранили количество. routes.log, cart
Поиск 1984, оплата 519 ₽, кабинет и запрос отмены №1025 при ширине 390. chromium, firefox, webkit
Chrome 159, Firefox 157, WebKit 27.2 прошли одну и ту же мобильную цепочку. chromium, firefox, webkit
Перезагрузка при событии записи в наблюдающей вкладке вернула экран оплаты №1025, 25 заказов. lost
Оба перевозчика отклонили Алматы. Заказы, корзина, задачи, письма и аккаунты не изменились. После исправления на Казань оформлена доставка за 300 ₽. form
После скрытия книги осталась 1984 за 219 ₽ и новый итог 619 ₽ с требованием согласия. quote""".splitlines()
extra="""После изменения имени менеджером владелец получил предупреждение. Устаревший телефон не записан. stale
После RU → EN остались ФИО, телефон, почта, адрес, доставка СДЭК и итог. Черновик удалён, следующий клиент его не получил. language
После резерва факт/доступно 10/7, после отмены 10/10, после второй отгрузки 7/7. stock
Отменённый №1026 остался 1 000 ₽. Повтор дал 800 + 400 ₽. stock
Показаны причина, отсутствие заказа и варианты действий без советов о фото. После освобождения места повтор успешен. quota
У двух клиентов один №1025. Чужой заказ недоступен, менеджер видит один резерв, на оплату перешёл только один. clients""".splitlines()
R,T,I=[],[],[]
extra += [
 'При 842 ₽ видны бесплатный самовывоз и 300 ₽ доставки. После правки менеджера в RU и EN отображается 437 ₽. cart',
 'По №1018 одно подтверждение и чек, по №1020 один возврат и чек. Четыре уникальных письма. events.log, duplicate',
 '№1020 попал в очередь сверки. Проверка подтвердила возврат и чек по первоначальному ID без второго поручения. events.log, loss × 2',
 '№1018 в очереди. Проверка восстановила чек при прежнем ID платежа, по одному письму на событие. events.log, loss × 2',
]
def log(name): return (root/name).read_text()
for name in ['C.log','C-control.log','C-race.log']:
 assert 'errors: [], logs: [], failed: 0' in log(name),name
for label in 'chromium firefox webkit cart access days restart denied quota limit mixed quote race1 race2 race3 repeat guest form lost stale language stock clients'.split():
 assert '✓ '+label in log('C.log'),label
assert all(log('events.log').count('recovered '+id)==2 for id in ['1018','1020'])
assert log('login-webkit.log').count('PASS ')==10
assert 'PASS browser migration' in log('legacy.log')
assert 'pass 19' in log('unit.log') and 'fail 0' in log('unit.log')
assert 'errors: []' in log('routes.log') and 'targets: 229' in log('routes.log')
assert len(facts)==39 and len(extra)==10
for row in (root/'C.plan').read_text().splitlines():
 n,ref,kind,pri,exp,title,pre,steps=row.split('|')
 k=int(n)
 scope=kind if 40<=k<=55 else 'прототип'
 role='владелец и команда запуска' if scope!='прототип' else 'QA' if k in [1,2,3,34,36] else 'менеджер' if k in [56,63,64,65] else 'покупатель и менеджер' if k in [8,9,10,13,14,15,19,29,32,39,58,59,61] else 'гость' if k in [11,16,17,22,23,24,37,38,57,60] else 'покупатель'
 code='components/order.tsx CheckoutForm, lib/operations.ts createOrder'
 for group,path in [([1,2,34],'next.config.ts, package.json, tests/'),([3,4,28,33,60],'components/store.tsx load, commit, lib/seed.ts'),([5,6,7,8,9,10,62],'components/cart.tsx useCart, components/order.tsx CartContents'),([22,25,26,27,29],'components/account.tsx Login, components/store.tsx identity, login'),([31,32,59],'components/account-order.tsx RepeatOrder, lib/operations.ts repeat'),([35,36],'components/header.tsx, account-payment.tsx, account-order.tsx'),([56],'components/admin-orders.tsx edit'),([58,61],'lib/model.ts available, lib/operations.ts advance, createOrder'),([63,64,65],'lib/operations.ts applyTask, processDue'),([57],'components/locale.tsx LanguageSwitch, order.tsx CheckoutForm')]:
  if k in group:code=path
 methods={1:'npm run build × 2 + UI',2:'npm + Chrome',27:'UI + часы',28:'Chrome, отдельный профиль на диске',33:'UI + отказ API',34:'Chrome, HEAD и DOM',35:'Playwright, сенсорный ввод доступен',36:'Playwright × 3',37:'UI + reload по storage',16:'UI + исчерпание квоты',60:'UI + исчерпание квоты'}
 method=methods.get(k,'UI + часы и очередь событий' if k>=63 else 'Chrome UI + данные')
 ids=' '.join(i[0] for i in I if 'C'+n in i[4].split())
 status='FAIL' if ids and k!=33 else 'PASS'
 result='эмуляция' if k in [16,17,22,23,25,26,27,37,38,63,64,65] else 'полностью'
 if scope!='прототип':
  kind='интеграции' if k in [46,49,50,51,52] else 'границы' if k<=42 else 'запуск'
  status='N/A';result=scope;code='Вне поставки';method='проверка границ' if k<=42 else 'приёмка на стенде / согласование'
  actual='Не входит в первую версию' if k<=42 else 'Нет рабочего контура в прототипе' if k<=51 else 'Вопрос открыт по ТЗ'
 else:actual=facts[k-1] if k<=39 else extra[k-56]
 R.append(['C'+n,ref if ref.startswith('QA') else '§'+ref,kind,role,'P'+pri,scope,exp,method,result,code])
 T.append(['C-T'+n,'C'+n,title,'P'+pri,role,pre,steps,exp,method,actual,status,ids])
T.append(['C-T66','O51 A26 C38 O45','База до обновления','P1','менеджер и покупатель',
 '24 заказа из сохранённого состояния версии 1. В отдельной копии у №1001 заменён адрес, для №1010 и №1011 обнулён запас',
 'Загрузить снимок дважды. Проверить обе очередности действий №1003, ограничения адреса и выдачи. Открыть в Chrome, сверить №1018',
 'Заказы и журнал сохранены. Нет лишней оплаты, готовности или расчёта. Сверка по исходному ID',
 'node --import tsx, операции и Playwright','Исходные поля всех 24 заказов совпали. Защитные проверки прошли, ID №1018 сохранён. legacy.log','PASS',''])
(root/'C.json').write_text(json.dumps(dict(requirements=R,tests=T,issues=I),ensure_ascii=False,indent=2))
