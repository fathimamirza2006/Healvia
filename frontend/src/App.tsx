import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  assessSymptoms,
  getCurrentUser,
  getVoiceConfig,
  login,
  logout,
  register,
  submitTriageReview,
  transcribeAudio,
  type HealviaUser,
  type TriageResult,
} from './api'
import Dashboard from './Dashboard'
import PublicServices from './PublicServices'
import SmsSupport from './SmsSupport'
import './App.css'

type FormMode = 'login' | 'register'
type AccountRole = 'patient' | 'pharmacy' | 'hospital' | 'admin'
type Page = 'home' | 'symptoms' | 'nearby' | 'medicine' | 'sms'

const roleLabels: Record<AccountRole, string> = {
  patient: 'Patient',
  pharmacy: 'Pharmacy',
  hospital: 'Hospital',
  admin: 'Administrator',
}

const supportedLanguages = [
  { value: 'English', label: 'English', nativeLabel: 'English' },
  { value: 'Hindi', label: 'हिन्दी (Hindi)', nativeLabel: 'हिन्दी' },
  { value: 'Kannada', label: 'ಕನ್ನಡ (Kannada)', nativeLabel: 'ಕನ್ನಡ' },
  { value: 'Marathi', label: 'मराठी (Marathi)', nativeLabel: 'मराठी' },
  { value: 'Tamil', label: 'தமிழ் (Tamil)', nativeLabel: 'தமிழ்' },
  { value: 'Telugu', label: 'తెలుగు (Telugu)', nativeLabel: 'తెలుగు' },
]

const symptomOptions = [
  'Fever',
  'Headache',
  'Cough',
  'Cold',
  'Sore throat',
  'Runny nose',
  'Body pain',
  'Fatigue',
  'Dizziness',
  'Nausea',
  'Vomiting',
  'Stomach pain',
  'Diarrhea',
  'Chest pain',
  'Shortness of breath',
  'Back pain',
  'Joint pain',
  'Muscle pain',
  'Abdominal pain',
  'Loss of appetite',
  'Weakness',
  'Chills',
  'Skin rash',
  'Itching',
  'Eye pain',
  'Ear pain',
  'Tooth pain',
  'Constipation',
  'Burning urination',
  'Frequent urination',
  'Sneezing',
]

