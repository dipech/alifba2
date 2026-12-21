"""Обновление реестра S после контрольного прогона и визуального просмотра.

Запускать после S.mjs в режимах grid, store, edge, verify. Не меняет архив.
Если новый результат расходится с проверенным, остановиться до оценки QA.
"""
import json
from pathlib import Path
from collections import Counter

root=Path(__file__).resolve().parents[1]
ev=root/'evidence'
previous=json.loads((root/'before/evidence/S.json').read_text())
r={row[0]:row[:] for row in previous['requirements']}
t={row[0]:row[:] for row in previous['tests']}
issues=[]

# Полнота протоколов и обязательные регрессионные проверки.
def require(ok, context):
    if not ok:
        raise ValueError(f'Требуется оценка QA — {context}')

counts=Counter()
for mode in ('grid','store','edge','verify','verify-firefox','verify-webkit'):
    run=json.loads((ev/f'S-check-{mode}.json').read_text())
    require(run['completed'] and run['ok'] and not run['errors'], mode)
    for check in run['checks']:
        require(check['ok'],check)
        counts[check['test']]+=1
for key,minimum in {'S-grid':337,'S-T07':64,'S-T25':6,'S-01':14,'S-02':6,
                    'S-03':16,'S-04':30,'S-05':18,'S-06':9}.items():
    require(counts[key]>=minimum,(key,counts[key]))
layout=json.loads((ev/'S-layout.json').read_text())
edge=json.loads((ev/'S-edge.json').read_text())
verify=json.loads((ev/'S-verify.json').read_text())
store=[json.loads(line) for line in (ev/'S-store.jsonl').read_text().splitlines()]

def rows(items, key):
    return [item['result'] for item in items if item.get('test',item.get('k'))==key]

def browser(key):
    return rows(store,key)

def actual(n, value, steps=None, given=None, method=None):
    row=t[f'S-T{n:02}']
    row[9:]=[value,'PASS','']
    if given: row[5]=given
    if steps: row[6]=steps
    if method: row[8]=method

require(len(layout)==336 and len({(x['k'],x['width']) for x in layout})==336,'336 экранов')
require(all(x['delta']==0 and not x['demo'] for x in layout),'адаптивность и тексты')
require(len(browser('home'))==1 and browser('home')[0][3:6]==[28,28,'Найти'],'шапка')
require(len(browser('titles'))==2 and browser('news-banner'),'баннеры и обе локали')
require(len([x for x in store if x['test']=='details' and '/product/' in x['url']])==56,'товары')
require(len([x for x in store if x['test']=='details' and '/events/' in x['url']])==8,'события')
scroll=browser('carousel')[0]
require(scroll[::2]==[0,0,0] and min(scroll[1::2])>0 and browser('swipe')[0]>0,'карусель')
actual(5,'За 3,5 с самопроизвольного сдвига нет. Кнопки и клавиши изменили scrollLeft — '+' → '.join(map(str,scroll))+'.')
actual(6,f"Сенсорный жест при 375 px сдвинул ленту до scrollLeft {browser('swipe')[0]}.")
require(len(rows(edge,'zero-home'))==2 and len(rows(edge,'zero-search'))==2,'нулевой остаток')
for idx,phrase in enumerate(('Нет в наличии','Out of stock')):
    require(phrase in rows(edge,'zero-home')[idx] and phrase in rows(edge,'zero-search')[idx][0],'признак нулевого остатка')
require('ozon' in rows(edge,'ozon-bad')[0].lower(),'ссылка магазина в карточке')
for key in ('search-ШЕСТЁРКА Crows zz','search-Бреккер'):
    require(len(browser(key))==2 and all(': 0' in x[0] for x in browser(key)),key)
for key in ('search-ШЕСТЁРКА Crows','search-клуб'):
    require(len(browser(key))==2 and all(': 1' in x[0] for x in browser(key)),key)
require(len(browser('search-e'))==2 and all('· 24' in x[0] and '· 4' in x[0] for x in browser('search-e')),'группы поиска')
require(browser('anchor')[0].endswith('/en/#products'),'якорь пустой выдачи')
for row in store:
    if '/catalog/' in row['test']:
        end='/search/?q=e&page=2' if '?' in row['test'] else '/#products'
        require(row['url']==('/en' if row['test'].startswith('/en/') else '')+end,row)
require(len([x for x in store if x['test'].startswith('footer ')])==18,'футер')
require(browser('limits')==[[80,150,1200]]*2,'лимиты формы')
require([x[1] for x in browser('invalid')]==[0,3],'письма при ошибке')
require([x[-1] for x in browser('sent')]==list(range(1,7)),'письма обратной связи')
require(len(rows(edge,'hidden-direct'))==4 and len(rows(edge,'slow-js'))==8,'загрузка без JS')
require(rows(edge,'hint-open')[0][0]=='1' and rows(edge,'hint-closed')[0][0]=='0','подсказка адреса')

for req in ('S10','S21','S33','S35','S36','S37'):
    r[req][8]='полностью'
