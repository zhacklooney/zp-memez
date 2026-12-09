#!/usr/bin/env python3
"""Index every Telegram message visible in the public web archive."""

import argparse
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import time
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import Request, urlopen


CHANNEL = 'tgzpmemez'
ROOT = f'https://t.me/s/{CHANNEL}'
POST = re.compile(rf'{CHANNEL}/([1-9][0-9]*)', re.I)
IMAGE = re.compile(r"""url\(['"]?(https://[^'")\s]+)['"]?\)""")


class FeedParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.posts = {}
        self.post = None
        self.public_page = False

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        classes = set((attrs.get('class') or '').split())
        if 'tgme_channel_history' in classes:
            self.public_page = True
        match = POST.fullmatch(attrs.get('data-post') or '')
        if match:
            post_id = int(match[1])
            self.post = [post_id, 'post', '', '']
            self.posts[post_id] = self.post
            return
        if self.post is None:
            return
        if 'tgme_widget_message_date' in classes:
            self.expect_date = True
        if tag == 'time' and getattr(self, 'expect_date', False):
            date = (attrs.get('datetime') or '')[:10]
            if re.fullmatch(r'\d{4}-\d{2}-\d{2}', date):
                self.post[2] = date
            self.expect_date = False
        if {'tgme_widget_message_video_player', 'tgme_widget_message_video_wrap'} & classes or tag == 'video':
            self.post[1] = 'video'
        if 'tgme_widget_message_photo_wrap' in classes and self.post[1] != 'video':
            self.post[1] = 'photo'
        if {'tgme_widget_message_photo_wrap', 'tgme_widget_message_video_thumb'} & classes and not self.post[3]:
            image = IMAGE.search(attrs.get('style') or '')
            if image:
                host = urlsplit(image[1]).hostname or ''
                if host.endswith(('.telesco.pe', '.telegram-cdn.org')):
                    self.post[3] = image[1]


def page(before=None):
    url = ROOT if before is None else f'{ROOT}?before={before}'
    for attempt in range(5):
        try:
            request = Request(url, headers={'User-Agent': 'Mozilla/5.0', 'Accept': 'text/html'})
            with urlopen(request, timeout=18) as response:
                parser = FeedParser()
                parser.feed(response.read().decode('utf-8'))
            if not parser.public_page and not parser.posts:
                raise ValueError(f'Telegram did not return the public archive at {url}')
            return parser.posts
        except (HTTPError, URLError, TimeoutError, ValueError) as error:
            if attempt == 4:
                raise RuntimeError(f'Could not read {url}') from error
            time.sleep(2 ** (attempt + 1))


def scan(low, high):
    """Walk exclusive Telegram cursors through a disjoint range of message IDs."""
    found = {}
    cursor = high
    while cursor > low:
        batch = page(cursor)
        if not batch:
            break
        older = [post for post in batch if post < cursor]
        if not older:
            # At the beginning Telegram can serve the first page again.
            if cursor == min(batch):
                break
            raise RuntimeError(f'Telegram returned a non-decreasing cursor at {cursor}')
        found.update((post, batch[post]) for post in older if post >= low)
        cursor = min(older)
        time.sleep(0.22)
    return found


def write_roulette_index(path, ids):
    ranges = []
    for post_id in sorted(ids):
        if ranges and post_id == ranges[-1][1] + 1:
            ranges[-1][1] = post_id
        else:
            ranges.append([post_id, post_id])
    temporary = path.with_suffix('.tmp')
    temporary.write_text(
        'export const archiveRanges = ' + json.dumps(ranges, separators=(',', ':')) + ';\n',
        encoding='utf-8'
    )
    temporary.replace(path)


def main():
    args = argparse.ArgumentParser()
    args.add_argument('--output', type=Path, default=Path('docs/archive.json'))
    args.add_argument('--workers', type=int, default=5)
    args.add_argument('--refresh', action='store_true', help='Re-read the entire public archive')
    options = args.parse_args()

    baseline = {}
    if options.output.exists() and not options.refresh:
        baseline = {row[0]: row for row in json.loads(options.output.read_text(encoding='utf-8'))['posts']}
    newest = page()
    if not newest:
        raise RuntimeError('The latest public page did not contain any posts')
    # Re-read the newest 300 messages to keep expiring preview URLs fresh.
    low = max(1, max(baseline, default=0) - 300) if baseline else 1
    upper = min(newest)
    ranges = [(lo, min(lo + 500, upper)) for lo in range(low, upper, 500)]
    found = dict(newest)
    with ThreadPoolExecutor(max_workers=options.workers) as pool:
        for bounds, posts in zip(ranges, pool.map(lambda item: scan(*item), ranges)):
            found.update(posts)
            print(f'{bounds[0]}–{bounds[1] - 1}: {len(posts)} posts', flush=True)
    baseline = {key: row for key, row in baseline.items() if key < low}
    baseline.update(found)
    # Keep the index lightweight. Older posts fetch their original media when opened.
    rows = sorted(baseline.values(), reverse=True)
    for row in rows[120:]:
        row[3] = ''
    output = {'updated': datetime.now(timezone.utc).date().isoformat(), 'posts': rows}
    options.output.parent.mkdir(parents=True, exist_ok=True)
    temporary = options.output.with_suffix('.tmp')
    temporary.write_text(json.dumps(output, separators=(',', ':'), ensure_ascii=False), encoding='utf-8')
    temporary.replace(options.output)
    write_roulette_index(options.output.with_name('roulette-index.js'), baseline)
    print(f'Indexed {len(baseline)} unique posts, from #{min(baseline)} to #{max(baseline)}.', flush=True)


if __name__ == '__main__':
    main()
