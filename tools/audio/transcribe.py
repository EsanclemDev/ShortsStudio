import argparse
import json
import math
import sys


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('audio')
    args = parser.parse_args()
    from faster_whisper import WhisperModel
    model = WhisperModel('small', device='cpu', compute_type='int8')
    segments, _ = model.transcribe(args.audio, language='es', word_timestamps=True, vad_filter=True)
    words = []
    for segment in segments:
        for word in segment.words or []:
            text = word.word.strip()
            if text and math.isfinite(word.start) and math.isfinite(word.end):
                start = max(0, round(word.start * 1000))
                words.append(dict(text=text, startMs=start, endMs=max(start + 1, round(word.end * 1000))))
    if not words:
        raise RuntimeError('No speech detected')
    print(json.dumps(words, ensure_ascii=True))


if __name__ == '__main__':
    main()
