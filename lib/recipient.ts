import type { Details } from './model';

// Local screening of explicit foreign destinations, not a postal directory.
const countries = new Set([
  'usa', 'uk', 'uae', 'kz', 'қазақстан', 'кыргызстан', 'китай', 'англия', 'оаэ', 'сша', 'казахстан', 'белоруссия', 'алматы', 'алма ата', 'минск',
  'астана', 'тбилиси', 'баку', 'ереван', 'бишкек', 'ташкент', 'дубай', 'лондон', 'париж',
  'берлин', 'варшава', 'стамбул', 'киев', 'нью йорк', 'almaty', 'astana', 'minsk', 'london',
  'tbilisi', 'baku', 'yerevan', 'paris', 'new york', 'berlin', 'istanbul', 'dubai', 'kyiv',
]);
const words = (value: string) => value.toLowerCase().replace(/[^\p{L}]+/gu, ' ').trim();
for (const language of ['ru', 'en']) {
  const regions = new Intl.DisplayNames(language, { type: 'region', fallback: 'none' });
  for (const a of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
    for (const b of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
      const code = a + b;
      if (code === 'RU' || code === 'SU' || code === 'ZZ') continue;
      const name = regions.of(code);
      if (name) countries.add(words(name));
    }
  }
}

const destinations = [...countries];

function foreignDestination(address: string) {
  return address.split(/[,;\n]/).some(part => {
    const place = words(part).replace(/^(?:г|город|страна|республика|country|city) /, '');
    return countries.has(place) || destinations.some(name =>
      place.startsWith(name + ' ') || place.endsWith(' ' + name));
  });
}

export function outsideDeliveryArea(details: Pick<Details, 'method' | 'address'>) {
  return details.method === 'delivery' && foreignDestination(details.address);
}

export function recipientError(
  { name, phone, address, method, locale }: Pick<Details, 'name' | 'phone' | 'address' | 'method' | 'locale'>,
) {
  const en = locale === 'en';
  if (name.trim().length < 2 || !/\p{L}/u.test(name))
    return en ? 'Enter the recipient’s full name.' : 'Укажите ФИО получателя.';
  if (!/^[+()\d .-]+$/.test(phone) || !/^\d{10,15}$/.test(phone.replace(/\D/g, '')))
    return en ? 'Enter a phone number with 10 to 15 digits.' : 'Проверьте номер телефона. Нужно от 10 до 15 цифр.';
  if (method === 'delivery') {
    if (address.trim().length < 5 || !/\p{L}/u.test(address))
      return en ? 'Enter the complete delivery address.' : 'Введите полный адрес доставки.';
    if (foreignDestination(address))
      return en ? 'Delivery is only available in Russia. Enter a Russian address or choose collection.'
        : 'Доставка только по России. Укажите российский адрес или выберите самовывоз.';
  }
  return '';
}