const translatedSymptoms: Record<string, Record<string, string>> = {
  Hindi: {
    Fever: 'बुखार', Headache: 'सिरदर्द', Cough: 'खांसी', Cold: 'सर्दी',
    'Sore throat': 'गले में खराश', 'Runny nose': 'नाक बहना', 'Body pain': 'शरीर में दर्द',
    Fatigue: 'थकान', Dizziness: 'चक्कर आना', Nausea: 'जी मिचलाना', Vomiting: 'उल्टी',
    'Stomach pain': 'पेट दर्द', Diarrhea: 'दस्त', 'Chest pain': 'सीने में दर्द',
    'Shortness of breath': 'सांस लेने में तकलीफ', 'Back pain': 'कमर दर्द',
    'Joint pain': 'जोड़ों में दर्द', 'Muscle pain': 'मांसपेशियों में दर्द',
    'Abdominal pain': 'पेट में दर्द', 'Loss of appetite': 'भूख न लगना',
    Weakness: 'कमजोरी', Chills: 'ठंड लगना', 'Skin rash': 'त्वचा पर दाने',
    Itching: 'खुजली', 'Eye pain': 'आंखों में दर्द', 'Ear pain': 'कान में दर्द',
    'Tooth pain': 'दांत में दर्द', Constipation: 'कब्ज',
    'Burning urination': 'पेशाब करते समय जलन', 'Frequent urination': 'बार-बार पेशाब आना',
    Sneezing: 'छींक',
  },
  Kannada: {
    Fever: 'ಜ್ವರ', Headache: 'ತಲೆನೋವು', Cough: 'ಕೆಮ್ಮು', Cold: 'ಜಲದೋಷ',
    'Sore throat': 'ಗಂಟಲು ನೋವು', 'Runny nose': 'ಮೂಗು ಸೋರುವುದು', 'Body pain': 'ದೇಹದ ನೋವು',
    Fatigue: 'ದಣಿವು', Dizziness: 'ತಲೆ ಸುತ್ತು', Nausea: 'ವಾಕರಿಕೆ', Vomiting: 'ವಾಂತಿ',
    'Stomach pain': 'ಹೊಟ್ಟೆ ನೋವು', Diarrhea: 'ಅತಿಸಾರ', 'Chest pain': 'ಎದೆ ನೋವು',
    'Shortness of breath': 'ಉಸಿರಾಟದ ತೊಂದರೆ', 'Back pain': 'ಬೆನ್ನು ನೋವು',
    'Joint pain': 'ಸಂಧಿ ನೋವು', 'Muscle pain': 'ಸ್ನಾಯು ನೋವು',
    'Abdominal pain': 'ಹೊಟ್ಟೆಯ ನೋವು', 'Loss of appetite': 'ಹಸಿವಿಲ್ಲದಿರುವುದು',
    Weakness: 'ದೌರ್ಬಲ್ಯ', Chills: 'ಚಳಿ', 'Skin rash': 'ಚರ್ಮದ ಮೇಲೆ ದದ್ದು',
    Itching: 'ತುರಿಕೆ', 'Eye pain': 'ಕಣ್ಣಿನ ನೋವು', 'Ear pain': 'ಕಿವಿಯ ನೋವು',
    'Tooth pain': 'ಹಲ್ಲಿನ ನೋವು', Constipation: 'ಮಲಬದ್ಧತೆ',
    'Burning urination': 'ಮೂತ್ರ ವಿಸರ್ಜಿಸುವಾಗ ಉರಿ', 'Frequent urination': 'ಆಗಾಗ ಮೂತ್ರ ವಿಸರ್ಜನೆ',
    Sneezing: 'ಸೀನು',
  },
  Marathi: {
    Fever: 'ताप', Headache: 'डोकेदुखी', Cough: 'खोकला', Cold: 'सर्दी',
    'Sore throat': 'घसा खवखवणे', 'Runny nose': 'नाक वाहणे', 'Body pain': 'अंगदुखी',
    Fatigue: 'थकवा', Dizziness: 'चक्कर येणे', Nausea: 'मळमळ', Vomiting: 'उलट्या',
    'Stomach pain': 'पोटदुखी', Diarrhea: 'अतिसार', 'Chest pain': 'छातीत दुखणे',
    'Shortness of breath': 'श्वास घेण्यास त्रास', 'Back pain': 'पाठदुखी',
    'Joint pain': 'सांधेदुखी', 'Muscle pain': 'स्नायू दुखणे',
    'Abdominal pain': 'पोटात दुखणे', 'Loss of appetite': 'भूक न लागणे',
    Weakness: 'अशक्तपणा', Chills: 'थंडी वाजणे', 'Skin rash': 'त्वचेवर पुरळ',
    Itching: 'खाज', 'Eye pain': 'डोळ्यात दुखणे', 'Ear pain': 'कान दुखणे',
    'Tooth pain': 'दात दुखणे', Constipation: 'बद्धकोष्ठता',
    'Burning urination': 'लघवी करताना जळजळ', 'Frequent urination': 'वारंवार लघवी होणे',
    Sneezing: 'शिंक',
  },
  Telugu: {
    Fever: 'జ్వరం', Headache: 'తలనొప్పి', Cough: 'దగ్గు', Cold: 'జలుబు',
    'Sore throat': 'గొంతు నొప్పి', 'Runny nose': 'ముక్కు కారడం', 'Body pain': 'శరీర నొప్పి',
    Fatigue: 'అలసట', Dizziness: 'తల తిరగడం', Nausea: 'వికారం', Vomiting: 'వాంతులు',
    'Stomach pain': 'కడుపు నొప్పి', Diarrhea: 'విరేచనాలు', 'Chest pain': 'ఛాతీ నొప్పి',
    'Shortness of breath': 'శ్వాస తీసుకోవడంలో ఇబ్బంది', 'Back pain': 'వెన్నునొప్పి',
    'Joint pain': 'కీళ్ల నొప్పి', 'Muscle pain': 'కండరాల నొప్పి',
    'Abdominal pain': 'ఉదర నొప్పి', 'Loss of appetite': 'ఆకలి లేకపోవడం',
    Weakness: 'బలహీనత', Chills: 'చలి', 'Skin rash': 'చర్మంపై దద్దుర్లు',
    Itching: 'దురద', 'Eye pain': 'కంటి నొప్పి', 'Ear pain': 'చెవి నొప్పి',
    'Tooth pain': 'పంటి నొప్పి', Constipation: 'మలబద్ధకం',
    'Burning urination': 'మూత్ర విసర్జన సమయంలో మంట', 'Frequent urination': 'తరచుగా మూత్ర విసర్జన',
    Sneezing: 'తుమ్ము',
  },
  Tamil: {
    Fever: 'காய்ச்சல்', Headache: 'தலைவலி', Cough: 'இருமல்', Cold: 'சளி',
    'Sore throat': 'தொண்டை வலி', 'Runny nose': 'மூக்கு ஒழுகுதல்', 'Body pain': 'உடல் வலி',
    Fatigue: 'சோர்வு', Dizziness: 'தலைச்சுற்றல்', Nausea: 'குமட்டல்', Vomiting: 'வாந்தி',
    'Stomach pain': 'வயிற்று வலி', Diarrhea: 'வயிற்றுப்போக்கு', 'Chest pain': 'மார்பு வலி',
    'Shortness of breath': 'மூச்சுத்திணறல்', 'Back pain': 'முதுகுவலி',
    'Joint pain': 'மூட்டு வலி', 'Muscle pain': 'தசை வலி',
    'Abdominal pain': 'வயிற்று வலி', 'Loss of appetite': 'பசியின்மை',
    Weakness: 'பலவீனம்', Chills: 'குளிர்ச்சியுடன் நடுக்கம்', 'Skin rash': 'தோலில் தடிப்பு',
    Itching: 'அரிப்பு', 'Eye pain': 'கண் வலி', 'Ear pain': 'காது வலி',
    'Tooth pain': 'பல் வலி', Constipation: 'மலச்சிக்கல்',
    'Burning urination': 'சிறுநீர் கழிக்கும்போது எரிச்சல்', 'Frequent urination': 'அடிக்கடி சிறுநீர் கழித்தல்',
    Sneezing: 'தும்மல்',
  },
}

