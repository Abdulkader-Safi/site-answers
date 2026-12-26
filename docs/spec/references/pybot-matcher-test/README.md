# PyBot matcher tests, 2026-12-26

Throwaway tests that show PyBot's approach works on Safi's content. They need a clone of https://github.com/huggingface/pybot.

    python3 run.py <pybot folder> "$PWD/content.json"
    python3 faqtest.py <pybot folder> "$PWD/faqs.json" "$PWD/rows.json"

1. `run.py`: PyBot's own `find()` with 7 hand-keyed entries about services, pricing and booking, loaded from JSON. 14 of 16 right. The two misses were words nobody had added ("zoom", "help me with").
2. `faqtest.py`: all 1,180 public FAQs from abdulkadersafi.com with keywords generated from the question text. 22 casual questions and 10 off-topic ones.
   - A, PyBot's `find()` unchanged: 16 of 22 right first, 10 of 10 off-topic refused, 36 ms each.
   - B, the same idea with rare words counting more and a check on how much of the question was covered: 20 of 22 right first, 9 of 10 refused, 3 ms each (Python).

Limits: Claude wrote both the test questions and the hand-keyed entries, after seeing the FAQs. Expect lower scores from real visitors. The real check is the held-out set in M0.
