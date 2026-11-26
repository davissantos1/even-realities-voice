import io
import json
import os
import sys
import unittest
from pathlib import Path
from unittest.mock import MagicMock, patch

SERVER_DIR = Path(__file__).resolve().parents[1] / "server"
if str(SERVER_DIR) not in sys.path:
    sys.path.insert(0, str(SERVER_DIR))

import stt_worker


class FlushingStringIO(io.StringIO):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.flush_called = False

    def flush(self):
        super().flush()
        self.flush_called = True


class SttWorkerTests(unittest.TestCase):
    def test_emit_json_flushes_output(self):
        buf = FlushingStringIO()
        stt_worker.emit_json(buf, {"hello": "world"})
        self.assertTrue(buf.flush_called)
        self.assertEqual(json.loads(buf.getvalue().strip()), {"hello": "world"})

    def test_recovers_from_corrupt_json_and_processes_next_request(self):
        # 'AAAAAA==' -> 4 bytes (2 int16 PCM samples, even byte length)
        stdin = io.StringIO('{"malformed\n' + json.dumps({"id": "req-2", "pcm": "AAAAAA=="}) + "\n")
        stdout = FlushingStringIO()

        def fake_transcribe(audio_bytes):
            self.assertEqual(audio_bytes, b"\x00\x00\x00\x00")
            return "reply ok", "en"

        # 101.0 - 100.0 = 1.0s -> 1.0 * 1000 = 1000ms. Mutant 1001 yields 1001ms.
        with patch("time.monotonic", side_effect=[100.0, 100.0, 101.0]):
            stt_worker.process_stream(stdin, stdout, fake_transcribe)

        lines = [json.loads(line) for line in stdout.getvalue().strip().splitlines()]
        self.assertEqual(len(lines), 2)
        self.assertIsNone(lines[0]["id"])
        self.assertIn("error", lines[0])
        self.assertEqual(lines[1]["id"], "req-2")
        self.assertEqual(lines[1]["text"], "reply ok")
        self.assertEqual(lines[1]["language"], "en")
        self.assertEqual(lines[1]["elapsedMs"], 1000)

    def test_rejects_odd_pcm_byte_count_and_invalid_base64_and_whitespace_padding(self):
        # 'AA==' -> 1 byte (odd), '!!!' -> invalid base64, 'AAAA AA==' -> invalid under validate=True
        stdin = io.StringIO(
            json.dumps({"id": "req-odd", "pcm": "AA=="})
            + "\n"
            + json.dumps({"id": "req-b64", "pcm": "!!!"})
            + "\n"
            + json.dumps({"id": "req-spaces", "pcm": "AAAA AA=="})
            + "\n"
        )
        stdout = FlushingStringIO()

        stt_worker.process_stream(stdin, stdout, lambda _: ("ignored", "en"))
        lines = [json.loads(line) for line in stdout.getvalue().strip().splitlines()]
        self.assertEqual(lines[0]["id"], "req-odd")
        self.assertEqual(lines[0]["error"], "PCM byte count must be even")
        self.assertEqual(lines[1]["id"], "req-b64")
        self.assertIn("error", lines[1])
        self.assertEqual(lines[2]["id"], "req-spaces")
        self.assertIn("error", lines[2])

    def test_transcribe_exception_handled_gracefully(self):
        stdin = io.StringIO(json.dumps({"id": "req-err", "pcm": "AAAAAA=="}) + "\n")
        stdout = FlushingStringIO()

        def blow_up(_):
            raise RuntimeError("transcription engine failed")

        stt_worker.process_stream(stdin, stdout, blow_up)
        lines = [json.loads(line) for line in stdout.getvalue().strip().splitlines()]
        self.assertEqual(len(lines), 1)
        self.assertEqual(lines[0]["id"], "req-err")
        self.assertEqual(lines[0]["error"], "transcription engine failed")

    def test_main_startup_missing_whisper_reports_json_and_raises(self):
        with patch.object(stt_worker, "WhisperModel", None):
            out = FlushingStringIO()
            with patch("sys.stdout", out):
                with self.assertRaises(RuntimeError) as ctx:
                    stt_worker.main()
            self.assertIn("Could not load local STT model", str(ctx.exception))
            parsed = json.loads(out.getvalue().strip())
            self.assertEqual(parsed["id"], 0)

    def test_main_startup_missing_numpy_reports_json_and_raises(self):
        with patch.object(stt_worker, "np", None):
            out = FlushingStringIO()
            with patch("sys.stdout", out):
                with self.assertRaises(RuntimeError) as ctx:
                    stt_worker.main()
            self.assertIn("Could not load local STT model", str(ctx.exception))
            parsed = json.loads(out.getvalue().strip())
            self.assertEqual(parsed["id"], 0)

    def test_main_startup_whisper_init_exception(self):
        mock_whisper_cls = MagicMock(side_effect=ValueError("download failed"))
        with patch.object(stt_worker, "WhisperModel", mock_whisper_cls):
            out = FlushingStringIO()
            with patch("sys.stdout", out):
                with self.assertRaises(ValueError):
                    stt_worker.main()
            parsed = json.loads(out.getvalue().strip())
            self.assertEqual(parsed["id"], 0)
            self.assertIn("download failed", parsed["error"])

    def test_main_success_flow_and_transcribe_closure(self):
        mock_whisper_cls = MagicMock()
        mock_model = MagicMock()
        mock_whisper_cls.return_value = mock_model

        seg1 = MagicMock()
        seg1.text = " hello "
        seg2 = MagicMock()
        seg2.text = " world "
        mock_info = MagicMock()
        mock_info.language = "fr"
        mock_model.transcribe.return_value = ([seg1, seg2], mock_info)

        fake_stdin = io.StringIO(json.dumps({"id": "main-1", "pcm": "AEAAQA=="}) + "\n")
        fake_stdout = FlushingStringIO()

        with patch.dict(os.environ, {"STT_MODEL": "tiny"}):
            with patch.object(stt_worker, "WhisperModel", mock_whisper_cls):
                with patch("sys.stdin", fake_stdin), patch("sys.stdout", fake_stdout):
                    stt_worker.main()

        # Verify WhisperModel constructor arguments
        mock_whisper_cls.assert_called_once()
        args, kwargs = mock_whisper_cls.call_args
        self.assertEqual(args[0], "tiny")
        self.assertEqual(kwargs["device"], "cpu")
        self.assertEqual(kwargs["compute_type"], "int8")
        self.assertEqual(kwargs["cpu_threads"], 4)
        self.assertEqual(kwargs["num_workers"], 1)

        # Verify transcribe kwargs and audio normalization
        mock_model.transcribe.assert_called_once()
        t_args, t_kwargs = mock_model.transcribe.call_args
        audio_arg = t_args[0]
        self.assertAlmostEqual(float(audio_arg[0]), 0.5, places=3)
        self.assertEqual(t_kwargs["beam_size"], 1)
        self.assertIs(t_kwargs["vad_filter"], True)

        lines = [json.loads(line) for line in fake_stdout.getvalue().strip().splitlines()]
        self.assertEqual(lines[0], {"ready": True})
        self.assertEqual(lines[1]["id"], "main-1")
        self.assertEqual(lines[1]["text"], "hello world")
        self.assertEqual(lines[1]["language"], "fr")


if __name__ == "__main__":
    unittest.main()
