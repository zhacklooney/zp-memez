# ZP 4.0 MEMEZ

Фан-сайт Telegram-канала [@tgzpmemez](https://t.me/tgzpmemez). В архив входят посты из публичной веб-ленты канала. Есть поиск по номеру и дате, фильтры, мем-рулетка и избранное. Свежие посты показывают превью. Картинки и видео для открытого поста подгружаются [виджетом Telegram](https://core.telegram.org/widgets/post).

Из корня репозитория запусти `python sync_archive.py`, чтобы обновить `docs/archive.json` свежими постами. Чтобы сверить весь архив заново, добавь `--refresh`. Скрипт индексирует HTML публичной ленты и записывает метаданные без скачивания медиафайлов. После коммита обновлённого индекса GitHub Pages переиздаст сайт.

## Локальный запуск

В корне проекта запусти `python -m http.server 8765 --bind 127.0.0.1 --directory docs` и открой [сайт](http://127.0.0.1:8765). Избранное и импорт ссылок работают сразу.

## GitHub Pages

1. Загрузи содержимое архива с сохранением структуры каталогов в публичный репозиторий GitHub, например `zp-memez`, в ветку `main`.
2. В репозитории открой **Settings → Pages**. Выбери **Deploy from a branch**, ветку **main**, папку **/docs** и нажми **Save**.
3. Когда публикация завершится, GitHub покажет адрес вида `https://OWNER.github.io/zp-memez/`. [Документация GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

## Пересылка из Telegram в общую ленту

Сайт размещается на GitHub Pages, а небольшой Cloudflare Worker принимает вебхук бота. Бот берёт номер исходного поста из пересланного сообщения и через GitHub API добавляет запись в `docs/forwarded.json`. GitHub Pages публикует изменение при очередной сборке. Визит в Telegram-канал не требуется для просмотра карточки на сайте, когда Telegram доступен браузеру и разрешает встраивание поста.

1. Создай отдельного бота через [@BotFather](https://t.me/BotFather). Для GitHub создай fine-grained personal access token с доступом только к репозиторию сайта и правом **Contents → Read and write**. [Документация REST API](https://docs.github.com/en/rest/repos/contents).
2. В `bot/wrangler.toml` укажи `GITHUB_REPOSITORY` в формате `OWNER/REPO`. Выполни из папки `bot` команды `npx wrangler login` и `npx wrangler deploy`. Запомни выданный HTTPS-адрес Worker.
3. Сохрани значения через `npx wrangler secret put ИМЯ` либо **Settings → Variables and Secrets** в панели Worker. [Инструкция Cloudflare](https://developers.cloudflare.com/workers/configuration/secrets/).

   | Имя | Значение |
   | --- | --- |
   | `TELEGRAM_TOKEN` | Токен от BotFather |
   | `GITHUB_TOKEN` | Токен с правом записи в репозиторий |
   | `WEBHOOK_SECRET` | Случайная секретная строка. Например, вывод `python -c "import secrets; print(secrets.token_urlsafe(32))"` |
   | `PUBLISHER_IDS` | Числовые Telegram ID редакторов через запятую. Команда `/id` в боте покажет ID после регистрации вебхука |

4. Зарегистрируй вебхук из PowerShell 7 командой `./register-webhook.ps1 -WorkerUrl 'https://ИМЯ.ВАШ-ПОДДОМЕН.workers.dev'`. Скрипт запросит токен бота и тот же секрет вебхука. [Документация Telegram Bot API](https://core.telegram.org/bots/api#setwebhook).
5. В `docs/settings.js` укажи имя бота без `@` и закоммить изменение. На сайте в окне «Переслать мем» появится кнопка «Открыть бота».
6. В @tgzpmemez выбери **Переслать** у сообщения и отправь его боту с указанием источника. Подтверждение бота означает, что запись попала в репозиторий. Обновление сайта может занять несколько минут. Если пост уже добавлен, бот ответит об этом и не создаст дубликат.

Токены и секрет вебхука хранятся в Cloudflare. Telegram ID редакторов и личное избранное посетителей не попадают в общую ленту. Общая лента хранит 500 последних пересланных постов.
