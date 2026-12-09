const channel = 'tgzpmemez';
const feedPath = 'docs/forwarded.json';
const maxPosts = 500;

function reply(env, chatId, text) {
  // Reply failures must not cause the webhook to repeat a recorded update.
  return fetch('https://api.telegram.org/bot' + env.TELEGRAM_TOKEN + '/sendMessage', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({chat_id: chatId, text}),
    signal: AbortSignal.timeout(5000)
  }).catch(() => {});
}

async function publish(env, post) {
  const url = 'https://api.github.com/repos/' + env.GITHUB_REPOSITORY + '/contents/' + feedPath;
  const branch = env.GITHUB_BRANCH || 'main';
  const headers = {
    'Accept': 'application/vnd.github+json',
    'Authorization': 'Bearer ' + env.GITHUB_TOKEN,
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'zp-memez-telegram-worker'
  };

  for (let attempt = 0; attempt < 3; attempt++) {
    const response = await fetch(url + '?ref=' + encodeURIComponent(branch), {headers, signal: AbortSignal.timeout(8000)});
    if (!response.ok) throw new Error('Cannot read the feed');
    const {content, sha} = await response.json();
    const feed = JSON.parse(atob(content));
    if (!Array.isArray(feed) || typeof sha !== 'string') throw new Error('Invalid feed');
    if (feed.some((item) => item?.id === post.id)) return false;
    const next = [post, ...feed].slice(0, maxPosts);
    const write = await fetch(url, {
      method: 'PUT',
      headers: {...headers, 'Content-Type': 'application/json'},
      body: JSON.stringify({
        branch, sha,
        message: 'Add Telegram post #' + post.id,
        content: btoa(JSON.stringify(next, null, 2) + '\n')
      }),
      signal: AbortSignal.timeout(8000)
    });
    if (write.ok) return true;
    if (write.status !== 409 && write.status !== 422) throw new Error('Cannot update the feed');
  }
  throw new Error('Conflicting feed update');
}

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== '/telegram' || request.method !== 'POST') {
      return new Response('Not found', {status: 404});
    }
    if (!env.WEBHOOK_SECRET || request.headers.get('X-Telegram-Bot-Api-Secret-Token') !== env.WEBHOOK_SECRET) {
      return new Response('Forbidden', {status: 403});
    }
    const ok = () => new Response('OK');
    let update;
    try {
      update = await request.json();
    } catch {
      return new Response('Invalid update', {status: 400});
    }
    const message = update?.message;
    if (message?.chat?.type !== 'private' || !message.from?.id || message.from.is_bot) return ok();
    const userId = String(message.from.id);
    const chatId = message.chat.id;
    if (/^\/id(?:\s|$)/.test(message.text || '')) {
      await reply(env, chatId, 'Твой Telegram ID — ' + userId);
      return ok();
    }
    const allowed = (env.PUBLISHER_IDS || '').split(',').map((id) => id.trim());
    if (!allowed.includes(userId)) {
      await reply(env, chatId, 'Публиковать в общую ленту могут редакторы. Команда /id покажет твой Telegram ID.');
      return ok();
    }
    const origin = message.forward_origin;
    if (origin?.type !== 'channel' || origin.chat?.username?.toLowerCase() !== channel ||
        !Number.isSafeInteger(origin.message_id) || origin.message_id <= 0) {
      await reply(env, chatId, 'Выбери «Переслать» у сообщения в @tgzpmemez и отправь его сюда с указанием источника.');
      return ok();
    }
    const isVideo = message.video || message.animation || message.video_note || message.document?.mime_type?.startsWith('video/');
    const isPhoto = message.photo || message.document?.mime_type?.startsWith('image/');
    const post = {id: String(origin.message_id), type: isVideo ? 'video' : isPhoto ? 'photo' : 'post'};
    try {
      const changed = await publish(env, post);
      await reply(env, chatId, changed
        ? 'Пост #' + post.id + ' добавлен. Он появится в общей ленте после обновления GitHub Pages.'
        : 'Пост #' + post.id + ' уже добавлен в общую ленту.');
      return ok();
    } catch {
      return new Response('Feed unavailable, retry later', {status: 503});
    }
  }
};
