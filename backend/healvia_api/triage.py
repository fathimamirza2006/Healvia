import re
from collections.abc import Sequence

_NEGATION = (
    r"(?:no|not|never|without|denies|denied|neither|nor|free of|none of|"
    r"don['’]t have|do not have|doesn['’]t have|does not have|"
    r"haven['’]t had|have not had|hasn['’]t had|have not had|"
    r"nahi|nahin|नहीं|नही|ಇಲ್ಲ|இல்லை|లేదు|नाही)"
)
_NEGATION_STOP = r"(?=\s+(?:and|but|however|although|except|with|while)\b|[,.;!?\n]|$)"
_NEGATION_SCOPE = re.compile(
    r"(?<!\w)" + _NEGATION + r"(?!\w)(?:\s+[\w'’-]+){0,7}?" + _NEGATION_STOP,
    re.I,
)
_NEGATION_SHORT = re.compile(
    r"(?<!\w)" + _NEGATION + r"(?!\w)(?:\s+[\w'’-]+){1,3}",
    re.I,
)

_URGENT_KEYWORDS = (
    "heart attack",
    "myocardial infarction",
    "cardiac arrest",
    "breathless",
    "breathlessness",
    "chest pain",
    "chest pressure",
    "chest tightness",
    "shortness of breath",
    "difficulty breathing",
    "trouble breathing",
    "cannot breathe",
    "can t breathe",
    "unable to breathe",
    "gasping for air",
    "severe bleeding",
    "bleeding heavily",
    "unconscious",
    "passed out",
    "fainting",
    "seizure",
    "stroke",
    "face drooping",
    "slurred speech",
    "one sided weakness",
    "anaphylaxis",
    "severe allergic reaction",
)

_CONSULTATION_KEYWORDS = (
    "fever",
    "vomiting",
    "diarrhea",
    "dizziness",
    "burning urination",
    "frequent urination",
    "abdominal pain",
    "stomach pain",
    "persistent cough",
    "weakness",
)


def strip_negated(text: str | None) -> str:
    text = _NEGATION_SCOPE.sub(" ", text or "")
    return _NEGATION_SHORT.sub(" ", text)


def assess_symptoms(
    symptoms: Sequence[str] | str | None,
    details: str | None = "",
    language: str = "English",
) -> dict[str, object]:
    if isinstance(symptoms, str):
        symptoms = [symptoms] if symptoms else []
    elif symptoms is None:
        symptoms = []

    cleaned_symptoms = [
        str(symptom).strip()
        for symptom in symptoms
        if str(symptom).strip()
    ]
    cleaned_details = (details or "").strip()
    combined_text = " ".join(cleaned_symptoms)
    if cleaned_details:
        combined_text += " " + strip_negated(cleaned_details.lower())
    normalized_text = re.sub(
        r"[^\w]+",
        " ",
        combined_text.lower(),
        flags=re.UNICODE,
    )

    if any(keyword in normalized_text for keyword in _URGENT_KEYWORDS):
        level = "urgent"
        urgency = "Urgent Care Required"
        message = (
            "These symptoms may indicate an emergency. Contact your local "
            "emergency service now. This is not a diagnosis."
        )
    elif any(keyword in normalized_text for keyword in _CONSULTATION_KEYWORDS):
        level = "consultation"
        urgency = "Medical Consultation Recommended"
        message = (
            "Please speak with a qualified healthcare professional about "
            "these symptoms, especially if they persist or worsen. This is "
            "not a diagnosis."
        )
    else:
        level = "uncertain"
        urgency = "Unable to Assess"
        message = (
            "This checker has a limited symptom list and cannot rule out "
            "a serious condition. If symptoms are severe, sudden, worsening, "
            "or concerning, seek urgent professional care or contact your "
            "local emergency service. This is not a diagnosis."
        )

    return {
        "success": True,
        "urgency": urgency,
        "level": level,
        "message": message,
        "language": language,
        "symptoms": cleaned_symptoms,
        "details": cleaned_details,
    }
