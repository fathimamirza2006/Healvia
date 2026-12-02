import { useEffect, useState } from 'react'
import { getSmsConfig } from './api'

function SmsSupport() {
  const [configuration, setConfiguration] = useState<{ enabled: boolean; number: string } | null>(null)

  useEffect(() => {
    let active = true
    getSmsConfig()
      .then((result) => active && setConfiguration(result))
      .catch(() => active && setConfiguration({ enabled: false, number: '' }))
    return () => { active = false }
  }, [])

  return (
    <section className="public-services" aria-labelledby="sms-support-title">
      <div className="public-services-heading">
        <p className="eyebrow">Help with low connectivity</p>
        <h1 id="sms-support-title">SMS Support</h1>
        <p>Where a Healvia Twilio number is configured, send a text to get basic guidance or check reported medicine stock.</p>
      </div>
      {configuration?.enabled ? (
        <div className="dashboard-panel">
          <p>Text <strong>HELP</strong> for instructions, <strong>MED paracetamol</strong> to check pharmacy reports, or describe symptoms for general urgency guidance.</p>
          <a className="button button-primary" href={`sms:${configuration.number}?body=${encodeURIComponent('HELP')}`}>
            Text {configuration.number}
          </a>
          <p className="dashboard-note">Symptom replies are general guidance, not a diagnosis. For emergencies in India, call 108. SMS and mobile carrier charges may apply.</p>
        </div>
      ) : (
        <div className="dashboard-panel">
          <p>SMS replies are not configured for this Healvia server yet. The service needs an inbound capable Twilio number and a webhook configured at <code>/api/sms/incoming</code>.</p>
          <p className="dashboard-note">Fast2SMS supports outbound messages only. You can use the symptom checker and nearby-care search in this app when you have data access.</p>
        </div>
      )}
    </section>
  )
}

export default SmsSupport
