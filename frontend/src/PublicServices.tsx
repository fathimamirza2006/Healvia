import { useState, type FormEvent } from 'react'
import {
  categorizeFacility,
  geocodeLocation,
  getNearbyFacilities,
  searchMedicines,
  type MedicineResult,
  type NearbyFacility,
} from './api'

type Props = {
  kind: 'nearby' | 'medicine'
  onPatientSignIn: () => void
}

function PublicServices({ kind, onPatientSignIn }: Props) {
  const [placeQuery, setPlaceQuery] = useState('')
  const [medicineQuery, setMedicineQuery] = useState('')
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null)
  const [facilities, setFacilities] = useState<NearbyFacility[]>([])
  const [facilityFilter, setFacilityFilter] = useState<'all' | 'hospital' | 'clinic' | 'pharmacy'>('all')
  const [medicines, setMedicines] = useState<MedicineResult[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function loadNearby(lat: number, lng: number) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await getNearbyFacilities(lat, lng)
      setLocation({ lat, lng })
      setFacilities(result.elements)
      if (result.note) setNotice(result.note)
      if (!result.elements.length) setNotice('No nearby facilities were found. Try a larger search area.')
    } catch (requestError: unknown) {
      setError(requestError instanceof Error ? requestError.message : 'Nearby healthcare could not be loaded.')
    } finally {
      setBusy(false)
    }
  }

  function findNearby() {
    setError('')
    setNotice('')
    if (!navigator.geolocation) {
      setError('Location is not available in this browser. Search for a town or place instead.')
      return
    }
    setBusy(true)
    navigator.geolocation.getCurrentPosition(
      (position) => void loadNearby(position.coords.latitude, position.coords.longitude),
      () => {
        setBusy(false)
        setError('Location permission was not granted. Search for a town or place instead.')
      },
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 60000 },
    )
  }

  async function findPlace(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await geocodeLocation(placeQuery)
      const match = result.locations[0]
      if (!match) {
        setNotice('No matching place was found. Try a nearby town or district.')
        return
      }
      setPlaceQuery(match.name)
      await loadNearby(match.lat, match.lng)
    } catch (requestError: unknown) {
      setError(requestError instanceof Error ? requestError.message : 'Place search could not be completed.')
    } finally {
      setBusy(false)
    }
  }

  async function findMedicines(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await searchMedicines(medicineQuery, location ?? undefined)
      setMedicines(result.pharmacies)
      if (!result.pharmacies.length) setNotice('No pharmacy has reported this medicine yet.')
    } catch (requestError: unknown) {
      setError(requestError instanceof Error ? requestError.message : 'Medicine availability could not be loaded.')
    } finally {
      setBusy(false)
    }
  }

  const mapUrl = location
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${location.lng - 0.06}%2C${location.lat - 0.04}%2C${location.lng + 0.06}%2C${location.lat + 0.04}&layer=mapnik&marker=${location.lat}%2C${location.lng}`
    : ''

  return (
    <section className="public-services" aria-labelledby="public-services-title">
      <div className="public-services-heading">
        <p className="eyebrow">{kind === 'nearby' ? 'Care close to you' : 'Local pharmacy availability'}</p>
        <h1 id="public-services-title">
          {kind === 'nearby' ? 'Nearby Healthcare' : 'Medicine Availability'}
        </h1>
        <p>
          {kind === 'nearby'
            ? 'Find hospitals, clinics and pharmacies near your current location or a place you choose.'
            : 'Search medicines reported by participating pharmacies. Availability can change, so call before travelling.'}
        </p>
      </div>

      {kind === 'nearby' ? (
        <>
          <div className="public-service-tools">
            <button className="button button-primary" type="button" onClick={findNearby} disabled={busy}>
              {busy ? 'Searching…' : '📍 Find Near Me'}
            </button>
            <form className="place-search" onSubmit={(event) => void findPlace(event)}>
              <label className="visually-hidden" htmlFor="public-place">Search town or place</label>
              <input
                id="public-place"
                value={placeQuery}
                onChange={(event) => setPlaceQuery(event.target.value)}
                maxLength={100}
                minLength={2}
                required
                placeholder="Town or place"
              />
              <button className="button button-secondary" type="submit" disabled={busy}>Search this place</button>
            </form>
          </div>
          {location && (
            <>
            <div className="inline-actions" aria-label="Filter nearby facilities">
              {(['all', 'hospital', 'clinic', 'pharmacy'] as const).map((category) => (
                <button key={category} className={facilityFilter === category ? 'button button-primary' : 'button button-secondary'} type="button" onClick={() => setFacilityFilter(category)}>
                  {{ all: 'All care', hospital: 'Hospitals', clinic: 'Clinics', pharmacy: 'Pharmacies' }[category]}
                </button>
              ))}
            </div>
            <div className="public-facility-layout">
              <iframe className="facility-map" title="OpenStreetMap nearby healthcare map" src={mapUrl} loading="lazy" />
              <div className="facility-list">
                {facilities.filter((facility) => facilityFilter === 'all' || categorizeFacility(facility) === facilityFilter).map((facility) => (
                  <article className="facility-card" key={facility.key}>
                    <div>
                      <strong>{facility.tags.name || 'Healthcare facility'}</strong>
                      <span>{facility.tags.amenity || 'Healthcare'} · {facility.distance_km} km</span>
                    </div>
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${facility.lat},${facility.lon}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Directions
                    </a>
                  </article>
                ))}
                {!facilities.filter((facility) => facilityFilter === 'all' || categorizeFacility(facility) === facilityFilter).length && !busy && <p>No nearby facilities in this category.</p>}
              </div>
            </div>
            </>
          )}
          {!location && <p className="dashboard-note">Allow location access or search for a town to see nearby care.</p>}
        </>
      ) : (
        <>
          <form className="public-medicine-search" onSubmit={(event) => void findMedicines(event)}>
            <label htmlFor="public-medicine">Medicine name</label>
            <div>
              <input
                id="public-medicine"
                value={medicineQuery}
                onChange={(event) => setMedicineQuery(event.target.value)}
                maxLength={200}
                required
                placeholder="e.g. paracetamol"
              />
              <button className="button button-primary" type="submit" disabled={busy}>
                {busy ? 'Searching…' : 'Search'}
              </button>
            </div>
          </form>
          <div className="result-list">
            {medicines.map((item) => (
              <article className="result-card" key={`${item.pharmacy_id}-${item.medicine_name}`}>
                <div>
                  <h3>{item.pharmacy_name}</h3>
                  <p>{item.medicine_name} · {item.available && item.quantity > 0 ? `${item.quantity} in stock` : 'Out of stock'}</p>
                  <p>{item.address || 'Address not listed'}{item.distance_km !== null ? ` · ${item.distance_km} km away` : ''}</p>
                  {item.phone && <a href={`tel:${item.phone}`}>{item.phone}</a>}
                </div>
                <button className="button button-secondary" type="button" onClick={onPatientSignIn}>
                  Sign in to order
                </button>
              </article>
            ))}
          </div>
        </>
      )}

      {error && <p className="form-message error" role="alert">{error}</p>}
      {notice && <p className="form-message" role="status">{notice}</p>}
    </section>
  )
}

export default PublicServices