const symptomPickerPlaceholders: Record<string, string> = {
  English: 'Choose a symptom...',
  Hindi: 'लक्षण चुनें...',
  Kannada: 'ಲಕ್ಷಣವನ್ನು ಆಯ್ಕೆಮಾಡಿ...',
  Marathi: 'लक्षण निवडा...',
  Telugu: 'లక్షణాన్ని ఎంచుకోండి...',
  Tamil: 'அறிகுறியைத் தேர்ந்தெடுக்கவும்...',
}

type OfflineVoiceRuntime = {
  cacheModelFiles: (onProgress?: (progress: { status?: string; filesCompleted?: number; filesTotal?: number }) => void) => Promise<void>
  loadTranscriber: (onProgress?: (progress: { status?: string }) => void) => Promise<unknown>
  transcribe: (audio: Float32Array, language: string) => Promise<{ text?: string }>
}

let offlineVoiceRuntimePromise: Promise<OfflineVoiceRuntime> | null = null

async function transcribeOffline(audio: Blob, language: string): Promise<string> {
  const windowWithOffline = window as Window & { HealviaOfflineVoice?: OfflineVoiceRuntime }
  if (!windowWithOffline.HealviaOfflineVoice) {
    offlineVoiceRuntimePromise ??= new Promise<OfflineVoiceRuntime>((resolve, reject) => {
      const script = document.createElement('script')
      script.src = '/static/vendor/offline-voice-engine.js'
      script.onload = () => windowWithOffline.HealviaOfflineVoice
        ? resolve(windowWithOffline.HealviaOfflineVoice)
        : reject(new Error('The offline voice engine did not initialize.'))
      script.onerror = () => reject(new Error('The offline voice engine could not be loaded.'))
      document.head.appendChild(script)
    }).catch((error: unknown) => {
      offlineVoiceRuntimePromise = null
      throw error
    })
  }
  const runtime = windowWithOffline.HealviaOfflineVoice ?? await offlineVoiceRuntimePromise
  if (!runtime) throw new Error('The offline voice engine is unavailable.')
  await runtime.cacheModelFiles()
  await runtime.loadTranscriber()
  const context = new AudioContext()
  try {
    const buffer = await context.decodeAudioData(await audio.arrayBuffer())
    const source = buffer.getChannelData(0)
    const outputLength = Math.floor(source.length * 16000 / buffer.sampleRate)
    const samples = new Float32Array(outputLength)
    const ratio = buffer.sampleRate / 16000
    for (let index = 0; index < outputLength; index += 1) {
      const position = index * ratio
      const before = Math.floor(position)
      const after = Math.min(before + 1, source.length - 1)
      const fraction = position - before
      samples[index] = source[before] * (1 - fraction) + source[after] * fraction
    }
    const whisperLanguage = ({ English: 'english', Hindi: 'hindi', Kannada: 'kannada', Marathi: 'marathi', Tamil: 'tamil', Telugu: 'telugu' } as Record<string, string>)[language] ?? 'english'
    const segments: string[] = []
    const segmentLength = 20 * 16000
    for (let start = 0; start < samples.length; start += segmentLength) {
      const segment = samples.slice(start, Math.min(start + segmentLength, samples.length))
      if (segment.length > 1600) {
        const result = await runtime.transcribe(segment, whisperLanguage)
        if (result.text?.trim()) segments.push(result.text.trim())
      }
    }
    return segments.join(' ')
  } finally {
    await context.close()
  }
}

