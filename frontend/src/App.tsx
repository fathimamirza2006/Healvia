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
import './App.css'

type FormMode = 'login' | 'register'
type AccountRole = 'patient' | 'pharmacy' | 'hospital' | 'admin'

const roleLabels: Record<AccountRole, string> = {
  patient: 'Patient',
  pharmacy: 'Pharmacy',
  hospital: 'Hospital',
  admin: 'Administrator',
}

function App() {
  const [mode, setMode] = useState<FormMode>('login')
  const [user, setUser] = useState<HealviaUser | null>(null)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<AccountRole>('patient')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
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
  const [voiceBusy, setVoiceBusy] = useState(false)
  const [voiceError, setVoiceError] = useState('')
  const [busy, setBusy] = useState(false)
  const [checkingSession, setCheckingSession] = useState(true)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const voiceCancelledRef = useRef(false)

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
        account_unavailable: 'This account is pending approval or unavailable.',
        role_mismatch: 'This email belongs to a different Healvia account type.',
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
        if (active) setUser(result.user ?? null)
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
    setBusy(true)
    setError('')
    setNotice('')

    try {
      if (mode === 'register') {
        const result = await register({
          name,
          email,
          password,
          role: role === 'admin' ? 'patient' : role,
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
    setTriageBusy(true)
    setTriageError('')
    setTriageReviewNotice('')
    setTriageResult(null)
    try {
      const result = await assessSymptoms(symptomDetails, triageLanguage)
      setTriageResult(result)
      if (result.needs_review) {
        if (triageReviewConsent) {
          try {
            await submitTriageReview({
              symptom_text: symptomDetails,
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

  async function startVoiceRecording() {
    setVoiceError('')
    if (!voiceConsent) {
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
        transcribeAudio(recording, triageLanguage)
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

  return (
    <div className="site-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="Healvia home">
          <span className="brand-mark" aria-hidden="true">H</span>
          <span>healvia</span>
        </a>
        <a className="topbar-link" href="#account">Account access</a>
      </header>

      <main>
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero-copy">
            <p className="eyebrow"><span aria-hidden="true" /> Healthcare, closer to home</p>
            <h1 id="hero-title">A clearer next step for your health.</h1>
            <p className="hero-description">
              Healvia is being built to make basic healthcare guidance and local
              resources easier to reach, especially where access is limited.
            </p>
            <div className="principles" aria-label="Healvia principles">
              <div className="principle">
                <span className="principle-icon" aria-hidden="true">01</span>
                <div>
                  <h2>Guidance, not diagnosis</h2>
                  <p>Safety-first information that never replaces a qualified clinician.</p>
                </div>
              </div>
              <div className="principle">
                <span className="principle-icon" aria-hidden="true">02</span>
                <div>
                  <h2>Designed for real communities</h2>
                  <p>Simple, readable experiences for patients and local care teams.</p>
                </div>
              </div>
            </div>
          </div>

          <section className="account-card" id="account" aria-labelledby="account-title">
            {user ? (
              <div className="signed-in">
                <div className="card-icon" aria-hidden="true">✓</div>
                <p className="eyebrow">Account connected</p>
                <h2 id="account-title">Welcome, {user.name}</h2>
                <p className="signed-in-email">{user.email}</p>
                <span className="role-pill">
                  {roleLabels[user.role] ?? user.role}
                </span>
                <p className="migration-note">
                  Your account is connected to the new Healvia backend. Core
                  care, medicine, appointment, and order workflows are being
                  migrated in stages; the existing Healvia site remains
                  available during this transition.
                </p>
                <button className="button button-secondary full-width" type="button" onClick={handleLogout} disabled={busy}>
                  {busy ? 'Please wait…' : 'Sign out'}
                </button>
              </div>
            ) : (
              <>
                <p className="eyebrow">Your Healvia account</p>
                <h2 id="account-title">{mode === 'login' ? 'Welcome back' : 'Create an account'}</h2>
                <p className="card-subtitle">
                  {mode === 'login'
                    ? 'Sign in to continue to your account.'
                    : 'Start with a few details. Provider accounts need admin approval.'}
                </p>
                <div className="mode-switch" role="tablist" aria-label="Account action">
                  <button
                    className={mode === 'login' ? 'mode-tab active' : 'mode-tab'}
                    type="button"
                    role="tab"
                    aria-selected={mode === 'login'}
                    onClick={() => chooseMode('login')}
                  >
                    Sign in
                  </button>
                  <button
                    className={mode === 'register' ? 'mode-tab active' : 'mode-tab'}
                    type="button"
                    role="tab"
                    aria-selected={mode === 'register'}
                    onClick={() => chooseMode('register')}
                  >
                    Create account
                  </button>
                </div>

                <form className="account-form" onSubmit={handleSubmit}>
                  {mode === 'register' && (
                    <label>
                      Full name
                      <input
                        autoComplete="name"
                        required
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                        placeholder="Your name"
                      />
                    </label>
                  )}
                  <label>
                    Account type
                    <select
                      value={role}
                      onChange={(event) => setRole(event.target.value as AccountRole)}
                    >
                      <option value="patient">Patient</option>
                      {mode === 'login' && <option value="admin">Administrator</option>}
                      <option value="pharmacy">Pharmacy</option>
                      <option value="hospital">Hospital</option>
                    </select>
                  </label>
                  <label>
                    Email address
                    <input
                      autoComplete="email"
                      type="email"
                      required
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      placeholder="you@example.com"
                    />
                  </label>
                  <label>
                    Password
                    <input
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      type="password"
                      minLength={mode === 'register' ? 6 : undefined}
                      required
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      placeholder={mode === 'register' ? 'At least 6 characters' : 'Enter your password'}
                    />
                  </label>
                  {error && <p className="form-message error" role="alert">{error}</p>}
                  {notice && <p className="form-message success" role="status">{notice}</p>}
                  <button className="button button-primary full-width" type="submit" disabled={busy || checkingSession}>
                    {busy ? 'Please wait…' : mode === 'login' ? 'Sign in securely' : 'Create account'}
                  </button>
                  <a
                    className="button button-secondary full-width google-signin"
                    href={`/api/auth/google?role=${encodeURIComponent(role)}`}
                  >
                    Continue with Google
                  </a>
                </form>
                <p className="privacy-note">
                  Your password is sent only to the Healvia server and is stored as a secure hash.
                </p>
              </>
            )}
          </section>
        </section>

        {user && (
          <Dashboard
            user={user}
            onSignOut={() => void handleLogout()}
            signingOut={busy}
          />
        )}

        <section className="triage-section" aria-labelledby="triage-title">
          <div className="triage-intro">
            <p className="eyebrow"><span aria-hidden="true" /> Safety-first symptom guidance</p>
            <h2 id="triage-title">Describe what you’re experiencing.</h2>
            <p>
              Local phrase-based NLP supports a limited symptom vocabulary in
              English, Hindi, Kannada, Marathi, Tamil, and Telugu. It is not a
              trained or clinically validated ML model, cannot diagnose, and
              cannot rule out an emergency.
            </p>
          </div>
          <form className="triage-card" onSubmit={handleTriage}>
            <label htmlFor="symptom-details">What symptoms are concerning you?</label>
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
            <textarea
              id="symptom-details"
              maxLength={2000}
              required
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
              {voiceEnabled ? (
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={voiceRecording ? stopVoiceRecording : () => void startVoiceRecording()}
                  disabled={voiceBusy || (!voiceConsent && !voiceRecording)}
                >
                  {voiceRecording ? 'Stop recording' : voiceBusy ? 'Transcribing…' : 'Record symptoms'}
                </button>
              ) : (
                <p className="voice-unavailable">
                  Voice transcription is not configured. You can type your symptoms instead.
                </p>
              )}
            </div>
            {voiceError && <p className="form-message error" role="alert">{voiceError}</p>}
            <div className="triage-actions">
              <p>Typed symptoms are analyzed locally. Voice transcription is a separate optional feature and may use Google Gemini with your consent. For emergencies, contact local emergency services now.</p>
              <button
                className="button button-primary"
                type="submit"
                disabled={triageBusy || !symptomDetails.trim()}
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

        <section className="transition-banner" aria-label="Migration status">
          <span className="status-dot" aria-hidden="true" />
          <p>
            <strong>Migration in progress.</strong> Account access, symptom
            guidance, nearby care search, pharmacy stock, appointments, and
            orders are available in this preview. The existing Healvia
            application remains the working version while integrations and
            remaining administration tools are moved over and tested.
          </p>
        </section>
      </main>

      <footer className="footer">
        <a className="brand footer-brand" href="/" aria-label="Healvia home">
          <span className="brand-mark" aria-hidden="true">H</span>
          <span>healvia</span>
        </a>
        <p>Healthcare information, with care and caution.</p>
      </footer>
    </div>
  )
}

export default App
