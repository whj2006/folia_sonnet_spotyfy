"""Private musicdl service for Folia's in-app MusicSquare search."""

import argparse
from collections import OrderedDict
from concurrent.futures import ThreadPoolExecutor, wait
from dataclasses import dataclass
from hashlib import sha256
import ipaddress
import json
import os
from pathlib import Path
import re
import socket
from tempfile import TemporaryDirectory
from threading import BoundedSemaphore, Lock
from time import monotonic
from urllib.parse import urljoin, urlsplit
from uuid import uuid4

from flask import Flask, Response, abort, jsonify, request
from musicdl import musicdl
import requests


app = Flask(__name__)
labels = json.loads(Path(__file__).with_name('sourceLabels.json').read_text(encoding='utf-8'))
registry = musicdl.MusicClientBuilder.REGISTERED_MODULES
sources = {source: labels.get(source, source.removesuffix('MusicClient')) for source in registry}
preferred = {'QQMusicClient', 'NeteaseMusicClient', 'MiguMusicClient'}
workers = ThreadPoolExecutor(max_workers=8)
search_slots = BoundedSemaphore(2)
work_dir = TemporaryDirectory(prefix='folia-musicsquare-')
mime_types = {'mp3': 'audio/mpeg', 'flac': 'audio/flac', 'm4a': 'audio/mp4', 'aac': 'audio/aac',
              'wav': 'audio/wav', 'ogg': 'audio/ogg', 'opus': 'audio/ogg', 'webm': 'audio/webm'}
tracks = OrderedDict()
pages = OrderedDict()
cache_lock = Lock()
track_lifetime = 24 * 60 * 60
page_lifetime = 15 * 60
instance_id = uuid4().hex
web_origins = {origin.strip() for origin in os.environ.get('FOLIA_MUSIC_SQUARE_ORIGINS', '').split(',') if origin.strip()}


def allowed_origin(origin):
    try:
        return origin in web_origins or urlsplit(origin).hostname in {'localhost', '127.0.0.1', '::1'}
    except ValueError:
        return False


@dataclass(frozen=True)
class Track:
    metadata: dict
    audio_url: str
    headers: dict
    cookies: dict
    expires: float


def find_track(track_id):
    with cache_lock:
        track = tracks.get(track_id)
        if track and track.expires > monotonic():
            tracks.move_to_end(track_id)
            return track
    abort(404)


def duration_ms(song):
    value = getattr(song, 'duration_s', None)
    if isinstance(value, (int, float)) and 0 < value < 60 * 60 * 24:
        return int(value * 1000)
    value = str(getattr(song, 'duration', '') or '')
    if not re.fullmatch(r'\d{1,2}:\d{2}(:\d{2})?', value):
        return 0
    duration = 0
    for part in value.split(':'):
        duration = duration * 60 + int(part)
    return duration * 1000


def remember(song, source, client):
    media = getattr(song, 'download_url', None)
    url = media if isinstance(media, str) else ''
    if source == 'TIDALMusicClient' and not getattr(media, 'encryptionKey', None):
        parts = getattr(media, 'urls', None)
        if isinstance(parts, list) and len(parts) == 1:
            url = str(parts[0] or '')
    ext = str(getattr(song, 'ext', '') or '').lower().lstrip('.')
    title = str(getattr(song, 'song_name', '') or '').strip()
    if not title:
        return None
    identifier = str(getattr(song, 'identifier', '') or '')
    artist = str(getattr(song, 'singers', '') or '')
    playable = urlsplit(url).scheme in {'https', 'http'} and ext in mime_types
    track_id = sha256(f'{instance_id}\0{source}\0{identifier or url or title + artist}\0{ext}'.encode()).hexdigest()[:32]
    preview = any(getattr(song, flag, None) is True for flag in ('preview', 'is_preview', 'trial'))
    if source == 'AppleMusicClient' and isinstance(media, str):
        preview = True
    if source == 'JioSaavnMusicClient':
        raw = getattr(song, 'raw_data', None) or {}
        details = (raw.get('download') or {}).get(identifier) or {}
        preview = preview or bool(details.get('media_preview_url') and not details.get('media_url'))
    metadata = {'id': track_id, 'title': title, 'artist': artist, 'source': sources[source],
                'album': str(getattr(song, 'album', '') or ''), 'ext': ext, 'durationMs': duration_ms(song),
                'playable': playable, 'preview': preview, 'downloadable': playable and not preview}
    headers = dict(getattr(client, 'default_download_headers', {}) or {})
    headers.update(getattr(song, 'default_download_headers', {}) or {})
    cookies = dict(getattr(client, 'default_download_cookies', {}) or {})
    cookies.update(getattr(song, 'default_download_cookies', {}) or {})
    with cache_lock:
        tracks[track_id] = Track(metadata, url, headers, cookies, monotonic() + track_lifetime)
        tracks.move_to_end(track_id)
        if len(tracks) > 2000:
            tracks.popitem(last=False)
    return metadata


def search_source(keyword, source):
    client = musicdl.MusicClient(
        music_sources=[source],
        init_music_clients_cfg={source: {'search_size_per_source': 5, 'max_retries': 1, 'work_dir': work_dir.name}},
    )
    songs = client.search(keyword=keyword).get(source, [])
    entries = []
    for song in songs:
        episodes = getattr(song, 'episodes', None)
        entries.extend(episodes if isinstance(episodes, list) and episodes else [song])
    return [track for song in entries if (track := remember(song, source, client.music_clients[source]))]


@app.before_request
def check_browser_origin():
    origin = request.headers.get('Origin')
    if origin and not allowed_origin(origin):
        abort(403)


