import math
import re
from collections import Counter, defaultdict

_TOKEN_PATTERN = re.compile(r"[^\W_]+", flags=re.UNICODE)
_TRAINING_EXAMPLES = (
    ("fever cough runny nose", "demo_group_1"),
    ("sneezing cough sore throat", "demo_group_1"),
    ("runny nose congestion cough", "demo_group_1"),
    ("stomach pain nausea vomiting", "demo_group_2"),
    ("nausea stomach cramps diarrhea", "demo_group_2"),
    ("vomiting stomach ache nausea", "demo_group_2"),
    ("headache dizziness tiredness", "demo_group_3"),
    ("dizzy headache weakness", "demo_group_3"),
    ("tired body aches headache", "demo_group_3"),
)


class ToyNaiveBayes:
    """Small supervised text-classification example for software demos only."""

    def __init__(self, examples: tuple[tuple[str, str], ...]) -> None:
        self._document_counts: Counter[str] = Counter()
        self._token_counts: dict[str, Counter[str]] = defaultdict(Counter)
        self._token_totals: Counter[str] = Counter()
        self._vocabulary: set[str] = set()

        for text, label in examples:
            tokens = self._tokenize(text)
            self._document_counts[label] += 1
            self._token_counts[label].update(tokens)
            self._token_totals[label] += len(tokens)
            self._vocabulary.update(tokens)

    @staticmethod
    def _tokenize(text: str) -> list[str]:
        return [token.casefold() for token in _TOKEN_PATTERN.findall(text)]

    def predict(self, text: str) -> dict[str, object]:
        tokens = self._tokenize(text)
        if not tokens:
            raise ValueError("Enter text containing at least one word.")

        total_documents = sum(self._document_counts.values())
        vocabulary_size = len(self._vocabulary)
        log_scores: dict[str, float] = {}
        for label, document_count in self._document_counts.items():
            score = math.log(document_count / total_documents)
            denominator = self._token_totals[label] + vocabulary_size
            for token in tokens:
                token_count = self._token_counts[label][token]
                score += math.log((token_count + 1) / denominator)
            log_scores[label] = score

        max_score = max(log_scores.values())
        exponentials = {
            label: math.exp(score - max_score)
            for label, score in log_scores.items()
        }
        normalization = sum(exponentials.values())
        scores = [
            {"label": label, "score": round(value / normalization, 4)}
            for label, value in sorted(
                exponentials.items(),
                key=lambda item: (-item[1], item[0]),
            )
        ]
        return {
            "success": True,
            "demo_only": True,
            "model": "toy_multinomial_naive_bayes",
            "prediction": scores[0]["label"],
            "class_scores": scores,
            "training_examples": sum(self._document_counts.values()),
            "disclaimer": (
                "This is an educational classifier trained on tiny synthetic "
                "examples. Its labels and scores have no medical meaning. "
                "Do not use this output for triage or care decisions."
            ),
        }


_DEMO_MODEL = ToyNaiveBayes(_TRAINING_EXAMPLES)


def predict_demo_text(text: str) -> dict[str, object]:
    return _DEMO_MODEL.predict(text)
