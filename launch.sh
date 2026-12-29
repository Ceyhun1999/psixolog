#!/bin/bash
# Подготовка к запуску. На хостинг этот файл не загружать.
#   ./launch.sh                    показать, что ещё не заполнено
#   ./launch.sh https://домен.ru   вписать адрес сайта вместо example.com
cd "$(dirname "$0")" || exit 1
if [ -n "$1" ]; then
  url="${1%/}"
  [[ "$url" =~ ^https://[a-z0-9.-]+$ ]] || { echo "Адрес нужен в виде https://site.ru (кириллический домен: в Punycode)"; exit 1; }
  for f in index.html robots.txt sitemap.xml; do
    URL="$url" perl -pi -e 's{https://example\.com}{$ENV{URL}}g' "$f"
  done
  D="$(date +%F)" perl -pi -e 's{<lastmod>[^<]*}{<lastmod>$ENV{D}}' sitemap.xml
fi
left=0
need(){ echo "  нет: $1"; left=1; }
echo "Проверка перед запуском"
grep -q 'example\.com' index.html robots.txt sitemap.xml && need "домен (./launch.sh https://домен.ru)"
grep -q "METRIKA_ID = ''" js/main.js && need "номер Метрики (js/main.js)"
grep -qE "whatsapp: '(soon)?'" js/main.js && need "номер WhatsApp (js/main.js): значок виден, но никуда не ведёт"
grep -qE "max: '(soon)?'" js/main.js && need "ссылка MAX (js/main.js): значок виден, но никуда не ведёт"
if grep -qE "MAIL_TO *= ''" send.php && grep -qE "TG_BOT_TOKEN *= ''|TG_CHAT_ID *= ''" send.php; then need "куда отправлять заявки (send.php): ФОРМА НЕ РАБОТАЕТ"; fi
grep -q 'data-demo' index.html && need "настоящие отзывы (index.html, блок #otzyvy): СЕЙЧАС ТАМ ПРИДУМАННЫЕ ОБРАЗЦЫ, публиковать нельзя"
for f in privacy.html consent.html; do n=$(grep -o 'class="blank"' $f | wc -l | tr -d ' '); [ "$n" != 0 ] && need "данные оператора: $f, пропусков $n"; done
grep -q "METRIKA_ID = ''" js/main.js || { grep -q 'сейчас нет' cookies.html && need "описание Метрики в cookies.html: там написано, что счётчиков нет"; }
grep -qE "wa\.me/\+?[0-9]{7,}" index.html js/main.js && need "ссылка WhatsApp без номера: сейчас виден телефон Елены"
[ $left = 0 ] && echo "  всё заполнено"
exit 0
