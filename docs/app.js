import {channel, coverId, initialPosts} from './posts.js';
import {forwardBot} from './settings.js';

const $ = (id) => document.getElementById(id);
const postUrl = (id) => 'https://t.me/' + channel + '/' + id;
const validId = (value) => typeof value === 'string' && /^[1-9][0-9]{0,14}$/.test(value);
const storageKey = 'zp-memez:saved-v1';
const initial = new Map(initialPosts.map((post) => [post.id, post]));
const posts = new Map(initial);
const saved = new Set();
try {
  const stored = JSON.parse(localStorage.getItem(storageKey) || '[]');
  if (Array.isArray(stored)) stored.filter(validId).forEach((id) => saved.add(id));
} catch {
  // Browsers that block local storage can still use the collection in this tab.
}

let filter = 'all';
let limit = 6;
let activePost;
let lastRandom;
let toastTimer;

function toggleSaved(id) {
  if (saved.has(id)) saved.delete(id);
  else saved.add(id);
  return persist();
}

function persist() {
  try {
    localStorage.setItem(storageKey, JSON.stringify([...saved]));
    return true;
  } catch {
    return false;
  }
}

function announce(message) {
  const toast = $('toast');
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, 3200);
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function attachImage(img, post, onError = () => {}) {
  img.addEventListener('error', () => {
    img.hidden = true;
    onError();
  }, {once: true});
  img.src = post.image;
  img.hidden = false;
}

function visiblePosts() {
  const collection = location.hash === '#saved';
  const items = collection
    ? [...saved].reverse().map((id) => posts.get(id) || {id, type: 'post'})
    : [...posts.values()];
  return items.filter((post) => filter === 'all' || post.type === filter);
}

function updateSaveButton(button, id) {
  const selected = saved.has(id);
  const label = selected ? 'Убрать из избранного' : 'В избранное';
  button.textContent = button.classList.contains('save') ? (selected ? '★' : '☆') : label;
  button.setAttribute('aria-label', label);
  button.setAttribute('aria-pressed', selected);
  button.title = label;
}

function card(post) {
  const article = element('article', 'card');
  const media = element('button', 'card-media');
  const kind = {photo: 'Картинка', video: 'Видео', post: 'Пост'}[post.type];
  media.setAttribute('aria-label', 'Открыть мем №' + post.id);
  media.append(element('span', 'media-fallback', post.type === 'video' ? '▶' : 'ZP'));
  if (post.image) {
    const img = element('img');
    img.alt = '';
    img.loading = 'lazy';
    attachImage(img, post);
    media.append(img);
  }
  media.append(element('span', 'media-tag', kind));
  media.addEventListener('click', () => openPost(post));
  const foot = element('div', 'card-foot');
  const link = element('a', '', 'Пост #' + post.id);
  link.href = '#meme-' + post.id;
  link.addEventListener('click', (event) => {
    event.preventDefault();
    openPost(post);
  });
  const save = element('button', 'save');
  updateSaveButton(save, post.id);
  save.addEventListener('click', () => {
    const persisted = toggleSaved(post.id);
    if (location.hash === '#saved') {
      render();
      $('feed-title').focus({preventScroll: true});
    } else {
      updateSaveButton(save, post.id);
    }
    if (!persisted) announce('Изменение сохранено до закрытия вкладки.');
  });
  foot.append(link, save);
  article.append(media, foot);
  return article;
}

