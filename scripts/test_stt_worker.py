import io
import json
import sys
import unittest
from pathlib import Path

SERVER_DIR = Path(__file__).resolve().parents[1] / "server"
if str(SERVER_DIR) not in sys.path:
    sys.path.insert(0, str(SERVER_DIR))

import stt_worker


class SttWorkerTests(unittest.TestCase):
    def test_recovers_from_corrupt_json_and_processes_next_request(self):
        # 'AAAAAA==' -> 4 bytes (2 int16 PCM samples, even byte length)
        stdin = io.StringIO('{"malformed\n' + json.dumps({"id": "req-2", "pcm": "AAAAAA=="}) + "\n")
        stdout = io.StringIO()

        def fake_transcribe(audio_bytes):
            self.assertEqual(audio_bytes, b"\x00\x00\x00\x00")
            return "reply ok", "en"

        stt_worker.process_stream(stdin, stdout, fake_transcribe)
        lines = [json.loads(line) for line in stdout.getvalue().strip().splitlines()]
        self.assertEqual(len(lines), 2)
        self.assertIsNone(lines[0]["id"])
        self.assertIn("error", lines[0])
        self.assertEqual(lines[1]["id"], "req-2")
        self.assertEqual(lines[1]["text"], "reply ok")
        self.assertEqual(lines[1]["language"], "en")
        self.assertGreaterEqual(lines[1]["elapsedMs"], 0)

    def test_rejects_odd_pcm_byte_count_and_invalid_base64(self):
        # 'AA==' -> 1 byte (odd), '!!!' -> invalid base64
        stdin = io.StringIO(
            json.dumps({"id": "req-odd", "pcm": "AA=="})
            + "\n"
            + json.dumps({"id": "req-b64", "pcm": "!!!"})
            + "\n"
        )
        stdout = io.StringIO()

        stt_worker.process_stream(stdin, stdout, lambda _: ("ignored", "en"))
        lines = [json.loads(line) for line in stdout.getvalue().strip().splitlines()]
        self.assertEqual(lines[0]["id"], "req-odd")
        self.assertEqual(lines[0]["error"], "PCM byte count must be even")
        self.assertEqual(lines[1]["id"], "req-b64")
        self.assertIn("error", lines[1])


if __name__ == "__main__":
    unittest.main()