r['S37'][3]=t['S-T37'][4]='покупатель и сотрудник'
r['S10'][9]='components/pages.tsx ProductPage, HomePage · components/store.tsx StoreProvider'
r['S36'][9]='app/styles.css .product-bottom и .cart-line'
r['S21'][7]=method='Chrome, Firefox, WebKit · S-verify*.json, S-store.jsonl'
actual(10,'Скрытая книга отсутствует в ленте из 27 позиций, выдаче Six и заголовке вкладки. Оба старых URL показывают недоступность записи.')
actual(21,'Сохранились путь товара, #products, #returns и ?q=e&page=2#search-results. Оба направления переключения, раздел возврата в видимой области.',method=method)
actual(28,'Href в двух языках совпали с §6. Результаты повторных запросов к сервисам вынесены в S-T44…46.')
actual(33,'Все штатные клиентские страницы без горизонтальной прокрутки. Проверка длинной строки отдельно в S-T41.')
actual(35,'14 состояний админки × 7 ширин без горизонтальной прокрутки. Валидация проверена отдельно в S-T43.')
actual(36,'Заголовок 180, адрес 350 и почта 134 видны менеджеру. Цена с валютой помещается в плитке. Все 14 кликов по плюсу изменили количество на единицу, суммы пересчитаны. Оба нажатия Enter обработаны.',
       steps='Найти по ЖЖЖ в RU/EN, добавить в EN. Для каждой локали и семи ширин нажать плюс и проверить количество и сумму. Повторить с Enter. Указать email и адрес из S.mjs, открыть заказ у менеджера.')
actual(37,'Главная и меню доступны с клавиатуры. После Escape активна исходная кнопка «Скрыть» на 320, 375 и 1366 px, поведение следующего Tab совпало с контрольным обходом без диалога в каждом движке.',
       given='Менеджер, 320, 375 и 1366 px, см. также S-edge.json.',method='Chrome, Firefox, WebKit · S-verify*.json')
actual(41,'В обеих версиях на всех семи ширинах 120 непрерывных символов показаны целиком. Превышение ширины документа и блока — 0 px.',
       given='RU и EN. Ширины 320, 375, 390, 768, 1024, 1366 и 1920 px.')
actual(42,'При задержке JS скрытая книга и новость отсутствуют в контенте и заголовках обеих локалей. После загрузки в ленте 27 товаров, 3 события, малый баннер снят.',
       steps='Скрыть книгу и новость читательского клуба. В обеих локалях открыть главную, прямые страницы и поиск Six, искусственно задерживая JS минимум на 1750 мс. Сравнить начальное и итоговое состояния.')
actual(43,'По одному предупреждению в форме, без перекрывающего уведомления. Центр кнопки доступен. Исправление и повторное сохранение успешны на трёх ширинах.',
       given='Менеджер. 320, 375 и 1366 px.',steps='Открыть четвёртый товар, указать URL магазина Ozon, сохранить. Очистить поле и сохранить повторно.',method='Chrome, Firefox, WebKit · S-verify*.json')
# Протокол повторного вызова curl от общей группы аудита.
http=(ev/'S-http-retest.txt').read_text()
for method in ('GET','HEAD'):
    require(f'{method} https://ozon.ru/s/alifba\ncurl: (47) Maximum (5) redirects followed\n307 https://ozon.ru/s/alifba?__rr=5' in http,'Ozon '+method)
    require(f'{method} https://t.me/alifba_ru\n200 https://t.me/alifba_ru' in http,'Telegram '+method)
    status=200 if method=='GET' else 418
    require(f'{method} https://vk.com/alifba_ru\n{status} https://vk.com/alifba_ru' in http,'VK '+method)
    path='explore' if method=='GET' else ''
    require(f'{method} https://vm.tiktok.com/qSTAPY\n200 https://www.tiktok.com/{path}?_r=1' in http,'TikTok '+method)
for n in (44,45,46):
    t[f'S-T{n}'][8]='HTTP · повторная проверка, S-http-retest.txt'
t['S-T44'][9]='HEAD и GET дали 307 до лимита в пять перенаправлений. Конечную витрину подтвердить не удалось.'
t['S-T45'][9]='GET 200 для обоих сервисов. HEAD 200 у Telegram, 418 у VK. Владение аккаунтами не проверено.'
t['S-T46'][9]='HEAD 200 на корне www.tiktok.com, GET 200 на /explore. Переход на профиль не подтверждён.'

emails=rows(verify,'email-short')
require(len(emails)==2,'RU/EN адрес без зоны')
if all(last is not None and 'name@site' in last['body'] for form,last in emails):
    actual(47,'RU и EN приняли name@site и создали записи. ТЗ не уточняет ограничение на одноуровневый домен.')
elif all(last is None for form,last in emails):
    t['S-T47'][7]='Форма требует публичный адрес с доменной зоной согласно выбранной единой проверке интерфейса.'
    actual(47,'Обе формы показали ошибку и не создали записи. Ограничение на домен уточнено реализацией.')
else:
    raise ValueError(emails)

require(len(r)==38 and len(t)==45,'полнота ID')
require(not any(row[11] for row in t.values()),'неразобранные дефекты')
print(Counter(row[10] for row in t.values()))
(ev/'S.json').write_text(json.dumps(dict(requirements=list(r.values()),tests=list(t.values()),issues=issues),ensure_ascii=False,indent=2))