function App() {
  const [mode, setMode] = useState<FormMode>('login')
  const [page, setPage] = useState<Page>('home')
  const [user, setUser] = useState<HealviaUser | null>(null)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<AccountRole>('patient')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [selectedSymptoms, setSelectedSymptoms] = useState<string[]>([])
  const [otherSymptom, setOtherSymptom] = useState('')
  const [symptomDetails, setSymptomDetails] = useState('')
  const [triageResult, setTriageResult] = useState<TriageResult | null>(null)
  const [triageReviewConsent, setTriageReviewConsent] = useState(false)
  const [triageReviewNotice, setTriageReviewNotice] = useState('')
  const [triageError, setTriageError] = useState('')
  const [triageBusy, setTriageBusy] = useState(false)
  const [triageLanguage, setTriageLanguage] = useState('English')
  const [voiceEnabled, setVoiceEnabled] = useState(false)
  const [voiceConsent, setVoiceConsent] = useState(false)
  const [voiceRecording, setVoiceRecording] = useState(false)
  const [voiceMode, setVoiceMode] = useState<'online' | 'offline'>('online')
  const [voiceBusy, setVoiceBusy] = useState(false)
  const [voiceError, setVoiceError] = useState('')
  const [busy, setBusy] = useState(false)
  const [checkingSession, setCheckingSession] = useState(true)
  const [dashboardTab, setDashboardTab] = useState<'care' | 'medicines'>('care')
  const recorderRef = useRef<MediaRecorder | null>(null)
  const voiceCancelledRef = useRef(false)
  const voiceModeRef = useRef<'online' | 'offline'>('online')

  useEffect(() => {
    voiceCancelledRef.current = false
    return () => {
      voiceCancelledRef.current = true
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop()
      }
    }
  }, [])

  useEffect(() => {
    let active = true
    getVoiceConfig()
      .then((result) => {
        if (active) setVoiceEnabled(result.enabled)
      })
      .catch(() => {
        if (active) setVoiceEnabled(false)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    const parameters = new URLSearchParams(window.location.search)
    const authResult = parameters.get('google_auth')
    const authError = parameters.get('google_error')
    if (authResult === 'success') setNotice('You signed in with Google.')
    if (authError) {
      const messages: Record<string, string> = {
        not_configured: 'Google sign-in is not configured. You can still use email and password.',
        invalid_role: 'Choose a valid account type and try Google sign-in again.',
        authorization_failed: 'Google sign-in did not complete. Please try again.',
        email_unverified: 'Google could not verify your email address.',
        admin_not_authorized: 'This Google account is not authorized for Admin access.',
        account_unavailable: 'This account is unavailable. Contact the Admin if you think this is a mistake.',
        account_pending: 'This account is waiting for Admin approval. You can sign in after it is approved.',
      }
      setError(messages[authError] ?? 'Google sign-in could not be completed.')
    }
    if (authResult || authError) {
      window.history.replaceState({}, '', window.location.pathname)
    }
  }, [])

  useEffect(() => {
    let active = true
    getCurrentUser()
      .then((result) => {
        if (active) {
          setUser(result.user ?? null)
        }
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : 'Unable to connect to Healvia.',
          )
        }
      })
      .finally(() => {
        if (active) setCheckingSession(false)
      })

    return () => {
      active = false
    }
  }, [])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (mode === 'register' && role === 'admin') {
      setError('Admin accounts are created by an authorized administrator. Choose User, Hospital, or Pharmacy to create another account.')
      setNotice('')
      return
    }
    setBusy(true)
    setError('')
    setNotice('')

    try {
      if (mode === 'register') {
        const result = await register({
          name,
          email,
          password,
          role: role as Exclude<HealviaUser['role'], 'admin'>,
        })
        if (result.pending) {
          setNotice(result.message ?? 'Your account is waiting for approval.')
        } else {
          setUser(result.user ?? null)
          setNotice('Your account is ready.')
        }
      } else {
        const result = await login({ email, password, role })
        setUser(result.user ?? null)
        setNotice('You are signed in.')
      }
      setPassword('')
    } catch (requestError: unknown) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'We could not complete your request. Please try again.',
      )
    } finally {
      setBusy(false)
    }
  }

  async function handleLogout() {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await logout()
      setUser(null)
      setNotice('You are signed out.')
    } catch (requestError: unknown) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Unable to sign out. Please try again.',
      )
    } finally {
      setBusy(false)
    }
  }

  async function handleTriage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const symptomsText = [
      ...selectedSymptoms,
      symptomDetails.trim(),
    ].filter(Boolean).join(', ')
    if (!symptomsText) {
      setTriageError('Select a symptom or describe what you are experiencing.')
      return
    }
    setTriageBusy(true)
    setTriageError('')
    setTriageReviewNotice('')
    setTriageResult(null)
    try {
      const result = await assessSymptoms(symptomsText, triageLanguage)
      setTriageResult(result)
      if (result.needs_review) {
        if (triageReviewConsent) {
          try {
            await submitTriageReview({
              symptom_text: symptomsText,
              language: triageLanguage,
              consent: true,
            })
            setTriageReviewNotice('Your review request was sent to the Admin queue. It will not automatically train or change the model.')
          } catch (reviewError: unknown) {
            setTriageReviewNotice(
              reviewError instanceof Error
                ? `Review request was not sent: ${reviewError.message}`
                : 'Review request was not sent. Please try again.',
            )
          }
        } else {
          setTriageReviewNotice('This text was not shared. Select the consent box above and check again if you want to submit it for review.')
        }
      }
    } catch (requestError: unknown) {
      setTriageError(
        requestError instanceof Error
          ? requestError.message
          : 'Unable to check these symptoms. Please seek professional guidance if concerned.',
      )
    } finally {
      setTriageBusy(false)
      setTriageReviewConsent(false)
    }
  }

  async function startVoiceRecording(mode: 'online' | 'offline') {
    setVoiceError('')
    if (mode === 'online' && !voiceConsent) {
      setVoiceError('Please consent before sending audio to Google for transcription.')
      return
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setVoiceError('Voice recording is not supported in this browser. You can type your symptoms instead.')
      return
    }
    setVoiceBusy(true)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const chunks: Blob[] = []
      const recorder = new MediaRecorder(stream)
      voiceModeRef.current = mode
      setVoiceMode(mode)
      recorderRef.current = recorder
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data)
      }
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop())
        setVoiceRecording(false)
        if (voiceCancelledRef.current) return
        const recording = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' })
        if (!recording.size) {
          setVoiceBusy(false)
          setVoiceError('The recording was empty. Please try again.')
          return
        }
        setVoiceBusy(true)
        const transcription = voiceModeRef.current === 'offline'
          ? transcribeOffline(recording, triageLanguage)
          : transcribeAudio(recording, triageLanguage)
        transcription
          .then((transcript) => {
            setSymptomDetails((current) => `${current}${current ? ' ' : ''}${transcript}`)
            setTriageReviewConsent(false)
            setTriageReviewNotice('')
            setVoiceError('')
          })
          .catch((requestError: unknown) => {
            setVoiceError(
              requestError instanceof Error
                ? requestError.message
                : 'Voice transcription failed. Please type your symptoms instead.',
            )
          })
          .finally(() => setVoiceBusy(false))
      }
      recorder.onerror = () => {
        stream.getTracks().forEach((track) => track.stop())
        setVoiceRecording(false)
        setVoiceBusy(false)
        setVoiceError('The recording could not be processed. Please try again.')
      }
      recorder.start()
      setVoiceRecording(true)
      setVoiceBusy(false)
    } catch (requestError: unknown) {
      setVoiceBusy(false)
      setVoiceError(
        requestError instanceof Error && requestError.name === 'NotAllowedError'
          ? 'Microphone access was not granted.'
          : 'Unable to start the microphone. Please type your symptoms instead.',
      )
    }
  }

  function stopVoiceRecording() {
    const recorder = recorderRef.current
    if (recorder && recorder.state !== 'inactive') {
      setVoiceBusy(true)
      recorder.stop()
    }
  }

  function chooseMode(nextMode: FormMode) {
    setMode(nextMode)
    setError('')
    setNotice('')
  }

  function addSelectedSymptom(symptom: string) {
    if (!symptom) return
    setSelectedSymptoms((current) => current.includes(symptom) ? current : [...current, symptom])
    setTriageReviewConsent(false)
    setTriageReviewNotice('')
    setTriageResult(null)
  }

  function addOtherSymptom() {
    const symptom = otherSymptom.trim()
    if (!symptom) return
    addSelectedSymptom(symptom)
    setOtherSymptom('')
  }

  function navigateTo(nextPage: Page) {
    setPage(nextPage)
    if (nextPage === 'nearby') setDashboardTab('care')
    if (nextPage === 'medicine') setDashboardTab('medicines')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="site-shell">
      <header className="site-header">
        <button className="brand" type="button" onClick={() => navigateTo('home')} aria-label="Healvia home">
          <span className="brand-mark" aria-hidden="true">🌿</span>
          <span className="brand-copy">Healvia<small>Health for Every Home</small></span>
        </button>
        <nav className="site-nav" aria-label="Main navigation">
          {([
            ['home', 'Home'],
            ['symptoms', 'Check Symptoms'],
            ['nearby', 'Nearby Healthcare'],
            ['medicine', 'Medicine'],
            ['sms', 'SMS Support'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={page === id ? 'site-nav-link active' : 'site-nav-link'}
              aria-current={page === id ? 'page' : undefined}
              onClick={() => navigateTo(id)}
            >
              {label}
            </button>
          ))}
        </nav>
        <div className="site-controls">
          <label className="site-control">
            <span>🌐 Language</span>
            <select
              aria-label="Select language"
              value={triageLanguage}
              onChange={(event) => setTriageLanguage(event.target.value)}
            >
              {supportedLanguages.map((language) => (
                <option key={language.value} value={language.value}>{language.label}</option>
              ))}
            </select>
          </label>
          {!user && (
            <label className="site-control account-control">
              <span>👤 Account</span>
              <select
                aria-label="Select account type"
                value={role}
                onChange={(event) => setRole(event.target.value as AccountRole)}
              >
                <option value="patient">User / Patient</option>
                <option value="hospital">Hospital</option>
                <option value="admin">Admin</option>
                <option value="pharmacy">Pharmacy</option>
              </select>
            </label>
          )}
          {user ? (
            <button className="site-status" type="button" onClick={() => navigateTo('home')}>
              ● {roleLabels[user.role]}
            </button>
          ) : (
            <button
              className="site-status"
              type="button"
              onClick={() => {
                navigateTo('home')
                window.setTimeout(() => document.getElementById('account')?.scrollIntoView({ behavior: 'smooth' }), 0)
              }}
            >
              Account access
            </button>
          )}
        </div>
      </header>

      <main>
        {page === 'home' && (
          <>
            <section className="hero" aria-labelledby="hero-title">
              <div className="hero-copy">
                <p className="hero-kicker">🌿 AI assistance · Regional languages</p>
                <h1 id="hero-title">Your Health,<br /><span>Our Priority</span></h1>
                <p className="hero-description">
                  Get quick health guidance, find nearby hospitals, clinics,
                  doctors and pharmacies — even in remote areas.
                </p>
                <div className="hero-quick-links">
                  <button type="button" onClick={() => navigateTo('symptoms')}><span>🛡️</span>Symptom Check</button>
                  <button type="button" onClick={() => navigateTo('nearby')}><span>📍</span>Nearby Healthcare</button>
                  <button type="button" onClick={() => navigateTo('medicine')}><span>💊</span>Medicine Availability</button>
                  <button type="button" onClick={() => navigateTo('sms')}><span>💬</span>SMS Support<small>Low Connectivity</small></button>
                </div>
                <div className="hero-actions">
                  <button className="button button-primary" type="button" onClick={() => navigateTo('symptoms')}>Get Started</button>
                  <a className="button button-secondary" href="#how-it-helps">How it helps</a>
                </div>
                <p className="hero-disclaimer">
                  Healvia gives general health information only. It does not
                  diagnose illness or prescribe medicine. In an emergency,
                  contact a doctor or your local emergency number.
                </p>
              </div>
              <div className="hero-visual">
                <img src="/static/images/hero.jpg" alt="A woman in a rural village using a phone" />
                <h2>Better Healthcare<br />for a Healthier Tomorrow</h2>
              </div>
            </section>

            <section className="account-choices" aria-labelledby="accountChoiceTitle">
              <h2 id="accountChoiceTitle">Choose your account type</h2>
              <div className="role-cards">
                {([
                  ['patient', '👤', 'User', 'Book appointments, find hospitals, manage your health'],
                  ['hospital', '🏥', 'Hospital', 'Manage appointments, doctors and care services'],
                  ['admin', '🛡️', 'Admin', 'Manage users, hospitals, pharmacies and settings'],
                  ['pharmacy', '💊', 'Pharmacy', 'Manage medicines, stock and orders'],
                ] as const).map(([accountRole, icon, label, description]) => (
                  <button
                    className={role === accountRole ? 'role-card selected' : 'role-card'}
                    key={accountRole}
                    type="button"
                    onClick={() => {
                      setRole(accountRole)
                      document.getElementById('account')?.scrollIntoView({ behavior: 'smooth' })
                    }}
                  >
                    <span className="role-icon" aria-hidden="true">{icon}</span>
                    <strong>{label}</strong>
                    <span>{description}</span>
                  </button>
                ))}
              </div>
              <div className="account-entry account-card" id="account">
                {user ? (
                  <div className="signed-in">
                    <div className="card-icon" aria-hidden="true">✓</div>
                    <p className="eyebrow">Account connected</p>
                    <h2>Welcome, {user.name}</h2>
                    <p className="signed-in-email">{user.email}</p>
                    <span className="role-pill">{roleLabels[user.role]}</span>
                    <button className="button button-secondary full-width" type="button" onClick={() => void handleLogout()} disabled={busy}>
                      {busy ? 'Please wait…' : 'Sign out'}
                    </button>
                  </div>
                ) : (
                  <>
                    <p className="eyebrow">Your Healvia account</p>
                    <h2>{mode === 'login' ? 'Welcome back' : 'Create an account'}</h2>
                    <p className="card-subtitle">
                      {mode === 'login'
                        ? `Sign in as ${roleLabels[role]} to continue.`
                        : 'Provider accounts need Admin approval.'}
                    </p>
                    <div className="mode-switch" role="tablist" aria-label="Account action">
                      <button className={mode === 'login' ? 'mode-tab active' : 'mode-tab'} type="button" role="tab" aria-selected={mode === 'login'} onClick={() => chooseMode('login')}>Sign in</button>
                      <button className={mode === 'register' ? 'mode-tab active' : 'mode-tab'} type="button" role="tab" aria-selected={mode === 'register'} onClick={() => chooseMode('register')}>Create account</button>
                    </div>
                    <form className="account-form" onSubmit={handleSubmit}>
                      {mode === 'register' && (
                        <label>Full name<input autoComplete="name" required value={name} onChange={(event) => setName(event.target.value)} placeholder="Your name" /></label>
                      )}
                      <label>Email address<input autoComplete="email" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></label>
                      <label>Password<input autoComplete={mode === 'login' ? 'current-password' : 'new-password'} type="password" minLength={mode === 'register' ? 6 : undefined} required value={password} onChange={(event) => setPassword(event.target.value)} placeholder={mode === 'register' ? 'At least 6 characters' : 'Enter your password'} /></label>
                      {error && <p className="form-message error" role="alert">{error}</p>}
                      {notice && <p className="form-message success" role="status">{notice}</p>}
                      <button className="button button-primary full-width" type="submit" disabled={busy || checkingSession}>{busy ? 'Please wait…' : mode === 'login' ? 'Sign in securely' : 'Create account'}</button>
                      <a className="button button-secondary full-width google-signin" href={`/api/auth/google?role=${encodeURIComponent(role)}`}>Continue with Google</a>
                    </form>
                    <p className="privacy-note">Your password is sent only to the Healvia server and is stored as a secure hash.</p>
                  </>
                )}
              </div>
            </section>

            <section className="language-strip" aria-label="Supported languages">
              <strong>Choose your language</strong>
              {['English', 'Kannada', 'Hindi', 'Tamil', 'Telugu', 'Marathi'].map((language) => (
                <button
                  className={triageLanguage === language ? 'language-chip selected' : 'language-chip'}
                  key={language}
                  type="button"
                  onClick={() => setTriageLanguage(language)}
                >
                  {supportedLanguages.find((option) => option.value === language)?.nativeLabel ?? language}
                </button>
              ))}
            </section>

            <section className="features-section" id="how-it-helps">
              <h2>How Healvia helps</h2>
              <div className="feature-cards">
                <article><span>🎙️</span><h3>Voice Support</h3><p>Describe symptoms using voice when typing is difficult.</p></article>
                <article><span>🤖</span><h3>Symptom Guidance</h3><p>Get basic urgency guidance and know when to seek professional care.</p></article>
                <article><span>💊</span><h3>Medicine Availability</h3><p>Search participating pharmacies for reported medicine stock.</p></article>
                <article><span>🌐</span><h3>Regional Languages</h3><p>Typed symptom guidance supports English, Hindi, Kannada, Marathi, Tamil and Telugu.</p></article>
              </div>
            </section>
          </>
        )}

        {page === 'symptoms' && <section className="triage-page">
        <section className="triage-section" aria-labelledby="triage-title">
          <div className="triage-intro">
            <p className="eyebrow"><span aria-hidden="true" /> Safety-first symptom guidance</p>
            <h2 id="triage-title">🩺 AI Symptom Triage</h2>
            <p>
              Local phrase-based NLP supports a limited symptom vocabulary in
              English, Hindi, Kannada, Marathi, Tamil, and Telugu. It is not a
              trained or clinically validated ML model, cannot diagnose, and
              cannot rule out an emergency.
            </p>
          </div>
          <form className="triage-card" onSubmit={handleTriage}>
            <label htmlFor="symptom-picker">Select symptoms</label>
            <select
              id="symptom-picker"
              className="symptom-picker"
              value=""
              onChange={(event) => addSelectedSymptom(event.target.value)}
            >
              <option value="">{symptomPickerPlaceholders[triageLanguage]}</option>
              {symptomOptions.map((symptom) => (
                <option key={symptom} value={symptom}>
                  {translatedSymptoms[triageLanguage]?.[symptom] ?? symptom}
                </option>
              ))}
            </select>
            {selectedSymptoms.length > 0 && (
              <div className="selected-symptoms" aria-label="Selected symptoms">
                {selectedSymptoms.map((symptom) => (
                  <span className="symptom-chip" key={symptom}>
                    {translatedSymptoms[triageLanguage]?.[symptom] ?? symptom}
                    <button
                      type="button"
                      aria-label={`Remove ${symptom}`}
                      onClick={() => {
                        setSelectedSymptoms((current) => current.filter((item) => item !== symptom))
                        setTriageReviewConsent(false)
                        setTriageReviewNotice('')
                        setTriageResult(null)
                      }}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
            <label htmlFor="other-symptom">Add another symptom</label>
            <div className="other-symptom-row">
              <input
                id="other-symptom"
                value={otherSymptom}
                maxLength={200}
                onChange={(event) => setOtherSymptom(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault()
                    addOtherSymptom()
                  }
                }}
                placeholder="Enter other symptom"
              />
              <button className="button button-secondary" type="button" onClick={addOtherSymptom}>Add</button>
            </div>
            <label className="triage-language-label" htmlFor="triage-language">
              Symptom language (typed and voice)
            </label>
            <select
              id="triage-language"
              className="triage-language"
              value={triageLanguage}
              onChange={(event) => setTriageLanguage(event.target.value)}
            >
              {['English', 'Hindi', 'Kannada', 'Marathi', 'Tamil', 'Telugu'].map((language) => (
                <option key={language}>{language}</option>
              ))}
            </select>
            <label htmlFor="symptom-details">Additional details</label>
            <textarea
              id="symptom-details"
              maxLength={2000}
              rows={4}
              value={symptomDetails}
              onChange={(event) => {
                setSymptomDetails(event.target.value)
                setTriageReviewConsent(false)
                setTriageReviewNotice('')
              }}
              placeholder="For example: fever since yesterday, or trouble breathing"
            />
            <label className="voice-consent">
              <input
                type="checkbox"
                checked={triageReviewConsent}
                onChange={(event) => setTriageReviewConsent(event.target.checked)}
              />
              <span>
                If this symptom is not recognized, I consent to store and share
                its text with the Admin review queue. Do not include names or
                contact details. Review labels do not automatically train the
                model.
              </span>
            </label>
            <div className="voice-controls">
              <label className="voice-consent">
                <input
                  type="checkbox"
                  checked={voiceConsent}
                  onChange={(event) => setVoiceConsent(event.target.checked)}
                  disabled={!voiceEnabled}
                />
                <span>
                  I consent to send this recording to Google Gemini for transcription. I will not include identifying details.
                </span>
              </label>
              <div className="inline-actions">
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={voiceRecording ? stopVoiceRecording : () => void startVoiceRecording('offline')}
                  disabled={voiceBusy || (voiceRecording && voiceMode !== 'offline')}
                >
                  {voiceRecording && voiceMode === 'offline' ? 'Stop local recording' : voiceBusy ? 'Transcribing…' : 'Record on this device'}
                </button>
                {voiceEnabled && (
                  <button
                    className="button button-secondary"
                    type="button"
                    onClick={voiceRecording ? stopVoiceRecording : () => void startVoiceRecording('online')}
                    disabled={voiceBusy || (voiceRecording ? voiceMode !== 'online' : !voiceConsent)}
                  >
                    {voiceRecording && voiceMode === 'online' ? 'Stop recording' : voiceBusy ? 'Transcribing…' : 'Record with Google'}
                  </button>
                )}
              </div>
              <p className="voice-unavailable">
                On-device voice stays on this device and works after the bundled model is cached. Google transcription requires configuration and your consent.
              </p>
            </div>
            {voiceError && <p className="form-message error" role="alert">{voiceError}</p>}
            <div className="triage-actions">
              <p>Typed symptoms are analyzed locally. On-device voice stays on this device; Google transcription is optional and requires your consent. For emergencies, contact local emergency services now.</p>
              <button
                className="button button-primary"
                type="submit"
                disabled={triageBusy || (!selectedSymptoms.length && !symptomDetails.trim())}
              >
                {triageBusy ? 'Checking…' : 'Check urgency'}
              </button>
            </div>
            {triageError && <p className="form-message error" role="alert">{triageError}</p>}
            {triageResult && (
              <div className={`triage-result ${triageResult.level}`} role="status" aria-live="polite">
                <p className="result-label">Guidance</p>
                <h3>{triageResult.urgency}</h3>
                {triageResult.recognized_symptoms_display.length > 0 && (
                  <p>
                    Recognized symptoms:{' '}
                    {triageResult.recognized_symptoms_display.join(', ')}
                  </p>
                )}
                <p>{triageResult.message}</p>
              </div>
            )}
            {triageReviewNotice && <p className="form-message" role="status">{triageReviewNotice}</p>}
          </form>
        </section>
        </section>}

        {page === 'sms' && <SmsSupport />}

        {(page === 'nearby' || page === 'medicine') && (
          user?.role === 'patient' ? (
            <Dashboard
              user={user}
              onUserUpdated={setUser}
              onSignOut={() => void handleLogout()}
              signingOut={busy}
              initialTab={dashboardTab}
              key={dashboardTab}
            />
          ) : (
            <PublicServices
              kind={page}
              onPatientSignIn={() => {
                setRole('patient')
                navigateTo('home')
                window.setTimeout(() => document.getElementById('account')?.scrollIntoView({ behavior: 'smooth' }), 0)
              }}
            />
          )
        )}

        {user && page === 'home' && (
          <Dashboard
            user={user}
            onUserUpdated={setUser}
            onSignOut={() => void handleLogout()}
            signingOut={busy}
          />
        )}
      </main>

      <footer className="footer">
        <button className="brand footer-brand" type="button" onClick={() => navigateTo('home')} aria-label="Healvia home">
          <span className="brand-mark" aria-hidden="true">H</span>
          <span>healvia</span>
        </button>
        <p>Healthcare information, with care and caution.</p>
      </footer>
    </div>
  )
}

export default App