@app.after_request
def browser_headers(response):
    origin = request.headers.get('Origin')
    if origin and allowed_origin(origin):
        response.headers['Access-Control-Allow-Origin'] = origin
        response.vary.add('Origin')
    response.headers['Access-Control-Allow-Headers'] = 'Range'
    response.headers['Access-Control-Expose-Headers'] = 'Content-Length, Content-Range, Accept-Ranges'
    response.headers['Cache-Control'] = 'no-store'
    return response


@app.get('/api/v1/sources')
def catalogue():
    return jsonify([{'id': source, 'label': label, 'preferred': source in preferred} for source, label in sources.items()])


def collect_tracks(keyword, selected):
    if not search_slots.acquire(blocking=False):
        abort(429)
    try:
        jobs = {source: workers.submit(search_source, keyword, source) for source in selected}
        done, pending = wait(jobs.values(), timeout=110)
        for job in pending:
            job.cancel()
        buckets = []
        for source, job in jobs.items():
            if job not in done:
                continue
            try:
                buckets.append(job.result())
            except Exception as error:
                app.logger.warning('MusicSquare search failed for %s (%s)', source, type(error).__name__)
        if not buckets:
            abort(502)
        return [bucket[index] for index in range(max(map(len, buckets))) for bucket in buckets if index < len(bucket)]
    finally:
        search_slots.release()


@app.get('/api/v1/search')
def search():
    keyword = request.args.get('q', '').strip()
    selected = tuple(dict.fromkeys(source for source in request.args.getlist('source') if source in sources))
    if not (0 < len(keyword) <= 120 and selected):
        abort(400)
    limit = min(60, max(1, request.args.get('limit', 30, type=int)))
    offset = max(0, request.args.get('offset', 0, type=int))
    key = keyword, selected
    with cache_lock:
        cached = pages.get(key)
    # A new search can refresh an expired upstream link. Only paging reuses the saved order.
    if offset > 0 and cached and cached[0] > monotonic():
        rows = cached[1]
    else:
        rows = list({row['id']: row for row in collect_tracks(keyword, selected)}.values())
        with cache_lock:
            pages[key] = monotonic() + page_lifetime, rows
            pages.move_to_end(key)
            if len(pages) > 60:
                pages.popitem(last=False)
    return jsonify(tracks=rows[offset:offset + limit], total=len(rows))


@app.get('/api/v1/track/<track_id>')
def track_detail(track_id):
    return jsonify(find_track(track_id).metadata)


def upstream_audio(url, headers, cookies):
    # URL is from a search result. Refuse non-public destinations on every hop.
    for _ in range(5):
        parsed = urlsplit(url)
        if parsed.scheme not in {'http', 'https'} or not parsed.hostname or parsed.username or parsed.password:
            raise ValueError('Invalid audio origin')
        addresses = socket.getaddrinfo(parsed.hostname, parsed.port, type=socket.SOCK_STREAM)
        if not addresses or any(not ipaddress.ip_address(record[4][0]).is_global for record in addresses):
            raise ValueError('Non-public audio origin')
        response = requests.get(url, headers=headers, cookies=cookies, allow_redirects=False, stream=True, timeout=(6, 25))
        target = response.headers.get('Location') if response.is_redirect else None
        if not target:
            return response
        response.close()
        target = urljoin(url, target)
        if (parsed.scheme, parsed.netloc) != (urlsplit(target).scheme, urlsplit(target).netloc):
            headers = {key: value for key, value in headers.items() if key.lower() == 'range'}
            cookies = {}
        url = target
    raise ValueError('Too many audio redirects')


@app.get('/api/v1/audio/<track_id>')
@app.get('/api/v1/download/<track_id>')
def media(track_id):
    track = find_track(track_id)
    download = request.path.startswith('/api/v1/download/')
    if not track.metadata['playable']:
        abort(404)
    if download and not track.metadata['downloadable']:
        abort(403)
    headers = {key: value for key, value in track.headers.items() if key.lower() not in {'range', 'host', 'accept-encoding'}}
    headers['Accept-Encoding'] = 'identity'
    range_header = request.headers.get('Range', '')
    if not download and range_header and re.fullmatch(r'bytes=\d*-\d*', range_header):
        headers['Range'] = range_header
    try:
        upstream = upstream_audio(track.audio_url, headers, track.cookies)
    except (OSError, ValueError, requests.RequestException):
        abort(502)
    content_type = upstream.headers.get('Content-Type', '').partition(';')[0].lower()
    audio_type = content_type.startswith('audio/') or content_type in {'application/ogg', 'application/octet-stream'}
    if track.metadata['ext'] == 'webm' and content_type == 'video/webm':
        audio_type = True
    partial_download = download and (upstream.status_code != 200 or 'Content-Range' in upstream.headers)
    if upstream.status_code not in (200, 206) or partial_download or not audio_type:
        upstream.close()
        abort(502)

    def body():
        try:
            yield from upstream.iter_content(64 * 1024)
        finally:
            upstream.close()

    response = Response(body(), upstream.status_code, mimetype=mime_types[track.metadata['ext']])
    response.call_on_close(upstream.close)
    for header in ('Content-Length', 'Content-Range', 'Accept-Ranges'):
        if header in upstream.headers:
            response.headers[header] = upstream.headers[header]
    return response


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--host', default='127.0.0.1')
    parser.add_argument('--port', type=int, default=8791)
    options = parser.parse_args()
    address = ipaddress.ip_address(options.host)
    if address.is_unspecified or address.is_global or address.is_multicast:
        parser.error('--host must be a loopback or private interface address')
    app.run(host=options.host, port=options.port, debug=False)
