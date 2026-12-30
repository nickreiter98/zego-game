"""Rate limits, in memory: there is one server process."""
import threading
import time


class TooMany(Exception):
    pass


class RateLimit:
    def __init__(self, limit, seconds, clock=time.monotonic):
        self.limit, self.seconds, self.clock = limit, seconds, clock
        self._hits: dict[str, list[float]] = {}
        self._lock = threading.Lock()

    def take(self, key):
        """Counts an attempt. Raises TooMany once the limit is used up."""
        with self._lock:
            now = self.clock()
            if len(self._hits) > 10_000:  # forget those who stopped long ago
                self._hits = {k: v for k, v in self._hits.items() if now - v[-1] < self.seconds}
            recent = [t for t in self._hits.get(key, []) if now - t < self.seconds]
            if len(recent) >= self.limit:
                raise TooMany("Zu viele Versuche. Bitte warte eine Weile.")
            self._hits[key] = recent + [now]

    def give_back(self, key):
        """For an attempt that turned out to be fine."""
        with self._lock:
            if self._hits.get(key):
                self._hits[key].pop()
                if not self._hits[key]:
                    del self._hits[key]
