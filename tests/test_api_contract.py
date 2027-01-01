import ast
import sys
import types
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "server"))

class ApiContractTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        if "ytmusicapi" not in sys.modules:
            stub = types.ModuleType("ytmusicapi")
            stub.YTMusic = type("YTMusic", (), {})
            sys.modules["ytmusicapi"] = stub
        import main
        cls.main = main

    def test_public_search_and_browsing_routes(self):
        source = (ROOT / "server" / "main.py").read_text()
        for route in ['@app.get("/api/search")', '@app.get("/api/artist")', '@app.get("/api/album")', '@app.get("/api/playlist")']:
            self.assertIn(route, source)
        self.assertIn('client().search(q, filter=filters[kind]', source)

    def test_song_normalisation_has_video_id(self):
        song = self.main.normalise_song({"videoId": "abc123", "title": "Song", "artists": [{"name": "Artist"}], "duration": "3:20"})
        self.assertEqual(song["videoId"], "abc123")
        self.assertEqual(song["durationSeconds"], 200)
        self.assertEqual(song["artist"], "Artist")

    def test_lyrics_parser_supports_lrc_and_ttml(self):
        lrc = self.main._lrc_lines("[00:01.20]First line\n[00:03.50]Second line")
        self.assertEqual(lrc[0]["startMs"], 1200)
        self.assertEqual(lrc[1]["startMs"], 3500)
        ttml = '<tt xmlns="http://www.w3.org/ns/ttml"><body><div><p begin="00:00:01.000" end="00:00:02.000"><span begin="00:00:01.000" end="00:00:01.500">Hello </span><span begin="00:00:01.500" end="00:00:02.000">world</span></p></div></body></tt>'
        lines = self.main._ttml_lines(ttml)
        self.assertEqual(lines[0]["startMs"], 1000)
        self.assertEqual(len(lines[0]["words"]), 2)

    def test_no_google_api_key_or_user_auth_required(self):
        source = (ROOT / "server" / "main.py").read_text()
        self.assertNotIn("YOUTUBE_API_KEY", source)
        self.assertIn("YTMusic()", source)
        self.assertIn("Better Lyrics", source)
        self.assertIn("LRCLIB", source)

    def test_python_syntax(self):
        ast.parse((ROOT / "server" / "main.py").read_text())

    def test_ttml_keeps_spaces_between_words(self):
        ttml = '<tt><body><p begin="1s" end="2s"><span begin="1s" end="1.5s">Hello</span> <span begin="1.5s" end="2s">world</span></p></body></tt>'
        line = self.main._ttml_lines(ttml)[0]
        self.assertEqual((line["text"], line["startMs"], line["words"][0]["text"]), ("Hello world", 1000, "Hello "))

    def test_lrc_repeated_timestamps(self):
        lines = self.main._lrc_lines("[00:01.00][00:05.00]Chorus")
        self.assertEqual([(x["startMs"], x["text"]) for x in lines], [(1000, "Chorus"), (5000, "Chorus")])

    def test_unrelated_lyrics_are_rejected(self):
        other = [{"trackName": "Different", "artistName": "Else", "plainLyrics": "x"}]
        self.assertIsNone(self.main._best_match(other, "Song", "Artist", None))

    def test_rate_limiter_blocks_then_recovers(self):
        from guard import RateLimiter
        limiter = RateLimiter(2, window=60)
        self.assertEqual([limiter.retry_after("a", 0), limiter.retry_after("a", 1)], [0, 0])
        self.assertGreater(limiter.retry_after("a", 2), 0)
        self.assertEqual(limiter.retry_after("a", 61), 0)

    def test_cache_stores_success_only(self):
        from guard import TTLCache
        calls = []
        def lookup(x):
            calls.append(x)
            if x == "bad": raise ValueError
            return {"x": x}
        cached = TTLCache().wrap(lookup)
        cached("a"); cached("a")
        for _ in range(2):
            with self.assertRaises(ValueError): cached("bad")
        self.assertEqual(calls, ["a", "bad", "bad"])

    def test_client_ip_ignores_spoofed_entries(self):
        from guard import client_ip
        self.assertEqual(client_ip("10.0.0.1", "6.6.6.6, 1.2.3.4", 1), "1.2.3.4")
        self.assertEqual(client_ip("10.0.0.1", "6.6.6.6", 0), "10.0.0.1")

if __name__ == "__main__":
    unittest.main()
