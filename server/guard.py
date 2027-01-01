"""Small in-memory rate limiter and TTL cache. State is per process."""
from __future__ import annotations

import threading
import time
from collections import OrderedDict, deque
from functools import wraps
from typing import Any, Callable


class RateLimiter:
    def __init__(self, limit: int, window: float = 60.0, max_clients: int = 10000):
        self.limit, self.window, self.max_clients = limit, window, max_clients
        self._hits: OrderedDict[str, deque[float]] = OrderedDict()
        self._lock = threading.Lock()

    def retry_after(self, key: str, now: float | None = None) -> int:
        """Record a request. Return 0 if allowed, else seconds to wait."""
        if self.limit <= 0: return 0
        now = time.monotonic() if now is None else now
        with self._lock:
            hits = self._hits.setdefault(key, deque())
            self._hits.move_to_end(key)
            while len(self._hits) > self.max_clients: self._hits.popitem(last=False)
            while hits and now - hits[0] >= self.window: hits.popleft()
            if len(hits) >= self.limit: return int(self.window - (now - hits[0])) + 1
            hits.append(now)
            return 0


class TTLCache:
    def __init__(self, ttl: float = 600.0, size: int = 256):
        self.ttl, self.size = ttl, size
        self._data: OrderedDict[Any, tuple[float, Any]] = OrderedDict()
        self._lock = threading.Lock()

    def get(self, key: Any) -> Any:
        with self._lock:
            entry = self._data.get(key)
            if not entry or entry[0] < time.monotonic():
                self._data.pop(key, None)
                return None
            self._data.move_to_end(key)
            return entry[1]

    def put(self, key: Any, value: Any) -> Any:
        with self._lock:
            self._data[key] = (time.monotonic() + self.ttl, value)
            self._data.move_to_end(key)
            while len(self._data) > self.size: self._data.popitem(last=False)
        return value

    def wrap(self, fn: Callable) -> Callable:
        """Cache successful results only; exceptions are never stored."""
        @wraps(fn)
        def inner(*args: Any, **kwargs: Any) -> Any:
            key = (fn.__name__, args, tuple(sorted(kwargs.items())))
            found = self.get(key)
            return found if found is not None else self.put(key, fn(*args, **kwargs))
        return inner


def client_ip(peer: str, forwarded: str, hops: int) -> str:
    """Pick the visitor IP. Only the last `hops` X-Forwarded-For entries were added by trusted proxies."""
    chain = [x.strip() for x in forwarded.split(",") if x.strip()]
    return chain[-hops] if 0 < hops <= len(chain) else peer
