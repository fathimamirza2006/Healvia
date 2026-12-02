import re
import unicodedata
from collections.abc import Sequence

_NEGATION = (
    r"(?:no|not|never|without|denies|denied|neither|nor|free of|none of|"
    r"don['’]t have|do not have|doesn['’]t have|does not have|"
    r"haven['’]t had|have not had|hasn['’]t had|have not had|nahi|nahin)"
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

_URGENT_SYMPTOMS = {
    "breathing difficulty",
    "chest pain",
    "heart attack",
    "loss of consciousness",
    "seizure",
    "severe allergic reaction",
    "severe bleeding",
    "stroke warning signs",
}

_LOW_URGENCY_SYMPTOMS = {
    "headache",
    "runny nose",
    "sore throat",
    "cough",
    "cold",
    "body pain",
    "fatigue",
    "nausea",
    "back pain",
    "joint pain",
    "muscle pain",
    "loss of appetite",
    "chills",
    "skin rash",
    "itching",
    "constipation",
    "sneezing",
    "body aches",
}

_CONSULTATION_SYMPTOMS = {
    "fever",
    "vomiting",
    "diarrhea",
    "dizziness",
    "urinary discomfort",
    "frequent urination",
    "abdominal pain",
    "persistent cough",
    "weakness",
    "eye pain",
    "ear pain",
    "tooth pain",
}

_LOW_URGENCY_ESCALATION_TERMS = (
    "severe", "sudden", "worsening", "worse", "intense", "unbearable",
    "गंभीर", "अचानक", "बढ़ता", "बढ़ रही",
    "ತೀವ್ರ", "ಹಠಾತ್", "ಹೆಚ್ಚಾಗು",
    "तीव्र", "अचानक", "वाढत",
    "கடுமையான", "திடீர்", "மோசம",
    "తీవ్రమైన", "అకస్మాత్తుగా", "పెరుగ",
)

_SYMPTOM_ALIASES = {
    "breathing difficulty": (
        "shortness of breath",
        "difficulty breathing",
        "trouble breathing",
        "cannot breathe",
        "can't breathe",
        "cant breathe",
        "can t breathe",
        "unable to breathe",
        "gasping for air",
        "breathlessness",
        "breathless",
        "hard to breathe",
        "struggling to breathe",
        "सांस लेने में तकलीफ",
        "सांस लेने में कठिनाई",
        "सांस फूलना",
        "ಉಸಿರಾಟದ ತೊಂದರೆ",
        "ಉಸಿರಾಡಲು ಕಷ್ಟ",
        "श्वास घेण्यास त्रास",
        "श्वास घेण्यास अडचण",
        "धाप लागणे",
        "மூச்சு விடுவதில் சிரமம்",
        "மூச்சுத்திணறல்",
        "శ్వాస తీసుకోవడంలో ఇబ్బంది",
        "ఊపిరి ఆడకపోవడం",
    ),
    "chest pain": (
        "chest pain",
        "chest pressure",
        "chest tightness",
        "pressure in my chest",
        "tightness in my chest",
        "सीने में दर्द",
        "छाती में दर्द",
        "ಎದೆ ನೋವು",
        "ಎದೆಯಲ್ಲಿ ನೋವು",
        "छातीत दुखणे",
        "छातीत दाब",
        "நெஞ்சு வலி",
        "மார்பு வலி",
        "ఛాతి నొప్పి",
    ),
    "heart attack": (
        "heart attack",
        "heart attacka",
        "myocardial infarction",
        "cardiac arrest",
        "दिल का दौरा",
        "हृदयाघात",
        "ಹೃದಯಾಘಾತ",
        "हृदयविकाराचा झटका",
        "மாரடைப்பு",
        "గుండెపోటు",
    ),
    "severe bleeding": (
        "severe bleeding",
        "bleeding heavily",
        "heavy bleeding",
        "uncontrolled bleeding",
        "बहुत खून बहना",
        "गंभीर रक्तस्राव",
        "ಹೆಚ್ಚು ರಕ್ತಸ್ರಾವ",
        "तीव्र रक्तस्राव",
        "खूप रक्तस्त्राव",
        "அதிக இரத்தப்போக்கு",
        "తీవ్రమైన రక్తస్రావం",
    ),
    "loss of consciousness": (
        "unconscious",
        "passed out",
        "fainted",
        "fainting",
        "loss of consciousness",
        "not waking up",
        "बेहोश",
        "होश खोना",
        "ಪ್ರಜ್ಞೆ ತಪ್ಪುವುದು",
        "ಪ್ರಜ್ಞಾಹೀನ",
        "बेशुद्ध",
        "शुद्ध हरपणे",
        "நினைவிழப்பு",
        "స్పృహ కోల్పోవడం",
        "అపస్మారక స్థితి",
    ),
    "seizure": (
        "seizure",
        "convulsion",
        "convulsions",
        "दौरा",
        "मिर्गी का दौरा",
        "ಸೆಳೆತ",
        "झटका",
        "आकडी",
        "வலிப்பு",
        "మూర్ఛ",
    ),
    "stroke warning signs": (
        "stroke",
        "face drooping",
        "facial droop",
        "slurred speech",
        "one sided weakness",
        "weakness on one side",
        "लकवा",
        "चेहरा टेढ़ा",
        "बोलने में कठिनाई",
        "शरीर के एक तरफ कमजोरी",
        "ಪಾರ್ಶ್ವವಾಯು",
        "ಮುಖ ವಕ್ರವಾಗುವುದು",
        "ಮಾತು ತೊದಲುವುದು",
        "ದೇಹದ ಒಂದು ಬದಿಯಲ್ಲಿ ದುರ್ಬಲತೆ",
        "पक्षाघात",
        "चेहरा वाकडा",
        "बोलण्यात अडचण",
        "உடலின் ஒரு பக்க பலவீனம்",
        "முகம் சாய்வு",
        "பேச்சு குழறல்",
        "పక్షవాతం",
        "ముఖం వంగిపోవడం",
        "మాట తడబడటం",
        "శరీరంలో ఒకవైపు బలహీనత",
    ),
    "severe allergic reaction": (
        "anaphylaxis",
        "severe allergic reaction",
        "throat closing",
        "swelling of tongue",
        "गंभीर एलर्जी",
        "गला बंद होना",
        "जीभ में सूजन",
        "ತೀವ್ರ ಅಲರ್ಜಿ",
        "ಗಂಟಲು ಮುಚ್ಚಿಕೊಳ್ಳುವುದು",
        "ನಾಲಿಗೆ ಊತ",
        "तीव्र अॅलर्जी",
        "घसा बंद होणे",
        "जीभ सुजणे",
        "கடுமையான ஒவ்வாமை",
        "தொண்டை அடைப்பு",
        "நாக்கு வீக்கம்",
        "తీవ్రమైన అలెర్జీ",
        "గొంతు మూసుకుపోవడం",
        "నాలుక వాపు",
    ),
    "fever": (
        "fever",
        "feverish",
        "high temperature",
        "बुखार",
        "ज्वर",
        "ताप",
        "ಜ್ವರ",
        "காய்ச்சல்",
        "జ్వరం",
    ),
    "vomiting": (
        "vomiting",
        "throwing up",
        "उल्टी",
        "ವಾಂತಿ",
        "उलटी",
        "வாந்தி",
        "వాంతులు",
    ),
    "diarrhea": (
        "diarrhea",
        "diarrhoea",
        "दस्त",
        "अतिसार",
        "ಭೇದಿ",
        "जुलाब",
        "வயிற்றுப்போக்கு",
        "విరేచనాలు",
    ),
    "dizziness": (
        "dizziness",
        "dizzy",
        "lightheaded",
        "चक्कर",
        "ತಲೆಸುತ್ತು",
        "चक्कर येणे",
        "தலைச்சுற்றல்",
        "తల తిరగడం",
    ),
    "urinary discomfort": (
        "burning urination",
        "painful urination",
        "burning when urinating",
        "पेशाब में जलन",
        "ಮೂತ್ರ ವಿಸರ್ಜನೆ ವೇಳೆ ಉರಿ",
        "लघवी करताना जळजळ",
        "சிறுநீர் கழிக்கும்போது எரிச்சல்",
        "మూత్ర విసర్జనలో మంట",
    ),
    "frequent urination": (
        "frequent urination",
        "urinating frequently",
        "बार बार पेशाब",
        "ಆಗಾಗ ಮೂತ್ರ ವಿಸರ್ಜನೆ",
        "वारंवार लघवी",
        "அடிக்கடி சிறுநீர்",
        "తరచుగా మూత్ర విసర్జన",
    ),
    "abdominal pain": (
        "abdominal pain",
        "stomach pain",
        "belly pain",
        "पेट दर्द",
        "ಹೊಟ್ಟೆ ನೋವು",
        "पोटदुखी",
        "வயிற்று வலி",
        "కడుపు నొప్పి",
    ),
    "persistent cough": (
        "persistent cough",
        "cough that won't go away",
        "लगातार खांसी",
        "ನಿರಂತರ ಕೆಮ್ಮು",
        "सतत खोकला",
        "தொடர்ச்சியான இருமல்",
        "నిరంతర దగ్గు",
    ),
    "weakness": (
        "weakness",
        "feeling weak",
        "very weak",
        "कमजोरी",
        "ದೌರ್ಬಲ್ಯ",
        "अशक्तपणा",
        "பலவீனம்",
        "బలహీనత",
    ),
    "headache": (
        "headache",
        "head pain",
        "सरदर्द",
        "सिरदर्द",
        "ತಲೆನೋವು",
        "डोकेदुखी",
        "தலைவலி",
        "తలనొప్పి",
    ),
    "runny nose": (
        "runny nose",
        "nasal congestion",
        "नाक बहना",
        "नाक बंद",
        "ಮೂಗು ಸೋರುವುದು",
        "नाक वाहणे",
        "மூக்கு ஒழுகுதல்",
        "மூக்கடைப்பு",
        "ముక్కు కారడం",
        "ముక్కు దిబ్బడ",
    ),
    "sore throat": (
        "sore throat",
        "throat pain",
        "गले में खराश",
        "गले में दर्द",
        "ಗಂಟಲು ನೋವು",
        "घसा दुखणे",
        "தொண்டை வலி",
        "గొంతు నొప్పి",
    ),
    "body aches": (
        "body aches",
        "body ache",
        "mild body pain",
        "शरीर में हल्का दर्द",
        "ದೇಹದ ಸಣ್ಣ ನೋವು",
        "सौम्य अंगदुखी",
        "லேசான உடல் வலி",
        "శరీర నొప్పులు",
    ),
    "cough": (
        "cough",
        "खांसी",
        "ಕೆಮ್ಮು",
        "खोकला",
        "దగ్గు",
        "இருமல்",
    ),
    "cold": (
        "cold",
        "common cold",
        "सर्दी",
        "जुकाम",
        "ಜಲದೋಷ",
        "सर्दी-जुकाम",
        "జలుబు",
        "சளி",
    ),
    "body pain": (
        "body pain",
        "body ache",
        "शरीर में दर्द",
        "ದೇಹದ ನೋವು",
        "अंगदुखी",
        "शरीरात दुखणे",
        "உடல் வலி",
        "శరీర నొప్పి",
    ),
    "fatigue": (
        "fatigue",
        "tiredness",
        "feeling tired",
        "थकान",
        "ದಣಿವು",
        "थकवा",
        "சோர்வு",
        "అలసట",
    ),
    "nausea": (
        "nausea",
        "nauseous",
        "feeling sick",
        "जी मिचलाना",
        "मतली",
        "ವಾಕರಿಕೆ",
        "मळमळ",
        "குமட்டல்",
        "వికారం",
    ),
    "back pain": (
        "back pain",
        "backache",
        "कमर दर्द",
        "पीठ दर्द",
        "ಬೆನ್ನು ನೋವು",
        "पाठदुखी",
        "முதுகுவலி",
        "వెన్నునొప్పి",
    ),
    "joint pain": (
        "joint pain",
        "जोड़ों में दर्द",
        "ಸಂಧಿ ನೋವು",
        "सांधेदुखी",
        "மூட்டு வலி",
        "కీళ్ల నొప్పి",
    ),
    "muscle pain": (
        "muscle pain",
        "muscle ache",
        "मांसपेशियों में दर्द",
        "ಸ್ನಾಯು ನೋವು",
        "स्नायू दुखणे",
        "தசை வலி",
        "కండరాల నొప్పి",
    ),
    "loss of appetite": (
        "loss of appetite",
        "no appetite",
        "भूख न लगना",
        "ಹಸಿವಿಲ್ಲದಿರುವುದು",
        "भूक न लागणे",
        "பசியின்மை",
        "ఆకలి లేకపోవడం",
    ),
    "chills": (
        "chills",
        "shivering",
        "ठंड लगना",
        "ಚಳಿ",
        "थंडी वाजणे",
        "குளிர்ச்சியுடன் நடுக்கம்",
        "చలి",
    ),
    "skin rash": (
        "skin rash",
        "rash",
        "त्वचा पर दाने",
        "ಚರ್ಮದ ಮೇಲೆ ದದ್ದು",
        "त्वचेवर पुरळ",
        "தோலில் தடிப்பு",
        "చర్మంపై దద్దుర్లు",
    ),
    "itching": (
        "itching",
        "itchy skin",
        "खुजली",
        "ತುರಿಕೆ",
        "खाज",
        "அரிப்பு",
        "దురద",
    ),
    "eye pain": (
        "eye pain",
        "आंखों में दर्द",
        "ಕಣ್ಣಿನ ನೋವು",
        "डोळ्यात दुखणे",
        "கண் வலி",
        "కంటి నొప్పి",
    ),
    "ear pain": (
        "ear pain",
        "कान में दर्द",
        "ಕಿವಿಯ ನೋವು",
        "कान दुखणे",
        "காது வலி",
        "చెవి నొప్పి",
    ),
    "tooth pain": (
        "tooth pain",
        "toothache",
        "दांत में दर्द",
        "ಹಲ್ಲಿನ ನೋವು",
        "दात दुखणे",
        "பல் வலி",
        "పంటి నొప్పి",
    ),
    "constipation": (
        "constipation",
        "कब्ज",
        "ಮಲಬದ್ಧತೆ",
        "बद्धकोष्ठता",
        "மலச்சிக்கல்",
        "మలబద్ధకం",
    ),
    "sneezing": (
        "sneezing",
        "sneeze",
        "छींक",
        "ಸೀನು",
        "शिंक",
        "தும்மல்",
        "తుమ్ము",
    ),
}

_LOCAL_NEGATIONS = (
    "no",
    "not",
    "never",
    "without",
    "absent",
    "नहीं",
    "नही",
    "नाही",
    "ಇಲ್ಲ",
    "ಇಲ್ಲದೆ",
    "இல்லை",
    "இல்லாமல்",
    "లేదు",
    "లేకుండా",
)

_URGENCY_TEXT = {
    "English": {
        "low": (
            "No Urgent Care Required",
            "This demo prototype placed the recognized symptoms in its low-urgency "
            "group. This is not a diagnosis or a guarantee that urgent care is "
            "unnecessary. Seek medical care if symptoms are severe, sudden, "
            "worsening, or concerning.",
        ),
        "urgent": (
            "Urgent Care Required",
            "These symptoms may indicate an emergency. Contact your local "
            "emergency service now. This is not a diagnosis.",
        ),
        "consultation": (
            "Medical Consultation Recommended",
            "Please speak with a qualified healthcare professional about "
            "these symptoms, especially if they persist or worsen. This is "
            "not a diagnosis.",
        ),
        "uncertain": (
            "Unable to Assess",
            "This checker has a limited symptom list and cannot rule out "
            "a serious condition. If symptoms are severe, sudden, worsening, "
            "or concerning, seek urgent professional care or contact your "
            "local emergency service. This is not a diagnosis.",
        ),
    },
    "Hindi": {
        "low": (
            "अभी तत्काल चिकित्सा सहायता आवश्यक नहीं दिखती",
            "इस डेमो प्रोटोटाइप ने पहचाने गए लक्षणों को कम तात्कालिकता वाले समूह "
            "में रखा है। यह निदान या गारंटी नहीं है। लक्षण गंभीर, "
            "अचानक, बढ़ते हुए या चिंताजनक हों तो चिकित्सा सहायता लें।",
        ),
        "urgent": (
            "तत्काल चिकित्सा सहायता आवश्यक",
            "ये लक्षण आपात स्थिति का संकेत हो सकते हैं। अभी स्थानीय आपातकालीन "
            "सेवा से संपर्क करें। यह निदान नहीं है।",
        ),
        "consultation": (
            "चिकित्सकीय परामर्श की सलाह",
            "इन लक्षणों के बारे में योग्य स्वास्थ्य पेशेवर से बात करें, "
            "विशेषकर यदि वे बने रहें या बढ़ें। यह निदान नहीं है।",
        ),
        "uncertain": (
            "आकलन संभव नहीं",
            "यह सीमित लक्षण सूची गंभीर स्थिति को नकार नहीं सकती। लक्षण गंभीर, "
            "अचानक, बढ़ते हुए या चिंताजनक हों तो तुरंत स्वास्थ्य पेशेवर या "
            "स्थानीय आपातकालीन सेवा से संपर्क करें। यह निदान नहीं है।",
        ),
    },
    "Kannada": {
        "low": (
            "ಈಗ ತುರ್ತು ಚಿಕಿತ್ಸೆ ಅಗತ್ಯವಿರುವಂತೆ ಕಾಣುವುದಿಲ್ಲ",
            "ಈ ಡೆಮೋ ಪ್ರೋಟೋಟೈಪ್ ಗುರುತಿಸಿದ ಲಕ್ಷಣಗಳನ್ನು ಕಡಿಮೆ ತುರ್ತು ಗುಂಪಿನಲ್ಲಿ "
            "ವರ್ಗೀಕರಿಸಿದೆ. ಇದು ರೋಗನಿರ್ಣಯ ಅಥವಾ ಖಾತರಿ ಅಲ್ಲ. ಲಕ್ಷಣಗಳು "
            "ತೀವ್ರವಾಗಿದ್ದರೆ, ಹಠಾತ್ ಬಂದರೆ ಅಥವಾ ಹೆಚ್ಚಾದರೆ ವೈದ್ಯಕೀಯ ನೆರವು ಪಡೆಯಿರಿ.",
        ),
        "urgent": (
            "ತುರ್ತು ವೈದ್ಯಕೀಯ ನೆರವು ಅಗತ್ಯ",
            "ಈ ಲಕ್ಷಣಗಳು ತುರ್ತು ಪರಿಸ್ಥಿತಿಯನ್ನು ಸೂಚಿಸಬಹುದು. ಈಗಲೇ ಸ್ಥಳೀಯ "
            "ತುರ್ತು ಸೇವೆಯನ್ನು ಸಂಪರ್ಕಿಸಿ. ಇದು ರೋಗನಿರ್ಣಯವಲ್ಲ.",
        ),
        "consultation": (
            "ವೈದ್ಯಕೀಯ ಸಮಾಲೋಚನೆ ಶಿಫಾರಸು",
            "ಈ ಲಕ್ಷಣಗಳ ಬಗ್ಗೆ ಅರ್ಹ ಆರೋಗ್ಯ ವೃತ್ತಿಪರರೊಂದಿಗೆ ಮಾತನಾಡಿ, ವಿಶೇಷವಾಗಿ "
            "ಅವು ಮುಂದುವರಿದರೆ ಅಥವಾ ಹೆಚ್ಚಾದರೆ. ಇದು ರೋಗನಿರ್ಣಯವಲ್ಲ.",
        ),
        "uncertain": (
            "ಮೌಲ್ಯಮಾಪನ ಮಾಡಲು ಸಾಧ್ಯವಿಲ್ಲ",
            "ಈ ಸೀಮಿತ ಲಕ್ಷಣಗಳ ಪಟ್ಟಿಯಿಂದ ಗಂಭೀರ ಸ್ಥಿತಿಯನ್ನು ತಳ್ಳಿಹಾಕಲು ಸಾಧ್ಯವಿಲ್ಲ. "
            "ಲಕ್ಷಣಗಳು ತೀವ್ರವಾಗಿದ್ದರೆ, ಹಠಾತ್ ಬಂದರೆ ಅಥವಾ ಹೆಚ್ಚಾದರೆ ತಕ್ಷಣ "
            "ಆರೋಗ್ಯ ವೃತ್ತಿಪರರನ್ನು ಅಥವಾ ಸ್ಥಳೀಯ ತುರ್ತು ಸೇವೆಯನ್ನು ಸಂಪರ್ಕಿಸಿ. "
            "ಇದು ರೋಗನಿರ್ಣಯವಲ್ಲ.",
        ),
    },
    "Marathi": {
        "low": (
            "सध्या तातडीच्या उपचारांची गरज दिसत नाही",
            "या डेमो प्रोटोटाइपने ओळखलेली लक्षणे कमी तातडीच्या गटात ठेवली आहेत. "
            "हे निदान किंवा हमी नाही. लक्षणे तीव्र, अचानक, वाढणारी "
            "किंवा चिंताजनक असल्यास वैद्यकीय मदत घ्या.",
        ),
        "urgent": (
            "तातडीची वैद्यकीय मदत आवश्यक",
            "ही लक्षणे आपत्कालीन स्थितीचे संकेत असू शकतात. आत्ताच स्थानिक "
            "आपत्कालीन सेवेशी संपर्क साधा. हे निदान नाही.",
        ),
        "consultation": (
            "वैद्यकीय सल्ला घेण्याची शिफारस",
            "या लक्षणांबद्दल पात्र आरोग्यतज्ज्ञांशी बोला, विशेषतः ती टिकून "
            "राहिल्यास किंवा वाढल्यास. हे निदान नाही.",
        ),
        "uncertain": (
            "मूल्यांकन करता येत नाही",
            "या मर्यादित लक्षणांच्या यादीमुळे गंभीर स्थिती नाकारता येत नाही. "
            "लक्षणे तीव्र, अचानक किंवा वाढत असल्यास तातडीने आरोग्यतज्ज्ञांशी "
            "किंवा स्थानिक आपत्कालीन सेवेशी संपर्क साधा. हे निदान नाही.",
        ),
    },
    "Tamil": {
        "low": (
            "இப்போது அவசர சிகிச்சை தேவைப்படுவதாகத் தெரியவில்லை",
            "இந்த டெமோ முன்மாதிரி அடையாளம் கண்ட அறிகுறிகளை குறைந்த அவசரத்தன்மை "
            "கொண்டதாக வகைப்படுத்தியுள்ளது. இது நோயறிதலோ உத்தரவாதமோ அல்ல. "
            "அறிகுறிகள் கடுமையாகவோ திடீரெனவோ மோசமடைந்தாலோ "
            "மருத்துவ உதவியை நாடுங்கள்.",
        ),
        "urgent": (
            "அவசர மருத்துவ உதவி தேவை",
            "இந்த அறிகுறிகள் அவசரநிலையைக் குறிக்கலாம். உடனே உள்ளூர் அவசர "
            "சேவையைத் தொடர்புகொள்ளுங்கள். இது நோயறிதல் அல்ல.",
        ),
        "consultation": (
            "மருத்துவ ஆலோசனை பரிந்துரைக்கப்படுகிறது",
            "இந்த அறிகுறிகள் தொடர்ந்தாலோ மோசமடைந்தாலோ தகுதியான சுகாதார "
            "நிபுணரிடம் பேசுங்கள். இது நோயறிதல் அல்ல.",
        ),
        "uncertain": (
            "மதிப்பிட முடியவில்லை",
            "இந்த வரையறுக்கப்பட்ட அறிகுறிப் பட்டியலால் கடுமையான நிலையை "
            "நிராகரிக்க முடியாது. அறிகுறிகள் கடுமையாகவோ திடீரெனவோ "
            "மோசமடைந்தாலோ உடனே சுகாதார நிபுணர் அல்லது உள்ளூர் அவசர "
            "சேவையைத் தொடர்புகொள்ளுங்கள். இது நோயறிதல் அல்ல.",
        ),
    },
    "Telugu": {
        "low": (
            "ప్రస్తుతం అత్యవసర చికిత్స అవసరంగా కనిపించడం లేదు",
            "ఈ డెమో ప్రోటోటైప్ గుర్తించిన లక్షణాలను తక్కువ అత్యవసర వర్గంలో ఉంచింది. "
            "ఇది వ్యాధి నిర్ధారణ లేదా హామీ కాదు. లక్షణాలు "
            "తీవ్రంగా, అకస్మాత్తుగా లేదా ఎక్కువవుతున్నట్లయితే వైద్య సహాయం పొందండి.",
        ),
        "urgent": (
            "అత్యవసర వైద్య సహాయం అవసరం",
            "ఈ లక్షణాలు అత్యవసర పరిస్థితిని సూచించవచ్చు. వెంటనే స్థానిక "
            "అత్యవసర సేవను సంప్రదించండి. ఇది వ్యాధి నిర్ధారణ కాదు.",
        ),
        "consultation": (
            "వైద్య సంప్రదింపు సిఫార్సు",
            "ఈ లక్షణాల గురించి అర్హత కలిగిన ఆరోగ్య నిపుణుడితో మాట్లాడండి, "
            "ముఖ్యంగా అవి కొనసాగితే లేదా పెరిగితే. ఇది వ్యాధి నిర్ధారణ కాదు.",
        ),
        "uncertain": (
            "అంచనా వేయలేము",
            "ఈ పరిమిత లక్షణాల జాబితా తీవ్రమైన పరిస్థితిని తోసిపుచ్చలేదు. "
            "లక్షణాలు తీవ్రంగా, అకస్మాత్తుగా లేదా ఎక్కువవుతున్నట్లయితే వెంటనే "
            "ఆరోగ్య నిపుణుడిని లేదా స్థానిక అత్యవసర సేవను సంప్రదించండి. "
            "ఇది వ్యాధి నిర్ధారణ కాదు.",
        ),
    },
}

_SYMPTOM_LABELS = {
    "Hindi": {
        "breathing difficulty": "सांस लेने में कठिनाई",
        "chest pain": "सीने में दर्द",
        "heart attack": "दिल का दौरा",
        "severe bleeding": "गंभीर रक्तस्राव",
        "loss of consciousness": "बेहोशी",
        "seizure": "दौरा",
        "stroke warning signs": "स्ट्रोक के चेतावनी संकेत",
        "severe allergic reaction": "गंभीर एलर्जी प्रतिक्रिया",
        "fever": "बुखार",
        "vomiting": "उल्टी",
        "diarrhea": "दस्त",
        "dizziness": "चक्कर",
        "urinary discomfort": "पेशाब में जलन",
        "frequent urination": "बार-बार पेशाब",
        "abdominal pain": "पेट दर्द",
        "persistent cough": "लगातार खांसी",
        "weakness": "कमजोरी",
        "headache": "सिरदर्द",
        "runny nose": "नाक बहना",
        "sore throat": "गले में खराश",
        "body aches": "शरीर में दर्द",
        "cough": "खांसी",
        "cold": "सर्दी",
        "body pain": "शरीर में दर्द",
        "fatigue": "थकान",
        "nausea": "जी मिचलाना",
        "back pain": "कमर दर्द",
        "joint pain": "जोड़ों में दर्द",
        "muscle pain": "मांसपेशियों में दर्द",
        "loss of appetite": "भूख न लगना",
        "chills": "ठंड लगना",
        "skin rash": "त्वचा पर दाने",
        "itching": "खुजली",
        "eye pain": "आंखों में दर्द",
        "ear pain": "कान में दर्द",
        "tooth pain": "दांत में दर्द",
        "constipation": "कब्ज",
        "sneezing": "छींक",
    },
    "Kannada": {
        "breathing difficulty": "ಉಸಿರಾಟದ ತೊಂದರೆ",
        "chest pain": "ಎದೆ ನೋವು",
        "heart attack": "ಹೃದಯಾಘಾತ",
        "severe bleeding": "ತೀವ್ರ ರಕ್ತಸ್ರಾವ",
        "loss of consciousness": "ಪ್ರಜ್ಞೆ ತಪ್ಪುವುದು",
        "seizure": "ಸೆಳೆತ",
        "stroke warning signs": "ಪಾರ್ಶ್ವವಾಯುವಿನ ಎಚ್ಚರಿಕೆ ಲಕ್ಷಣಗಳು",
        "severe allergic reaction": "ತೀವ್ರ ಅಲರ್ಜಿ ಪ್ರತಿಕ್ರಿಯೆ",
        "fever": "ಜ್ವರ",
        "vomiting": "ವಾಂತಿ",
        "diarrhea": "ಭೇದಿ",
        "dizziness": "ತಲೆಸುತ್ತು",
        "urinary discomfort": "ಮೂತ್ರ ವಿಸರ್ಜನೆಯ ವೇಳೆ ಉರಿ",
        "frequent urination": "ಆಗಾಗ ಮೂತ್ರ ವಿಸರ್ಜನೆ",
        "abdominal pain": "ಹೊಟ್ಟೆ ನೋವು",
        "persistent cough": "ನಿರಂತರ ಕೆಮ್ಮು",
        "weakness": "ದೌರ್ಬಲ್ಯ",
        "headache": "ತಲೆನೋವು",
        "runny nose": "ಮೂಗು ಸೋರುವುದು",
        "sore throat": "ಗಂಟಲು ನೋವು",
        "body aches": "ದೇಹದ ನೋವು",
        "cough": "ಕೆಮ್ಮು",
        "cold": "ಜಲದೋಷ",
        "body pain": "ದೇಹದ ನೋವು",
        "fatigue": "ದಣಿವು",
        "nausea": "ವಾಕರಿಕೆ",
        "back pain": "ಬೆನ್ನು ನೋವು",
        "joint pain": "ಸಂಧಿ ನೋವು",
        "muscle pain": "ಸ್ನಾಯು ನೋವು",
        "loss of appetite": "ಹಸಿವಿಲ್ಲದಿರುವುದು",
        "chills": "ಚಳಿ",
        "skin rash": "ಚರ್ಮದ ಮೇಲೆ ದದ್ದು",
        "itching": "ತುರಿಕೆ",
        "eye pain": "ಕಣ್ಣಿನ ನೋವು",
        "ear pain": "ಕಿವಿಯ ನೋವು",
        "tooth pain": "ಹಲ್ಲಿನ ನೋವು",
        "constipation": "ಮಲಬದ್ಧತೆ",
        "sneezing": "ಸೀನು",
    },
    "Marathi": {
        "breathing difficulty": "श्वास घेण्यास त्रास",
        "chest pain": "छातीत दुखणे",
        "heart attack": "हृदयविकाराचा झटका",
        "severe bleeding": "तीव्र रक्तस्राव",
        "loss of consciousness": "बेशुद्धपणा",
        "seizure": "झटका",
        "stroke warning signs": "पक्षाघाताची चेतावणी चिन्हे",
        "severe allergic reaction": "तीव्र अॅलर्जी प्रतिक्रिया",
        "fever": "ताप",
        "vomiting": "उलटी",
        "diarrhea": "जुलाब",
        "dizziness": "चक्कर",
        "urinary discomfort": "लघवी करताना जळजळ",
        "frequent urination": "वारंवार लघवी",
        "abdominal pain": "पोटदुखी",
        "persistent cough": "सतत खोकला",
        "weakness": "अशक्तपणा",
        "headache": "डोकेदुखी",
        "runny nose": "नाक वाहणे",
        "sore throat": "घसा दुखणे",
        "body aches": "अंगदुखी",
        "cough": "खोकला",
        "cold": "सर्दी",
        "body pain": "अंगदुखी",
        "fatigue": "थकवा",
        "nausea": "मळमळ",
        "back pain": "पाठदुखी",
        "joint pain": "सांधेदुखी",
        "muscle pain": "स्नायू दुखणे",
        "loss of appetite": "भूक न लागणे",
        "chills": "थंडी वाजणे",
        "skin rash": "त्वचेवर पुरळ",
        "itching": "खाज",
        "eye pain": "डोळ्यात दुखणे",
        "ear pain": "कान दुखणे",
        "tooth pain": "दात दुखणे",
        "constipation": "बद्धकोष्ठता",
        "sneezing": "शिंक",
    },
    "Tamil": {
        "breathing difficulty": "மூச்சு விடுவதில் சிரமம்",
        "chest pain": "நெஞ்சு வலி",
        "heart attack": "மாரடைப்பு",
        "severe bleeding": "கடுமையான இரத்தப்போக்கு",
        "loss of consciousness": "நினைவிழப்பு",
        "seizure": "வலிப்பு",
        "stroke warning signs": "பக்கவாத எச்சரிக்கை அறிகுறிகள்",
        "severe allergic reaction": "கடுமையான ஒவ்வாமை எதிர்வினை",
        "fever": "காய்ச்சல்",
        "vomiting": "வாந்தி",
        "diarrhea": "வயிற்றுப்போக்கு",
        "dizziness": "தலைச்சுற்றல்",
        "urinary discomfort": "சிறுநீர் கழிக்கும்போது எரிச்சல்",
        "frequent urination": "அடிக்கடி சிறுநீர்",
        "abdominal pain": "வயிற்று வலி",
        "persistent cough": "தொடர்ச்சியான இருமல்",
        "weakness": "பலவீனம்",
        "headache": "தலைவலி",
        "runny nose": "மூக்கு ஒழுகுதல்",
        "sore throat": "தொண்டை வலி",
        "body aches": "உடல் வலி",
        "cough": "இருமல்",
        "cold": "சளி",
        "body pain": "உடல் வலி",
        "fatigue": "சோர்வு",
        "nausea": "குமட்டல்",
        "back pain": "முதுகுவலி",
        "joint pain": "மூட்டு வலி",
        "muscle pain": "தசை வலி",
        "loss of appetite": "பசியின்மை",
        "chills": "குளிர்ச்சியுடன் நடுக்கம்",
        "skin rash": "தோலில் தடிப்பு",
        "itching": "அரிப்பு",
        "eye pain": "கண் வலி",
        "ear pain": "காது வலி",
        "tooth pain": "பல் வலி",
        "constipation": "மலச்சிக்கல்",
        "sneezing": "தும்மல்",
    },
    "Telugu": {
        "breathing difficulty": "శ్వాస తీసుకోవడంలో ఇబ్బంది",
        "chest pain": "ఛాతి నొప్పి",
        "heart attack": "గుండెపోటు",
        "severe bleeding": "తీవ్రమైన రక్తస్రావం",
        "loss of consciousness": "స్పృహ కోల్పోవడం",
        "seizure": "మూర్ఛ",
        "stroke warning signs": "పక్షవాతం హెచ్చరిక లక్షణాలు",
        "severe allergic reaction": "తీవ్రమైన అలెర్జీ ప్రతిచర్య",
        "fever": "జ్వరం",
        "vomiting": "వాంతులు",
        "diarrhea": "విరేచనాలు",
        "dizziness": "తల తిరగడం",
        "urinary discomfort": "మూత్ర విసర్జనలో మంట",
        "frequent urination": "తరచుగా మూత్ర విసర్జన",
        "abdominal pain": "కడుపు నొప్పి",
        "persistent cough": "నిరంతర దగ్గు",
        "weakness": "బలహీనత",
        "headache": "తలనొప్పి",
        "runny nose": "ముక్కు కారడం",
        "sore throat": "గొంతు నొప్పి",
        "body aches": "శరీర నొప్పులు",
        "cough": "దగ్గు",
        "cold": "జలుబు",
        "body pain": "శరీర నొప్పి",
        "fatigue": "అలసట",
        "nausea": "వికారం",
        "back pain": "వెన్నునొప్పి",
        "joint pain": "కీళ్ల నొప్పి",
        "muscle pain": "కండరాల నొప్పి",
        "loss of appetite": "ఆకలి లేకపోవడం",
        "chills": "చలి",
        "skin rash": "చర్మంపై దద్దుర్లు",
        "itching": "దురద",
        "eye pain": "కంటి నొప్పి",
        "ear pain": "చెవి నొప్పి",
        "tooth pain": "పంటి నొప్పి",
        "constipation": "మలబద్ధకం",
        "sneezing": "తుమ్ము",
    },
}

_SUPPORTED_LANGUAGES = {"English", *_URGENCY_TEXT.keys()}

def strip_negated(text: str | None) -> str:
    text = _NEGATION_SCOPE.sub(" ", text or "")
    return _NEGATION_SHORT.sub(" ", text)


def _normalize(text: str) -> str:
    normalized = unicodedata.normalize("NFKC", text).lower()
    characters = [
        character
        if character.isalnum()
        or character == "_"
        or unicodedata.category(character).startswith("M")
        else " "
        for character in normalized
    ]
    return re.sub(r"\s+", " ", "".join(characters)).strip()


def _find_phrase_matches(text: str, phrase: str) -> list[tuple[int, int]]:
    normalized_phrase = _normalize(phrase)
    if not normalized_phrase:
        return []
    padded_text = f" {text} "
    padded_phrase = f" {normalized_phrase} "
    matches = []
    search_from = 0
    while (index := padded_text.find(padded_phrase, search_from)) >= 0:
        start = index + 1
        end = start + len(normalized_phrase)
        matches.append((start, end))
        search_from = index + len(padded_phrase) - 1
    return matches


def _is_locally_negated(text: str, start: int, end: int) -> bool:
    before = text[:start].split()
    after = text[end:].split()
    nearby_words = before[-2:] + after[:2]
    normalized_negations = {_normalize(term) for term in _LOCAL_NEGATIONS}
    return any(word in normalized_negations for word in nearby_words)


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
    combined_text = " ".join(cleaned_symptoms + [cleaned_details])
    normalized_text = _normalize(strip_negated(combined_text))
    recognized_symptoms = [
        symptom
        for symptom, aliases in _SYMPTOM_ALIASES.items()
        if any(
            not _is_locally_negated(normalized_text, start, end)
            for alias in aliases
            for start, end in _find_phrase_matches(normalized_text, alias)
        )
    ]

    if _URGENT_SYMPTOMS.intersection(recognized_symptoms):
        level = "urgent"
        needs_review = False
    elif _CONSULTATION_SYMPTOMS.intersection(recognized_symptoms):
        level = "consultation"
        needs_review = False
    elif (
        _LOW_URGENCY_SYMPTOMS.intersection(recognized_symptoms)
        and not any(
            _normalize(term) in normalized_text
            for term in _LOW_URGENCY_ESCALATION_TERMS
        )
    ):
        level = "low"
        needs_review = False
    elif recognized_symptoms:
        level = "consultation"
        needs_review = False
    else:
        level = "uncertain"
        needs_review = True
    response_language = language if language in _SUPPORTED_LANGUAGES else "English"
    urgency, message = _URGENCY_TEXT[response_language][level]
    if needs_review:
        _, message = _URGENCY_TEXT[response_language]["uncertain"]
    symptom_labels = _SYMPTOM_LABELS.get(response_language, {})

    return {
        "success": True,
        "urgency": urgency,
        "level": level,
        "message": message,
        "language": response_language,
        "symptoms": cleaned_symptoms,
        "recognized_symptoms": recognized_symptoms,
        "recognized_symptoms_display": [
            symptom_labels.get(symptom, symptom)
            for symptom in recognized_symptoms
        ],
        "needs_review": needs_review,
        "analysis_method": "local_multilingual_phrase_nlp",
        "details": cleaned_details,
    }
