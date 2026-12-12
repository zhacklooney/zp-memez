import {channel, coverId, initialPosts} from './posts.js';
import {forwardBot} from './settings.js';
import {archiveRanges} from './roulette-index.js?v=4';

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
const pageSize = 12;
let currentPage = 1;
let totalPages = 1;
let query = '';
let ascending = false;
let activePost;
let copyRequest;
let lastRandom;
let toastTimer;
const rouletteIds = new Set();
for (const [first, last] of archiveRanges) {
  for (let id = first; id <= last; id++) rouletteIds.add(String(id));
}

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
  const result = items.filter((post) => {
    if (filter !== 'all' && post.type !== filter) return false;
    if (!query) return true;
    return post.id.startsWith(query.replace(/^#/, '')) || post.date?.startsWith(query);
  });
  return ascending ? result.reverse() : result;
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
  const kind = {photo: 'Картинка', video: 'Видео', post: 'Другой пост'}[post.type];
  media.setAttribute('aria-label', 'Открыть мем №' + post.id);
  media.append(element('span', 'media-fallback', post.type === 'video' ? '▶' : '#' + post.id));
  if (post.image) {
    const img = element('img');
    img.alt = '';
    img.loading = 'lazy';
    img.decoding = 'async';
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
  const details = element('div');
  details.append(link);
  if (post.date) {
    const date = element('time', 'card-date', post.date.split('-').reverse().join('.'));
    date.dateTime = post.date;
    details.append(date);
  }
  foot.append(details, save);
  article.append(media, foot);
  return article;
}

function render() {
  const collection = location.hash === '#saved';
  const items = visiblePosts();
  $('feed-title').textContent = collection ? 'Избранное' : 'Архив мемов';
  totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  currentPage = Math.min(currentPage, totalPages);
  const first = (currentPage - 1) * pageSize;
  const last = Math.min(first + pageSize, items.length);
  $('feed-note').textContent = items.length
    ? (first + 1) + '–' + last + ' из ' + items.length.toLocaleString('ru-RU') + ' постов'
    : (collection && !saved.size ? 'Нажми на звёздочку рядом с мемом, чтобы сохранить его.' : 'Посты не найдены.');
  $('cards').replaceChildren(...items.slice(first, last).map(card));
  $('pagination').hidden = totalPages < 2;
  $('previous').disabled = currentPage === 1;
  $('next').disabled = currentPage === totalPages;
  $('archive-page').value = currentPage;
  $('archive-page').max = totalPages;
  $('page-total').textContent = 'из ' + totalPages;
  document.querySelectorAll('[data-filter]').forEach((button) => {
    button.setAttribute('aria-pressed', button.dataset.filter === filter);
  });
  document.querySelectorAll('.bar nav a[href^="#"]').forEach((link) => {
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
  copyRequest = undefined;
  $('manual-link').hidden = true;
  $('copy-link').textContent = 'Скопировать ссылку';
  $('viewer-title').textContent = 'Мем #' + post.id;
  $('original').href = postUrl(post.id);
  updateSaveButton($('viewer-save'), post.id);
  const container = $('viewer-media');
  if (post.image && !post.date) {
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
  query = '';
  currentPage = 1;
  $('archive-search').value = '';
  render();
  const id = location.hash.slice(6);
  if (location.hash.startsWith('#meme-') && validId(id)) openPost(posts.get(id) || {id, type: 'post'});
  else if ($('viewer').open) $('viewer').close();
  if (['#saved', '#feed'].includes(location.hash)) $('feed').scrollIntoView();
}

function raffle() {
  const available = [...rouletteIds].filter((id) => id !== lastRandom);
  const id = available[Math.floor(Math.random() * available.length)] || lastRandom;
  if (!id) return;
  lastRandom = id;
  openPost(posts.get(id) || {id, type: 'post'});
}

$('feed-title').tabIndex = -1;
document.querySelector('.filters').addEventListener('click', (event) => {
  if (!event.target.dataset.filter) return;
  filter = event.target.dataset.filter;
  currentPage = 1;
  render();
});
$('archive-search').addEventListener('input', (event) => {
  query = event.target.value.trim();
  currentPage = 1;
  render();
});
$('archive-order').addEventListener('change', (event) => {
  ascending = event.target.value === 'old';
  currentPage = 1;
  render();
});
function goToPage(page) {
  currentPage = Math.max(1, Math.min(page, totalPages));
  render();
  $('feed-title').focus({preventScroll: true});
  $('feed').scrollIntoView();
}
$('next').addEventListener('click', () => goToPage(currentPage + 1));
$('previous').addEventListener('click', () => goToPage(currentPage - 1));
$('page-form').addEventListener('submit', (event) => {
  event.preventDefault();
  goToPage($('archive-page').valueAsNumber);
});
$('random').addEventListener('click', raffle);
$('random-label').textContent = 'Мем-рулетка';
$('random').disabled = false;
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
  const request = Symbol();
  copyRequest = request;
  const link = new URL(location.href);
  link.hash = 'meme-' + activePost.id;
  try {
    await navigator.clipboard.writeText(link.href);
    if (copyRequest !== request || !$('viewer').open) return;
    $('manual-link').hidden = true;
    $('copy-link').textContent = 'Ссылка скопирована';
  } catch {
    if (copyRequest !== request || !$('viewer').open) return;
    const field = $('manual-link-url');
    field.value = link.href;
    $('manual-link').hidden = false;
    field.focus();
    field.select();
  }
});
$('viewer').addEventListener('close', () => {
  if ($('viewer').open) return;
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

async function fetchJson(path, cache = 'default') {
  const response = await fetch(path, {cache, signal: AbortSignal.timeout(45000)});
  if (!response.ok) throw new Error('Could not load ' + path);
  return response.json();
}

const types = ['photo', 'video', 'post'];
async function loadArchive() {
  const status = $('index-status');
  const forwardedRequest = fetchJson('./forwarded.json', 'no-cache').catch(() => []);
  const archive = await fetchJson('./archive.json').catch(() => null);
  const incoming = new Map();
  if (Array.isArray(archive?.posts)) {
    for (const row of archive.posts) {
      if (!Array.isArray(row)) continue;
      const [number, type, date, image] = row;
      const id = String(number);
      if (!validId(id) || !types.includes(type)) continue;
      incoming.set(id, {id, type, date, image: image || initial.get(id)?.image});
    }
  }

  const archiveReady = incoming.size > 0;
  for (const id of incoming.keys()) rouletteIds.add(id);

  function showCatalog() {
    const catalog = archiveReady ? incoming : new Map([...initial, ...incoming]);
    posts.clear();
    for (const [id, post] of [...catalog].sort(([a], [b]) => Number(b) - Number(a))) {
      posts.set(id, post);
    }
    status.textContent = archiveReady
      ? posts.size.toLocaleString('ru-RU') + ' постов в архиве'
      : 'Архив недоступен · открыта стартовая подборка';
    render();
  }

  showCatalog();
  const forwarded = await forwardedRequest;
  if (!Array.isArray(forwarded)) return;
  const previousSize = incoming.size;
  for (const item of forwarded) {
    if (validId(item?.id) && types.includes(item.type) && !incoming.has(item.id)) {
      incoming.set(item.id, {...initial.get(item.id), id: item.id, type: item.type});
      rouletteIds.add(item.id);
    }
  }
  if (incoming.size !== previousSize) showCatalog();
}

await loadArchive();