function render() {
  const collection = location.hash === '#saved';
  const items = visiblePosts();
  $('feed-title').textContent = collection ? 'Избранное' : 'Лента мемов';
  $('feed-note').textContent = collection
    ? (saved.size ? 'Твоя коллекция в этом браузере.' : 'Нажми на звёздочку рядом с мемом, чтобы сохранить его.')
    : 'Посты из канала ZP 4.0 MEMEZ.';
  if (!items.length && filter !== 'all') $('feed-note').textContent = 'В этой категории пока пусто.';
  $('cards').replaceChildren(...items.slice(0, limit).map(card));
  $('more').hidden = items.length <= limit;
  document.querySelectorAll('[data-filter]').forEach((button) => {
    button.setAttribute('aria-pressed', button.dataset.filter === filter);
  });
  document.querySelectorAll('nav a[href^="#"]').forEach((link) => {
    if (link.getAttribute('href') === (collection ? '#saved' : '#feed')) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
}

function embed(post, container) {
  const block = element('div', 'embed');
  const fallback = element('a', 'embed-fallback', 'Смотреть пост в Telegram');
  fallback.href = postUrl(post.id);
  fallback.target = '_blank';
  fallback.rel = 'noopener noreferrer';
  const widget = element('script');
  widget.src = 'https://telegram.org/js/telegram-widget.js?22';
  widget.async = true;
  widget.dataset.telegramPost = channel + '/' + post.id;
  widget.dataset.width = '100%';
  widget.dataset.dark = '1';
  const observer = new MutationObserver(() => {
    const iframe = block.querySelector('iframe');
    if (iframe) {
      fallback.hidden = true;
      observer.disconnect();
    }
  });
  observer.observe(block, {childList: true});
  widget.addEventListener('error', () => observer.disconnect(), {once: true});
  block.append(fallback, widget);
  container.replaceChildren(block);
}

function openPost(post) {
  activePost = post;
  $('viewer-title').textContent = 'Мем #' + post.id;
  $('original').href = postUrl(post.id);
  updateSaveButton($('viewer-save'), post.id);
  const container = $('viewer-media');
  if (post.image) {
    const still = element('div', 'still');
    const img = element('img');
    img.alt = 'Картинка из поста #' + post.id;
    attachImage(img, post, () => {
      if (activePost === post && still.isConnected) embed(post, container);
    });
    still.append(img);
    container.replaceChildren(still);
  } else {
    embed(post, container);
  }
  if (!$('viewer').open) $('viewer').showModal();
}

function parsePost(value) {
  try {
    const url = new URL(value.trim());
    if (url.protocol !== 'https:' || url.host !== 't.me' || url.username || url.password) return null;
    const match = url.pathname.match(/^\/(?:s\/)?tgzpmemez\/([1-9][0-9]{0,14})\/?$/i);
    return match?.[1] || null;
  } catch {
    return null;
  }
}

function applyLocation() {
  filter = 'all';
  limit = 6;
  render();
  if (['#saved', '#feed'].includes(location.hash)) $('feed').scrollIntoView();
  const id = location.hash.slice(6);
  if (location.hash.startsWith('#meme-') && validId(id)) openPost(posts.get(id) || {id, type: 'post'});
}

function raffle() {
  const available = [...posts.values()].filter((post) => post.id !== lastRandom);
  const post = available[Math.floor(Math.random() * available.length)] || posts.get(lastRandom);
  if (!post) return;
  lastRandom = post.id;
  openPost(post);
}

$('feed-title').tabIndex = -1;
document.querySelector('.filters').addEventListener('click', (event) => {
  if (!event.target.dataset.filter) return;
  filter = event.target.dataset.filter;
  limit = 6;
  render();
});
$('more').addEventListener('click', () => { limit += 6; render(); });
$('random').addEventListener('click', raffle);
$('import').addEventListener('click', () => {
  $('import-feedback').textContent = '';
  $('forward').showModal();
});
$('viewer-save').addEventListener('click', () => {
  const persisted = toggleSaved(activePost.id);
  updateSaveButton($('viewer-save'), activePost.id);
  document.querySelectorAll('.card .save').forEach((button) => {
    const id = button.parentElement.querySelector('a').hash.slice(6);
    updateSaveButton(button, id);
  });
  if (!persisted) announce('Изменение сохранено до закрытия вкладки.');
});
$('copy-link').addEventListener('click', async () => {
  const link = new URL(location.href);
  link.hash = 'meme-' + activePost.id;
  try {
    await navigator.clipboard.writeText(link.href);
    $('copy-link').textContent = 'Ссылка скопирована';
  } catch {
    $('copy-link').textContent = 'Скопируй через «Пост #» в ленте';
  }
});
$('viewer').addEventListener('close', () => {
  $('viewer-media').replaceChildren();
  $('copy-link').textContent = 'Скопировать ссылку';
  activePost = undefined;
  if (location.hash === '#saved') render();
});
document.querySelectorAll('[data-close]').forEach((button) => {
  button.addEventListener('click', () => button.closest('dialog').close());
});
$('import-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const id = parsePost($('post-link').value);
  if (!id) {
    $('import-feedback').textContent = 'Вставь ссылку на отдельный пост из @tgzpmemez.';
    return;
  }
  saved.add(id);
  const persisted = persist();
  $('import-form').reset();
  $('forward').close();
  if (location.hash !== '#saved') location.hash = 'saved';
  else applyLocation();
  announce(persisted ? 'Пост добавлен в избранное.' : 'Пост добавлен до закрытия вкладки.');
});
if (/^[A-Za-z0-9_]{5,32}$/.test(forwardBot)) {
  $('bot-link').href = 'https://t.me/' + forwardBot;
  $('bot-instructions').hidden = false;
  $('bot-offline').hidden = true;
}
const cover = posts.get(coverId);
$('cover-number').textContent = '#' + cover.id;
attachImage($('cover-image'), cover);
$('spotlight').addEventListener('click', () => openPost(cover));
window.addEventListener('hashchange', applyLocation);
applyLocation();

try {
  const response = await fetch('./forwarded.json', {cache: 'no-cache'});
  if (response.ok) {
    const incoming = await response.json();
    if (Array.isArray(incoming)) {
      posts.clear();
      for (const item of incoming) {
        if (!validId(item?.id) || !['post', 'photo', 'video'].includes(item.type)) continue;
        posts.set(item.id, {...initial.get(item.id), id: item.id, type: item.type});
      }
      for (const [id, post] of initial) {
        if (!posts.has(id)) posts.set(id, post);
      }
      render();
    }
  }
} catch {
  // The verified starter collection remains available when the shared feed is unreachable.
}
