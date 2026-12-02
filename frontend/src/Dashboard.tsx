import { useEffect, useState, type FormEvent } from 'react'
import {
  categorizeFacility,
  changePassword,
  createUser,
  deleteUser,
  dismissNotification,
  createAppointment,
  createDoctor,
  createHealthRecord,
  createHospital,
  createNotification,
  createOrder,
  createScheme,
  createSupportTicket,
  askSupportAssistant,
  authorizeGoogleAdmin,
  getAppointments,
  getAdminAuthorizations,
  getDoctors,
  getFacilityReports,
  getHealthRecords,
  getHealthRecordPatients,
  getHospitals,
  geocodeLocation,
  getNearbyFacilities,
  getOrders,
  getNotifications,
  getOverview,
  getPharmacyInventory,
  getSchemes,
  getSmsStatus,
  getSupportAssistantStatus,
  getSupportTickets,
  getTriageReviews,
  getUsers,
  markNotificationRead,
  resolveSupportTicket,
  reviewFacilityReport,
  saveTriageReview,
  reportFacilityClosed,
  revokeGoogleAdmin,
  searchMedicines,
  sendTestSms,
  updateAppointmentStatus,
  updateOrderStatus,
  updatePharmacyInventory,
  updateProfile,
  updateUserApproval,
  type Appointment,
  type Doctor,
  type FacilityReport,
  type Hospital,
  type HealviaOrder,
  type HealviaUser,
  type InventoryItem,
  type MedicineResult,
  type NearbyFacility,
  type SupportTicket,
  type TriageReview,
} from './api'
import './Dashboard.css'

type Props = {
  user: HealviaUser
  onUserUpdated: (user: HealviaUser) => void
  onSignOut: () => void
  signingOut: boolean
  initialTab?: 'care' | 'medicines'
}

type Tab =
  | 'overview'
  | 'care'
  | 'medicines'
  | 'appointments'
  | 'orders'
  | 'inventory'
  | 'users'
  | 'directory'
  | 'support'
  | 'sms'
  | 'authorizations'
  | 'facility-reports'
  | 'triage-reviews'
  | 'health-records'
  | 'schemes'
  | 'notifications'
  | 'profile'
type OrderStatus = 'Confirmed' | 'Processing' | 'Shipped' | 'Delivered' | 'Cancelled'
type OverviewStats = {
  users: number
  doctors: number
  hospitals: number
  pharmacies: number
  appointments: number
  medicines: number
  orders: number
  sales: number
}

const orderStatuses: OrderStatus[] = [
  'Confirmed',
  'Processing',
  'Shipped',
  'Delivered',
  'Cancelled',
]

function dashboardTabs(role: HealviaUser['role']): { id: Tab; label: string }[] {
  if (role === 'patient') {
    return [
      { id: 'care', label: 'Nearby care' },
      { id: 'medicines', label: 'Find medicines' },
      { id: 'appointments', label: 'Appointments' },
      { id: 'orders', label: 'Medicine orders' },
      { id: 'health-records', label: 'Health records' },
      { id: 'schemes', label: 'Health schemes' },
      { id: 'notifications', label: 'Notifications' },
      { id: 'support', label: 'Support' },
      { id: 'profile', label: 'Profile & password' },
    ]
  }
  if (role === 'pharmacy') {
    return [
      { id: 'inventory', label: 'My inventory' },
      { id: 'orders', label: 'Orders' },
      { id: 'notifications', label: 'Notifications' },
      { id: 'support', label: 'Support' },
      { id: 'profile', label: 'Profile & password' },
    ]
  }
  if (role === 'hospital') {
    return [
      { id: 'appointments', label: 'Appointments' },
      { id: 'health-records', label: '🗂️ Patient records' },
      { id: 'directory', label: 'Doctors' },
      { id: 'notifications', label: 'Notifications' },
      { id: 'support', label: 'Support' },
      { id: 'profile', label: 'Profile & password' },
    ]
  }
  return [
    { id: 'overview', label: 'Overview' },
    { id: 'users', label: 'Users & approvals' },
    { id: 'appointments', label: 'Appointments' },
    { id: 'orders', label: 'Orders' },
    { id: 'directory', label: 'Care directory' },
    { id: 'facility-reports', label: 'Facility reports' },
    { id: 'triage-reviews', label: 'Triage review' },
    { id: 'schemes', label: 'Health schemes' },
    { id: 'notifications', label: 'Notifications' },
    { id: 'support', label: 'Support tickets' },
    { id: 'sms', label: 'SMS settings' },
    { id: 'authorizations', label: 'Google Admin access' },
    { id: 'profile', label: 'Profile & password' },
  ]
}

function formatDate(value: string | null) {
  if (!value) return '—'
  return value.replace('T', ' ')
}

function Dashboard({ user, onUserUpdated, onSignOut, signingOut, initialTab }: Props) {
  const tabs = dashboardTabs(user.role)
  const [activeTab, setActiveTab] = useState<Tab>(initialTab ?? tabs[0]?.id ?? 'overview')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [loading, setLoading] = useState(false)
  const [overview, setOverview] = useState<Partial<OverviewStats>>({})
  const [facilities, setFacilities] = useState<NearbyFacility[]>([])
  const [facilityFilter, setFacilityFilter] = useState<'all' | 'hospital' | 'clinic' | 'pharmacy'>('all')
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null)
  const [placeQuery, setPlaceQuery] = useState('')
  const [medicineQuery, setMedicineQuery] = useState('')
  const [medicineResults, setMedicineResults] = useState<MedicineResult[]>([])
  const [appointments, setAppointments] = useState<Appointment[]>([])
  const [doctors, setDoctors] = useState<Doctor[]>([])
  const [hospitals, setHospitals] = useState<Hospital[]>([])
  const [orders, setOrders] = useState<HealviaOrder[]>([])
  const [inventory, setInventory] = useState<InventoryItem[]>([])
  const [users, setUsers] = useState<{
    id: number
    name: string
    email: string
    role: string
    org_name: string | null
    status: string | null
  }[]>([])
  const [tickets, setTickets] = useState<SupportTicket[]>([])
  const [assistantEnabled, setAssistantEnabled] = useState(false)
  const [supportQuestion, setSupportQuestion] = useState('')
  const [supportConsent, setSupportConsent] = useState(false)
  const [supportAnswer, setSupportAnswer] = useState('')
  const [ticketSubject, setTicketSubject] = useState('')
  const [ticketMessage, setTicketMessage] = useState('')
  const [smsProvider, setSmsProvider] = useState('')
  const [smsConfigured, setSmsConfigured] = useState(false)
  const [smsAutomaticEnabled, setSmsAutomaticEnabled] = useState(false)
  const [smsLog, setSmsLog] = useState<{
    to_number: string | null
    text: string | null
    status: string | null
    detail: string | null
    created_at: string | null
  }[]>([])
  const [smsTo, setSmsTo] = useState('')
  const [adminBootstrapEmail, setAdminBootstrapEmail] = useState('')
  const [adminAuthorizations, setAdminAuthorizations] = useState<
    { email: string; created_at: string }[]
  >([])
  const [facilityReports, setFacilityReports] = useState<FacilityReport[]>([])
  const [triageReviews, setTriageReviews] = useState<TriageReview[]>([])
  const [reportingFacility, setReportingFacility] = useState('')
  const [healthRecords, setHealthRecords] = useState<{
    id: number
    patient_id: number | null
    patient_code: string | null
    patient_name: string | null
    title: string | null
    record_type: string | null
    date: string | null
    notes: string | null
    hospital: string | null
  }[]>([])
  const [healthRecordPatients, setHealthRecordPatients] = useState<{ id: number; name: string; patient_code: string }[]>([])
  const [schemes, setSchemes] = useState<{
    id: number
    name: string | null
    description: string | null
    eligibility: string | null
  }[]>([])
  const [notifications, setNotifications] = useState<{
    id: number
    title: string | null
    message: string | null
    type: string | null
    date: string | null
    status: string | null
  }[]>([])
  const [authorizationEmail, setAuthorizationEmail] = useState('')
  const [directoryForm, setDirectoryForm] = useState({
    name: '',
    specialty: '',
    hospital: '',
    phone: '',
    email: '',
  })
  const [hospitalForm, setHospitalForm] = useState({
    name: '',
    location: '',
    type: 'Hospital',
    phone: '',
    email: '',
  })
  const [appointmentForm, setAppointmentForm] = useState({
    doctor_id: 0,
    doctor_name: '',
    hospital: '',
    date: '',
    time: '',
    reason: '',
  })
  const [quantity, setQuantity] = useState(1)
  const [stockForm, setStockForm] = useState({
    medicine_name: '',
    available: true,
    quantity: 0,
  })
  const [recordForm, setRecordForm] = useState({
    patient_id: 0,
    title: '',
    record_type: 'Visit',
    date: '',
    notes: '',
  })
  const [schemeForm, setSchemeForm] = useState({
    name: '',
    description: '',
    eligibility: '',
  })
  const [notificationForm, setNotificationForm] = useState({
    title: '',
    message: '',
    type: 'Information',
    target_role: 'all' as 'all' | 'patient' | 'hospital' | 'pharmacy',
  })
  const [profileForm, setProfileForm] = useState({ name: user.name, phone: user.phone ?? '' })
  const [passwordForm, setPasswordForm] = useState({ current_password: '', new_password: '' })
  const [newAccount, setNewAccount] = useState({ name: '', email: '', password: '', phone: '', role: 'patient' as 'patient' | 'pharmacy' | 'hospital' })

  useEffect(() => {
    let active = true
    const load = async () => {
      setLoading(true)
      setError('')
      try {
        const tasks: Promise<unknown>[] = []
        if (user.role === 'admin') {
          tasks.push(getOverview().then((result) => {
            if (active) {
              const { success: _success, ...stats } = result
              setOverview(stats)
            }
          }))
          tasks.push(getUsers().then((result) => active && setUsers(result.users)))
          tasks.push(getSmsStatus().then((result) => {
            if (active) {
              setSmsProvider(result.provider)
              setSmsConfigured(result.configured)
              setSmsAutomaticEnabled(result.automatic_enabled)
              setSmsLog(result.log)
            }
          }))
          tasks.push(getAdminAuthorizations().then((result) => {
            if (active) {
              setAdminBootstrapEmail(result.bootstrap_email)
              setAdminAuthorizations(result.authorizations)
            }
          }))
          tasks.push(getFacilityReports().then((result) => active && setFacilityReports(result.reports)))
        }
        if (user.role === 'patient' || user.role === 'hospital' || user.role === 'admin') {
          tasks.push(
            getAppointments().then((result) => active && setAppointments(result.appointments)),
            getDoctors().then((result) => active && setDoctors(result.doctors)),
          )
        }
        if (user.role === 'hospital' || user.role === 'admin') {
          tasks.push(getHospitals().then((result) => active && setHospitals(result.hospitals)))
        }
        if (user.role === 'patient' || user.role === 'pharmacy' || user.role === 'admin') {
          tasks.push(getOrders().then((result) => active && setOrders(result.orders)))
        }
        if (user.role === 'pharmacy' && user.ref_id) {
          tasks.push(
            getPharmacyInventory(user.ref_id).then(
              (result) => active && setInventory(result.inventory),
            ),
          )
        }
        tasks.push(
          getSchemes().then((result) => active && setSchemes(result.schemes)),
          getNotifications().then((result) => active && setNotifications(result.notifications)),
        )
        if (user.role === 'patient') {
          tasks.push(
            getHealthRecords().then((result) => active && setHealthRecords(result.records)),
          )
        }
        if (user.role === 'hospital') {
          tasks.push(
            getHealthRecords().then((result) => active && setHealthRecords(result.records)),
            getHealthRecordPatients().then((result) => active && setHealthRecordPatients(result.patients)),
          )
        }
        tasks.push(getSupportTickets().then((result) => active && setTickets(result.tickets)))
        tasks.push(
          getSupportAssistantStatus().then(
            (result) => active && setAssistantEnabled(result.enabled),
          ),
        )
        await Promise.all(tasks)
      } catch (requestError: unknown) {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : 'Unable to load your Healvia dashboard.',
          )
        }
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => {
      active = false
    }
  }, [user.ref_id, user.role])

  useEffect(() => {
    if (user.role !== 'hospital') return
    const refreshHospitalInbox = () => {
      void getAppointments().then((result) => setAppointments(result.appointments)).catch(() => undefined)
      void getNotifications().then((result) => setNotifications(result.notifications)).catch(() => undefined)
      void getHealthRecords().then((result) => setHealthRecords(result.records)).catch(() => undefined)
      void getHealthRecordPatients().then((result) => setHealthRecordPatients(result.patients)).catch(() => undefined)
    }
    const timer = window.setInterval(refreshHospitalInbox, 12000)
    return () => window.clearInterval(timer)
  }, [user.role])

  useEffect(() => {
    if (user.role !== 'patient' || activeTab !== 'health-records') return
    const refreshPatientRecords = () => {
      void getHealthRecords().then((result) => setHealthRecords(result.records)).catch(() => undefined)
    }
    refreshPatientRecords()
    const timer = window.setInterval(refreshPatientRecords, 12000)
    return () => window.clearInterval(timer)
  }, [activeTab, user.role])

  useEffect(() => {
    if (user.role !== 'admin' || activeTab !== 'triage-reviews') return
    let active = true
    setLoading(true)
    setError('')
    getTriageReviews()
      .then((result) => {
        if (active) setTriageReviews(result.reviews)
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : 'Triage review requests could not be loaded.',
          )
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [activeTab, user.role])

  async function loadNearby(lat: number, lng: number) {
    const currentLocation = { lat, lng }
    setLocation(currentLocation)
    setError('')
    setNotice('')
    setLoading(true)
    try {
      const result = await getNearbyFacilities(currentLocation.lat, currentLocation.lng)
      setFacilities(result.elements)
      if (result.elements.length === 0) setNotice('No nearby facilities were found in this search area.')
      if (result.note) setNotice(result.note)
    } catch (requestError: unknown) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Nearby care could not be loaded. Please try again.',
      )
    } finally {
      setLoading(false)
    }

  }

  async function handleTriageReview(event: FormEvent<HTMLFormElement>, reviewId: number) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const label = formData.get('label')
    if (label !== 'low' && label !== 'consultation' && label !== 'urgent') {
      setError('Choose a valid review category.')
      return
    }
    setError('')
    setNotice('')
    try {
      await saveTriageReview(reviewId, {
        label,
        clinician_reviewed: formData.get('clinician_reviewed') === 'on',
      })
      const result = await getTriageReviews()
      setTriageReviews(result.reviews)
      setNotice('The clinician-reviewed category was saved for future offline evaluation only.')
    } catch (requestError: unknown) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'The triage review could not be saved.',
      )
    }
  }

  async function reportClosedFacility(facility: NearbyFacility) {
    setError('')
    setNotice('')
    setReportingFacility(facility.key)
    try {
      const result = await reportFacilityClosed({
        osm_key: facility.key,
        name: facility.tags.name || 'Healthcare facility',
      })
      setNotice(result.message)
    } catch (requestError: unknown) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Facility report could not be submitted.',
      )
    } finally {
      setReportingFacility('')
    }
  }

  async function handleFacilityReview(
    report: FacilityReport,
    status: 'hidden' | 'dismissed',
  ) {
    setError('')
    setNotice('')
    try {
      await reviewFacilityReport(report.osm_key, status)
      const refreshed = await getFacilityReports()
      setFacilityReports(refreshed.reports)
      setNotice(status === 'hidden' ? 'Facility hidden from nearby search.' : 'Facility report dismissed.')
    } catch (requestError: unknown) {
      setError(
        requestError instanceof Error ? requestError.message : 'Facility report could not be reviewed.',
      )
    }
  }

  function findNearby() {
    setError('')
    setNotice('')
    if (!navigator.geolocation) {
      setError('Location is not available in this browser. Try a browser with location access.')
      return
    }
    setLoading(true)
    navigator.geolocation.getCurrentPosition(
      (position) => void loadNearby(position.coords.latitude, position.coords.longitude),
      () => {
        setLoading(false)
        setError('Location permission was not granted. Allow location access and try again.')
      },
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 60000 },
    )
  }

  async function findPlace(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setNotice('')
    setLoading(true)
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
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Place search could not be completed.',
      )
    } finally {
      setLoading(false)
    }
  }

  async function searchMedicine(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setNotice('')
    setLoading(true)
    try {
      const result = await searchMedicines(medicineQuery, location ?? undefined)
      setMedicineResults(result.pharmacies)
      if (result.pharmacies.length === 0) setNotice('No pharmacy has reported this medicine yet.')
    } catch (requestError: unknown) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Medicine availability could not be loaded.',
      )
    } finally {
      setLoading(false)
    }
  }

  async function bookAppointment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setNotice('')
    setLoading(true)
    try {
      const { doctor_id, ...details } = appointmentForm
      const result = await createAppointment({ ...details, doctor_id })
      setAppointments((current) => [result.appointment, ...current])
      setNotice(result.message)
      setAppointmentForm({ doctor_id: 0, doctor_name: '', hospital: '', date: '', time: '', reason: '' })
    } catch (requestError: unknown) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Appointment request could not be sent.',
      )
    } finally {
      setLoading(false)
    }
  }

  async function placeOrder(pharmacy: MedicineResult) {
    setError('')
    setNotice('')
    setLoading(true)
    try {
      const result = await createOrder({
        pharmacy_id: pharmacy.pharmacy_id,
        medicine: pharmacy.medicine_name,
        quantity,
      })
      setOrders((current) => [result.order, ...current])
      setNotice(result.message)
    } catch (requestError: unknown) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'The order could not be placed.',
      )
    } finally {
      setLoading(false)
    }
  }

  async function changeAppointmentStatus(
    appointment: Appointment,
    status: 'Confirmed' | 'Rejected',
  ) {
    setError('')
    setNotice('')
    try {
      const result = await updateAppointmentStatus(appointment.id, status)
      setAppointments((current) =>
        current.map((item) => (item.id === appointment.id ? result.appointment : item)),
      )
      setNotice(`Appointment ${status.toLowerCase()}.`)
    } catch (requestError: unknown) {
      setError(
        requestError instanceof Error ? requestError.message : 'Appointment update failed.',
      )
    }
  }

  async function changeOrderStatus(order: HealviaOrder, status: OrderStatus) {
    setError('')
    setNotice('')
    try {
      const result = await updateOrderStatus(order.id, status)
      setOrders((current) =>
        current.map((item) => (item.id === order.id ? result.order : item)),
      )
      setNotice(`Order marked ${status.toLowerCase()}.`)
    } catch (requestError: unknown) {
      setError(requestError instanceof Error ? requestError.message : 'Order update failed.')
    }
  }

  async function saveInventory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!user.ref_id) {
      setError('Your pharmacy account is not linked to an approved pharmacy yet.')
      return
    }
    setError('')
    setNotice('')
    setLoading(true)
    try {
      const result = await updatePharmacyInventory({
        pharmacy_id: user.ref_id,
        ...stockForm,
      })
      const updated = await getPharmacyInventory(user.ref_id)
      setInventory(updated.inventory)
      setNotice(result.message)
      setStockForm({ medicine_name: '', available: true, quantity: 0 })
    } catch (requestError: unknown) {
      setError(
        requestError instanceof Error ? requestError.message : 'Inventory update failed.',
      )
    } finally {
      setLoading(false)
    }
  }

  async function addHealthRecord(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setNotice('')
    try {
      await createHealthRecord(recordForm)
      const refreshed = await getHealthRecords()
      setHealthRecords(refreshed.records)
      setRecordForm({ patient_id: 0, title: '', record_type: 'Visit', date: '', notes: '' })
      setNotice('Health record added to the patient account.')
    } catch (requestError: unknown) {
      setError(requestError instanceof Error ? requestError.message : 'Health record could not be saved.')
    }
  }

  async function addScheme(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setNotice('')
    try {
      await createScheme(schemeForm)
      const refreshed = await getSchemes()
      setSchemes(refreshed.schemes)
      setSchemeForm({ name: '', description: '', eligibility: '' })
      setNotice('Health scheme added.')
    } catch (requestError: unknown) {
      setError(requestError instanceof Error ? requestError.message : 'Health scheme could not be added.')
    }
  }

  async function addNotification(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setNotice('')
    try {
      await createNotification(notificationForm)
      const refreshed = await getNotifications()
      setNotifications(refreshed.notifications)
      setNotificationForm({ title: '', message: '', type: 'Information', target_role: 'all' })
      setNotice('Notification sent.')
    } catch (requestError: unknown) {
      setError(requestError instanceof Error ? requestError.message : 'Notification could not be sent.')
    }
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setNotice('')
    try {
      const result = await updateProfile(profileForm)
      onUserUpdated(result.user)
      setNotice('Profile saved.')
    } catch (requestError: unknown) {
      setError(requestError instanceof Error ? requestError.message : 'Profile could not be saved.')
    }
  }

  async function savePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setNotice('')
    try {
      await changePassword(passwordForm)
      setPasswordForm({ current_password: '', new_password: '' })
      setNotice('Password changed.')
    } catch (requestError: unknown) {
      setError(requestError instanceof Error ? requestError.message : 'Password could not be changed.')
    }
  }

  async function markRead(id: number) {
    setError('')
    try {
      await markNotificationRead(id)
      setNotifications((current) => current.map((item) => item.id === id ? { ...item, status: 'Read' } : item))
    } catch (requestError: unknown) {
      setError(requestError instanceof Error ? requestError.message : 'Notification could not be updated.')
    }
  }

  async function dismissNotice(id: number) {
    setError('')
    try {
      await dismissNotification(id)
      setNotifications((current) => current.filter((item) => item.id !== id))
    } catch (requestError: unknown) {
      setError(requestError instanceof Error ? requestError.message : 'Notification could not be dismissed.')
    }
  }

  async function handleUserApproval(id: number, decision: 'approve' | 'reject') {
    setError('')
    setNotice('')
    try {
      const result = await updateUserApproval(id, decision)
      const refreshed = await getUsers()
      setUsers(refreshed.users)
      setNotice(result.message ?? `Account ${decision}d.`)
    } catch (requestError: unknown) {
      setError(requestError instanceof Error ? requestError.message : 'Account update failed.')
    }
  }

  async function addUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setNotice('')
    try {
      await createUser(newAccount)
      const refreshed = await getUsers()
      setUsers(refreshed.users)
      setNewAccount({ name: '', email: '', password: '', phone: '', role: 'patient' })
      setNotice('Account created.')
    } catch (requestError: unknown) {
      setError(requestError instanceof Error ? requestError.message : 'Account could not be created.')
    }
  }

  async function removeUser(accountId: number, accountName: string) {
    if (!window.confirm(`Delete the account for ${accountName}? This cannot be undone.`)) return
    setError('')
    setNotice('')
    try {
      await deleteUser(accountId)
      setUsers((current) => current.filter((account) => account.id !== accountId))
      setNotice('Account deleted.')
    } catch (requestError: unknown) {
      setError(requestError instanceof Error ? requestError.message : 'Account could not be deleted.')
    }
  }

  async function handleSupportTicket(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setNotice('')
    try {
      await createSupportTicket({ subject: ticketSubject, message: ticketMessage })
      const refreshed = await getSupportTickets()
      setTickets(refreshed.tickets)
      setTicketSubject('')
      setTicketMessage('')
      setNotice('Your support ticket was sent.')
    } catch (requestError: unknown) {
      setError(requestError instanceof Error ? requestError.message : 'Support ticket could not be sent.')
    }
  }

  async function askAssistant(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setNotice('')
    setSupportAnswer('')
    try {
      const result = await askSupportAssistant({
        question: supportQuestion,
        language: 'English',
        consent: supportConsent,
      })
      setSupportAnswer(result.answer)
      setSupportQuestion('')
      if (result.ticket_created) {
        const refreshed = await getSupportTickets()
        setTickets(refreshed.tickets)
      }
    } catch (requestError: unknown) {
      setError(requestError instanceof Error ? requestError.message : 'The support assistant is unavailable.')
    }
  }

  async function handleResolveTicket(ticket: SupportTicket) {
    setError('')
    setNotice('')
    try {
      await resolveSupportTicket(ticket.id)
      const refreshed = await getSupportTickets()
      setTickets(refreshed.tickets)
      setNotice('Support ticket resolved.')
    } catch (requestError: unknown) {
      setError(requestError instanceof Error ? requestError.message : 'Ticket could not be resolved.')
    }
  }

  const appointmentsByStatus = appointments.reduce<Record<string, number>>((counts, appointment) => {
    const status = appointment.status || 'Unknown'
    counts[status] = (counts[status] ?? 0) + 1
    return counts
  }, {})
  const usersByRole = users.reduce<Record<string, number>>((counts, account) => {
    counts[account.role] = (counts[account.role] ?? 0) + 1
    return counts
  }, {})

  async function handleSmsTest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setNotice('')
    try {
      const result = await sendTestSms(smsTo)
      setNotice(`${result.status}: ${result.message}`)
      const refreshed = await getSmsStatus()
      setSmsLog(refreshed.log)
      setSmsProvider(refreshed.provider)
      setSmsConfigured(refreshed.configured)
      setSmsAutomaticEnabled(refreshed.automatic_enabled)
    } catch (requestError: unknown) {
      setError(requestError instanceof Error ? requestError.message : 'SMS test failed.')
    }
  }

  async function addGoogleAdmin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setNotice('')
    try {
      const result = await authorizeGoogleAdmin(authorizationEmail)
      const refreshed = await getAdminAuthorizations()
      setAdminAuthorizations(refreshed.authorizations)
      setAuthorizationEmail('')
      setNotice(result.message)
    } catch (requestError: unknown) {
      setError(requestError instanceof Error ? requestError.message : 'Admin authorization failed.')
    }
  }

  async function removeGoogleAdmin(email: string) {
    setError('')
    setNotice('')
    try {
      await revokeGoogleAdmin(email)
      const refreshed = await getAdminAuthorizations()
      setAdminAuthorizations(refreshed.authorizations)
      setNotice(`Admin access removed for ${email}.`)
    } catch (requestError: unknown) {
      setError(requestError instanceof Error ? requestError.message : 'Admin access could not be removed.')
    }
  }

  async function addDoctor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setNotice('')
    try {
      await createDoctor(directoryForm)
      const refreshed = await getDoctors()
      setDoctors(refreshed.doctors)
      setDirectoryForm({ name: '', specialty: '', hospital: '', phone: '', email: '' })
      setNotice('Doctor added to the directory.')
    } catch (requestError: unknown) {
      setError(requestError instanceof Error ? requestError.message : 'Doctor could not be added.')
    }
  }

  async function addHospital(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setNotice('')
    try {
      await createHospital(hospitalForm)
      const refreshed = await getHospitals()
      setHospitals(refreshed.hospitals)
      setHospitalForm({ name: '', location: '', type: 'Hospital', phone: '', email: '' })
      setNotice('Hospital added to the directory.')
    } catch (requestError: unknown) {
      setError(requestError instanceof Error ? requestError.message : 'Hospital could not be added.')
    }
  }

  const mapUrl = location
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${location.lng - 0.06}%2C${location.lat - 0.04}%2C${location.lng + 0.06}%2C${location.lat + 0.04}&layer=mapnik&marker=${location.lat}%2C${location.lng}`
    : ''

  return (
    <section className="dashboard" aria-labelledby="dashboard-title">
      <div className="dashboard-heading">
        <div>
          <p className="eyebrow">Healvia workspace</p>
          <h1 id="dashboard-title">Hello, {user.name}</h1>
          <p className="dashboard-subtitle">
            {user.org_name ? `${user.org_name} · ` : ''}{user.role}
          </p>
        </div>
        <button className="button button-secondary" type="button" onClick={onSignOut} disabled={signingOut}>
          {signingOut ? 'Please wait...' : 'Sign out'}
        </button>
      </div>

      <nav className="dashboard-tabs" aria-label="Dashboard sections">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            className={activeTab === tab.id ? 'dashboard-tab active' : 'dashboard-tab'}
            type="button"
            aria-current={activeTab === tab.id ? 'page' : undefined}
            onClick={() => {
              setActiveTab(tab.id)
              setError('')
              setNotice('')
            }}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {error && <p className="form-message error" role="alert">{error}</p>}
      {notice && <p className="form-message success" role="status">{notice}</p>}
      {loading && <p className="dashboard-loading" role="status">Loading Healvia...</p>}

      {activeTab === 'overview' && user.role === 'admin' && (
        <div className="dashboard-panel">
          <h2>Platform overview</h2>
          <div className="stat-grid">
            {Object.entries(overview).map(([label, value]) => (
              <article className="stat-card" key={label}>
                <span>{label.replaceAll('_', ' ')}</span>
                <strong>{value.toLocaleString()}</strong>
              </article>
            ))}
          </div>
          <div className="result-list">
            <article className="result-card">
              <div>
                <h3>Appointments by status</h3>
                <p>{Object.entries(appointmentsByStatus).map(([status, count]) => `${status}: ${count}`).join('·') || 'No appointments yet.'}</p>
              </div>
            </article>
            <article className="result-card">
              <div>
                <h3>Accounts by role</h3>
                <p>{Object.entries(usersByRole).map(([role, count]) => `${role}: ${count}`).join('·') || 'No accounts yet.'}</p>
              </div>
            </article>
            <article className="result-card">
              <div>
                <h3>Sales from non-cancelled orders</h3>
                <p>₹{Number(overview.sales ?? 0).toLocaleString()}</p>
              </div>
            </article>
          </div>
          <p className="dashboard-note">This view reports data in the PostgreSQL database.</p>
        </div>
      )}

      {activeTab === 'users' && user.role === 'admin' && (
        <div className="dashboard-panel">
          <h2>Users and provider approvals</h2>
          <form className="dashboard-form" onSubmit={(event) => void addUser(event)}>
            <label>
              Name or facility name
              <input required maxLength={200} value={newAccount.name} onChange={(event) => setNewAccount({ ...newAccount, name: event.target.value })} />
            </label>
            <label>
              Email
              <input required type="email" maxLength={320} value={newAccount.email} onChange={(event) => setNewAccount({ ...newAccount, email: event.target.value })} />
            </label>
            <label>
              Temporary password
              <input required type="password" minLength={6} maxLength={1024} value={newAccount.password} onChange={(event) => setNewAccount({ ...newAccount, password: event.target.value })} />
            </label>
            <label>
              Phone
              <input type="tel" maxLength={50} value={newAccount.phone} onChange={(event) => setNewAccount({ ...newAccount, phone: event.target.value })} />
            </label>
            <label>
              Account type
              <select value={newAccount.role} onChange={(event) => setNewAccount({ ...newAccount, role: event.target.value as typeof newAccount.role })}>
                <option value="patient">Patient</option>
                <option value="hospital">Hospital</option>
                <option value="pharmacy">Pharmacy</option>
              </select>
            </label>
            <button className="button button-primary" type="submit">Create account</button>
          </form>
          <div className="result-list">
            {users.map((account) => (
              <article className="result-card" key={account.id}>
                <div>
                  <h3>{account.name} · {account.status}</h3>
                  <p>{account.email} · {account.role}{account.org_name ? ` ? ${account.org_name}` : ''}</p>
                </div>
                {account.status === 'Pending' && account.role !== 'admin' && (
                  <div className="inline-actions">
                    <button className="button button-primary" type="button" onClick={() => void handleUserApproval(account.id, 'approve')}>Approve</button>
                    <button className="text-button" type="button" onClick={() => void handleUserApproval(account.id, 'reject')}>Reject</button>
                  </div>
                )}
                {account.role !== 'admin' && account.id !== user.id && (
                  <button className="text-button" type="button" onClick={() => void removeUser(account.id, account.name)}>Delete account</button>
                )}

              </article>
            ))}
            {!users.length && <p>No users to show.</p>}
          </div>
        </div>
      )}

      {activeTab === 'triage-reviews' && user.role === 'admin' && (
        <div className="dashboard-panel">
          <h2>Unrecognized symptom submissions</h2>
          <p>
            Users who opted in shared these texts for review. Only a qualified
            clinician should assign a category. Saved labels are not used to
            train the demo model automatically.
          </p>
          <div className="result-list">
            {triageReviews.map((review) => (
              <article className="result-card" key={review.id}>
                <div>
                  <h3>Submission #{review.id} · {review.status}</h3>
                  <p>{review.language} · Submitted {formatDate(review.created_at)}</p>
                  <p>{review.symptom_text}</p>
                  {review.status === 'reviewed' && (
                    <p>
                      Clinician-reviewed category: {review.label} · {formatDate(review.reviewed_at)}
                    </p>
                  )}
                </div>
                {review.status === 'pending' && (
                  <form
                    className="dashboard-form triage-review-form"
                    onSubmit={(event) => void handleTriageReview(event, review.id)}
                  >
                    <label>
                      Clinician-reviewed category
                      <select name="label" defaultValue="" required>
                        <option value="" disabled>Choose a category</option>
                        <option value="low">Low Urgency</option>
                        <option value="consultation">Medical Consultation Recommended</option>
                        <option value="urgent">Urgent Care Required</option>
                      </select>
                    </label>
                    <label className="review-attestation">
                      <input name="clinician_reviewed" type="checkbox" required />
                      A qualified clinician has reviewed this submission.
                    </label>
                    <button className="button button-primary" type="submit">
                      Save review label
                    </button>
                  </form>
                )}
              </article>
            ))}
            {!triageReviews.length && <p>No consented submissions are awaiting review.</p>}
          </div>
        </div>
      )}

      {activeTab === 'directory' && (user.role === 'admin' || user.role === 'hospital') && (
        <div className="dashboard-panel">
          <h2>Care directory</h2>
          <h3>Doctors</h3>
          <div className="result-list">
            {doctors.map((doctor) => (
              <article className="result-card" key={doctor.id}>
                <div>
                  <strong>{doctor.name}</strong>
                  <p>{doctor.specialty || 'General care'}{doctor.hospital ? ` ? ${doctor.hospital}` : ''}</p>
                </div>
              </article>
            ))}
            {!doctors.length && <p>No doctors are listed yet.</p>}
          </div>
          <form className="dashboard-form" onSubmit={(event) => void addDoctor(event)}>
            <label>
              Doctor name
              <input required maxLength={200} value={directoryForm.name} onChange={(event) => setDirectoryForm({ ...directoryForm, name: event.target.value })} />
            </label>
            <label>
              Specialty
              <input maxLength={200} value={directoryForm.specialty} onChange={(event) => setDirectoryForm({ ...directoryForm, specialty: event.target.value })} />
            </label>
            {user.role === 'admin' && (
              <label>
                Hospital
                <input maxLength={200} value={directoryForm.hospital} onChange={(event) => setDirectoryForm({ ...directoryForm, hospital: event.target.value })} />
              </label>
            )}
            <label>
              Phone (optional)
              <input type="tel" maxLength={50} value={directoryForm.phone} onChange={(event) => setDirectoryForm({ ...directoryForm, phone: event.target.value })} />
            </label>
            <button className="button button-primary" type="submit">Add doctor</button>
          </form>

          {user.role === 'admin' && (
            <>
              <h3>Hospitals</h3>
              <div className="result-list">
                {hospitals.map((hospital) => (
                  <article className="result-card" key={hospital.id}>
                    <div><strong>{hospital.name}</strong><p>{hospital.location || 'Location not listed'}</p></div>
                  </article>
                ))}
                {!hospitals.length && <p>No hospitals are listed yet.</p>}
              </div>
              <form className="dashboard-form" onSubmit={(event) => void addHospital(event)}>
                <label>
                  Hospital name
                  <input required maxLength={200} value={hospitalForm.name} onChange={(event) => setHospitalForm({ ...hospitalForm, name: event.target.value })} />
                </label>
                <label>
                  Location
                  <input maxLength={500} value={hospitalForm.location} onChange={(event) => setHospitalForm({ ...hospitalForm, location: event.target.value })} />
                </label>
                <label>
                  Phone
                  <input type="tel" maxLength={50} value={hospitalForm.phone} onChange={(event) => setHospitalForm({ ...hospitalForm, phone: event.target.value })} />
                </label>
                <label>
                  Email
                  <input type="email" maxLength={320} value={hospitalForm.email} onChange={(event) => setHospitalForm({ ...hospitalForm, email: event.target.value })} />
                </label>
                <button className="button button-primary" type="submit">Add hospital</button>
              </form>
            </>
          )}
        </div>
      )}

      {activeTab === 'support' && (
        <div className="dashboard-panel">
          <h2>{user.role === 'admin' ? 'Support tickets' : 'Contact support'}</h2>
          <p>For medical concerns, use the symptom guidance or contact a qualified healthcare professional.</p>
          <form className="dashboard-form support-form" onSubmit={(event) => void askAssistant(event)}>
            <label className="wide-field">
              Ask about using Healvia
              <textarea
                rows={3}
                maxLength={800}
                value={supportQuestion}
                onChange={(event) => setSupportQuestion(event.target.value)}
                placeholder="App-use questions only. Do not include personal or medical details."
                required
              />
            </label>
            <label className="consent-field">
              <input
                type="checkbox"
                checked={supportConsent}
                onChange={(event) => setSupportConsent(event.target.checked)}
              />
              I consent to send this app-use question to Google for an AI answer.
            </label>
            <p className="wide-field dashboard-note">
              {assistantEnabled
                ? 'AI answers are limited to Healvia help information. Questions that may be medical are not sent to Google.'
                : 'The AI assistant is disabled. You can still send a support ticket below.'}
            </p>
            <button className="button button-primary" type="submit" disabled={!assistantEnabled}>
              Ask support assistant
            </button>
          </form>
          {supportAnswer && <p className="assistant-answer" role="status">{supportAnswer}</p>}

          {user.role !== 'admin' && (
            <>
              <h3>Send a support ticket</h3>
              <form className="dashboard-form support-form" onSubmit={(event) => void handleSupportTicket(event)}>
                <label>
                  Subject
                  <input required maxLength={120} value={ticketSubject} onChange={(event) => setTicketSubject(event.target.value)} />
                </label>
                <label className="wide-field">
                  Message
                  <textarea required rows={4} maxLength={2000} value={ticketMessage} onChange={(event) => setTicketMessage(event.target.value)} />
                </label>
                <button className="button button-primary" type="submit">Send ticket</button>
              </form>
            </>
          )}

          <h3>{user.role === 'admin' ? 'All tickets' : 'Your tickets'}</h3>
          <div className="result-list">
            {tickets.map((ticket) => (
              <article className="result-card" key={ticket.id}>
                <div>
                  <h3>{ticket.subject || 'Support request'} · {ticket.status}</h3>
                  {user.role === 'admin' && <p>{ticket.name || 'User'} · {ticket.role}</p>}
                  <p>{ticket.message}</p>
                  <p>{formatDate(ticket.created_at)}</p>
                </div>
                {user.role === 'admin' && ticket.status !== 'Resolved' && (
                  <button className="button button-secondary" type="button" onClick={() => void handleResolveTicket(ticket)}>Resolve</button>
                )}
              </article>
            ))}
            {!tickets.length && !loading && <p>No support tickets yet.</p>}
          </div>
        </div>
      )}

      {activeTab === 'sms' && user.role === 'admin' && (
        <div className="dashboard-panel">
          <h2>SMS settings</h2>
          <p>Provider: <strong>{smsProvider}</strong> · {smsConfigured ? 'Configured' : 'Not configured'}</p>
          <p className="dashboard-note">
            A test sends one SMS and may use paid provider credits. Automated notices are{' '}
            {smsAutomaticEnabled ? 'enabled and may send messages for supported workflows.' : 'disabled.'}
            {' '}Change `HEALVIA_AUTO_SMS_ENABLED` in the server environment to manage this setting.
          </p>
          <form className="dashboard-form sms-form" onSubmit={(event) => void handleSmsTest(event)}>
            <label>
              Phone number for this test
              <input required type="tel" maxLength={50} value={smsTo} onChange={(event) => setSmsTo(event.target.value)} placeholder="Number that can receive SMS" />
            </label>
            <button className="button button-primary" type="submit">Send one test SMS</button>
          </form>
          <div className="result-list">
            {smsLog.map((entry, index) => (
              <article className="result-card" key={`${entry.created_at}-${index}`}>
                <div>
                  <strong>{entry.status} · {entry.to_number}</strong>
                  <p>{entry.detail}</p>
                  <p>{formatDate(entry.created_at)}</p>
                </div>
              </article>
            ))}
            {!smsLog.length && <p>No SMS test attempts yet.</p>}
          </div>
        </div>
      )}

      {activeTab === 'authorizations' && user.role === 'admin' && (
        <div className="dashboard-panel">
          <h2>Google Admin access</h2>
          <p>Bootstrap Admin: {adminBootstrapEmail || 'Not configured'}</p>
          <p className="dashboard-note">Only authorize Google accounts you trust. Users must sign in with a verified matching email.</p>
          <form className="dashboard-form" onSubmit={(event) => void addGoogleAdmin(event)}>
            <label>
              Google account email
              <input required type="email" maxLength={320} value={authorizationEmail} onChange={(event) => setAuthorizationEmail(event.target.value)} />
            </label>
            <button className="button button-primary" type="submit">Authorize Admin</button>
          </form>
          <div className="result-list">
            {adminAuthorizations.map((authorization) => (
              <article className="result-card" key={authorization.email}>
                <div>
                  <strong>{authorization.email}</strong>
                  <p>Authorized {formatDate(authorization.created_at)}</p>
                </div>
                <button className="text-button" type="button" onClick={() => void removeGoogleAdmin(authorization.email)}>Revoke</button>
              </article>
            ))}
            {!adminAuthorizations.length && <p>No additional Google Admin accounts are authorized.</p>}
          </div>
        </div>
      )}

      {activeTab === 'facility-reports' && user.role === 'admin' && (
        <div className="dashboard-panel">
          <h2>Facility closure reports</h2>
          <p>Two distinct user reports create a review. A facility stays visible until an Admin hides it.</p>
          <div className="result-list">
            {facilityReports.map((report) => (
              <article className="result-card" key={report.osm_key}>
                <div>
                  <h3>{report.name} · {report.status}</h3>
                  <p>{report.report_count} reports ? {report.osm_key}</p>
                  <p>Reported {formatDate(report.reported_at)}</p>
                </div>
                <div className="inline-actions">
                  {report.status !== 'hidden' && (
                    <button className="button button-primary" type="button" onClick={() => void handleFacilityReview(report, 'hidden')}>Hide facility</button>
                  )}
                  {report.status !== 'dismissed' && (
                    <button className="text-button" type="button" onClick={() => void handleFacilityReview(report, 'dismissed')}>Dismiss / restore</button>
                  )}
                </div>
              </article>
            ))}
            {!facilityReports.length && <p>No facility reports need review.</p>}
          </div>
        </div>
      )}

      {activeTab === 'health-records' && (user.role === 'patient' || user.role === 'hospital') && (
        <div className="dashboard-panel">
          <h2>{user.role === 'patient' ? 'Your health records' : 'Patient health records'}</h2>
          {user.role === 'patient' && <p>Records entered by your hospital or care provider appear here. You can view them, but only a hospital can add records.</p>}
          {user.role === 'hospital' && (
            <form className="dashboard-form" onSubmit={(event) => void addHealthRecord(event)}>
              <label>
                Patient
                <select required value={recordForm.patient_id || ''} onChange={(event) => setRecordForm({ ...recordForm, patient_id: Number(event.target.value) })}>
                  <option value="" disabled>Select a patient</option>
                  {healthRecordPatients.map((patient) => <option key={patient.id} value={patient.id}>{patient.name} · {patient.patient_code}</option>)}
                </select>
              </label>
              <label>
                Record title
                <input required maxLength={200} value={recordForm.title} onChange={(event) => setRecordForm({ ...recordForm, title: event.target.value })} />
              </label>
              <label>
                Record type
                <input required maxLength={100} value={recordForm.record_type} onChange={(event) => setRecordForm({ ...recordForm, record_type: event.target.value })} />
              </label>
              <label>
                Date
                <input required type="date" value={recordForm.date} onChange={(event) => setRecordForm({ ...recordForm, date: event.target.value })} />
              </label>
              <label className="wide-field">
                Notes
                <textarea rows={3} maxLength={4000} value={recordForm.notes} onChange={(event) => setRecordForm({ ...recordForm, notes: event.target.value })} />
              </label>
              <button className="button button-primary" type="submit" disabled={loading || !healthRecordPatients.length}>Add record to patient account</button>
              {!healthRecordPatients.length && <p>No patients linked to this hospital yet. A patient must have an appointment here first.</p>}
            </form>
          )}
          <div className="result-list">
            {healthRecords.map((record) => (
              <article className="result-card" key={record.id}>
                <div>
                  {user.role === 'hospital' && <h3>{record.patient_name || 'Patient'}{record.patient_code ? ` · ${record.patient_code}` : ''}</h3>}
                  <h3>{record.title || 'Health record'}</h3>
                  <p>{record.record_type || 'Record'} - {formatDate(record.date)}</p>
                  {user.role === 'patient' && <p>Entered by {record.hospital || 'your care provider'}</p>}
                  {record.notes && <p>{record.notes}</p>}
                </div>
              </article>
            ))}
            {!healthRecords.length && !loading && <p>No health records have been added yet.</p>}
          </div>
        </div>
      )}

      {activeTab === 'schemes' && (
        <div className="dashboard-panel">
          <h2>Health schemes</h2>
          <p>Review scheme details and eligibility with the official provider before applying.</p>
          {user.role === 'admin' && (
            <form className="dashboard-form" onSubmit={(event) => void addScheme(event)}>
              <label>
                Scheme name
                <input required maxLength={200} value={schemeForm.name} onChange={(event) => setSchemeForm({ ...schemeForm, name: event.target.value })} />
              </label>
              <label className="wide-field">
                Description
                <textarea rows={3} maxLength={4000} value={schemeForm.description} onChange={(event) => setSchemeForm({ ...schemeForm, description: event.target.value })} />
              </label>
              <label className="wide-field">
                Eligibility
                <textarea rows={2} maxLength={2000} value={schemeForm.eligibility} onChange={(event) => setSchemeForm({ ...schemeForm, eligibility: event.target.value })} />
              </label>
              <button className="button button-primary" type="submit">Add scheme</button>
            </form>
          )}
          <div className="result-list">
            {schemes.map((scheme) => (
              <article className="result-card" key={scheme.id}>
                <div>
                  <h3>{scheme.name || 'Health scheme'}</h3>
                  {scheme.description && <p>{scheme.description}</p>}
                  {scheme.eligibility && <p><strong>Eligibility:</strong> {scheme.eligibility}</p>}
                </div>
              </article>
            ))}
            {!schemes.length && !loading && <p>No schemes are listed yet.</p>}
          </div>
        </div>
      )}

      {activeTab === 'notifications' && (
        <div className="dashboard-panel">
          <h2>Notifications</h2>
          <p>Reading clears the unread status. Dismissed notifications are hidden from your inbox but are not deleted from Healvia.</p>
          {user.role === 'admin' && (
            <form className="dashboard-form" onSubmit={(event) => void addNotification(event)}>
              <label>
                Title
                <input required maxLength={200} value={notificationForm.title} onChange={(event) => setNotificationForm({ ...notificationForm, title: event.target.value })} />
              </label>
              <label>
                Audience
                <select value={notificationForm.target_role} onChange={(event) => setNotificationForm({ ...notificationForm, target_role: event.target.value as typeof notificationForm.target_role })}>
                  <option value="all">Everyone</option>
                  <option value="patient">Patients</option>
                  <option value="hospital">Hospitals</option>
                  <option value="pharmacy">Pharmacies</option>
                </select>
              </label>
              <label className="wide-field">
                Message
                <textarea required rows={3} maxLength={2000} value={notificationForm.message} onChange={(event) => setNotificationForm({ ...notificationForm, message: event.target.value })} />
              </label>
              <button className="button button-primary" type="submit">Send notification</button>
            </form>
          )}
          <div className="result-list">
            {notifications.map((notification) => (
              <article className="result-card" key={notification.id}>
                <div>
                  <h3>{notification.title || notification.type || 'Notification'} · {notification.status || 'Unread'}</h3>
                  <p>{notification.message}</p>
                  <p>{formatDate(notification.date)}</p>
                </div>
                {notification.status !== 'Read' && (
                  <button className="button button-secondary" type="button" onClick={() => void markRead(notification.id)}>Mark as read</button>
                )}
                <button className="button button-secondary" type="button" onClick={() => void dismissNotice(notification.id)}>Dismiss</button>
              </article>
            ))}
            {!notifications.length && !loading && <p>No notifications yet.</p>}
          </div>
        </div>
      )}

      {activeTab === 'profile' && (
        <div className="dashboard-panel">
          <h2>Profile and account security</h2>
          {user.role === 'patient' && user.patient_code && <p className="dashboard-note"><strong>Your Patient ID:</strong> {user.patient_code}. Share this ID with your care provider so they can identify your records correctly.</p>}
          <form className="dashboard-form" onSubmit={(event) => void saveProfile(event)}>
            <label>
              Name
              <input required maxLength={200} value={profileForm.name} onChange={(event) => setProfileForm({ ...profileForm, name: event.target.value })} />
            </label>
            <label>
              Phone
              <input type="tel" maxLength={50} value={profileForm.phone} onChange={(event) => setProfileForm({ ...profileForm, phone: event.target.value })} />
            </label>
            <button className="button button-primary" type="submit">Save profile</button>
          </form>
          <h3>Change password</h3>
          <form className="dashboard-form" onSubmit={(event) => void savePassword(event)}>
            <label>
              Current password
              <input required type="password" autoComplete="current-password" value={passwordForm.current_password} onChange={(event) => setPasswordForm({ ...passwordForm, current_password: event.target.value })} />
            </label>
            <label>
              New password
              <input required type="password" minLength={6} autoComplete="new-password" value={passwordForm.new_password} onChange={(event) => setPasswordForm({ ...passwordForm, new_password: event.target.value })} />
            </label>
            <button className="button button-primary" type="submit">Change password</button>
          </form>
        </div>
      )}

      {activeTab === 'care' && user.role === 'patient' && (
        <div className="dashboard-panel">
          <div className="panel-heading">
            <div>
              <h2>Nearby healthcare</h2>
              <p>Find hospitals, clinics, doctors and pharmacies around your current location.</p>
            </div>
            <div className="location-tools">
              <button className="button button-primary" type="button" onClick={findNearby} disabled={loading}>
                Use my location
              </button>
              <form className="place-search" onSubmit={(event) => void findPlace(event)}>
                <label className="visually-hidden" htmlFor="care-place">Search town or place</label>
                <input
                  id="care-place"
                  value={placeQuery}
                  onChange={(event) => setPlaceQuery(event.target.value)}
                  maxLength={100}
                  minLength={2}
                  required
                  placeholder="Town or place"
                />
                <button className="button button-secondary" type="submit" disabled={loading}>Search</button>
              </form>
            </div>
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
            <div className="facility-layout">
              <iframe
                className="facility-map"
                title="OpenStreetMap nearby healthcare map"
                src={mapUrl}
                loading="lazy"
              />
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
                    <button
                      className="text-button"
                      type="button"
                      onClick={() => void reportClosedFacility(facility)}
                      disabled={reportingFacility === facility.key}
                    >
                      {reportingFacility === facility.key ? 'Sending...' : 'Report closed'}
                    </button>
                  </article>
                ))}
                {facilities.filter((facility) => facilityFilter === 'all' || categorizeFacility(facility) === facilityFilter).length === 0 && !loading && <p>No nearby facilities in this category.</p>}
              </div>
            </div>
            </>
          )}
          {!location && <p className="dashboard-note">Your location is only used to search nearby services.</p>}
        </div>
      )}

      {activeTab === 'medicines' && user.role === 'patient' && (
        <div className="dashboard-panel">
          <h2>Find medicine availability</h2>
          <p>Availability is reported by pharmacies and may change. Call before travelling.</p>
          <form className="dashboard-form search-form" onSubmit={(event) => void searchMedicine(event)}>
            <label>
              Medicine name
              <input
                value={medicineQuery}
                onChange={(event) => setMedicineQuery(event.target.value)}
                maxLength={200}
                required
                placeholder="e.g. paracetamol"
              />
            </label>
            <label>
              Units to order
              <input
                type="number"
                min={1}
                max={100}
                value={quantity}
                onChange={(event) => setQuantity(Number(event.target.value))}
                required
              />
            </label>
            <button className="button button-primary" type="submit" disabled={loading}>Search</button>
          </form>
          <div className="result-list">
            {medicineResults.map((item) => (
              <article className="result-card" key={`${item.pharmacy_id}-${item.medicine_name}`}>
                <div>
                  <h3>{item.pharmacy_name}</h3>
                  <p>{item.medicine_name} · {item.available && item.quantity > 0 ? `${item.quantity} in stock` : 'Out of stock'}</p>
                  <p>{item.address || 'Address not listed'}{item.distance_km !== null ? ` ? ${item.distance_km} km away` : ''}</p>
                  {item.phone && <a href={`tel:${item.phone}`}>{item.phone}</a>}
                </div>
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={() => void placeOrder(item)}
                  disabled={loading || !item.available || item.quantity < quantity}
                >
                  Place order
                </button>
              </article>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'appointments' && (
        <div className="dashboard-panel">
          <h2>{user.role === 'patient' ? 'Book an appointment' : 'Appointment requests'}</h2>
          {user.role === 'patient' && (
            <form className="dashboard-form appointment-form" onSubmit={(event) => void bookAppointment(event)}>
              <label>
                Doctor
                <select
                  value={appointmentForm.doctor_id || ''}
                  onChange={(event) => {
                    const doctor = doctors.find((item) => item.id === Number(event.target.value))
                    setAppointmentForm({ ...appointmentForm, doctor_id: doctor?.id ?? 0, doctor_name: doctor?.name ?? '', hospital: doctor?.hospital ?? '' })
                  }}
                  required
                >
                  <option value="" disabled>Select a doctor</option>
                  {doctors.filter((doctor) => doctor.hospital?.trim()).map((doctor) => (
                    <option key={doctor.id} value={doctor.id}>
                      {doctor.name} · {[doctor.specialty, doctor.hospital].filter(Boolean).join('·')}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Hospital
                <input
                  value={appointmentForm.hospital}
                  readOnly
                  maxLength={200}
                  placeholder="Hospital or clinic"
                />
              </label>
              <label>
                Date
                <input
                  type="date"
                  value={appointmentForm.date}
                  onChange={(event) => setAppointmentForm({ ...appointmentForm, date: event.target.value })}
                  required
                />
              </label>
              <label>
                Time
                <input
                  type="time"
                  value={appointmentForm.time}
                  onChange={(event) => setAppointmentForm({ ...appointmentForm, time: event.target.value })}
                />
              </label>
              <label className="wide-field">
                Reason (optional)
                <input
                  value={appointmentForm.reason}
                  onChange={(event) => setAppointmentForm({ ...appointmentForm, reason: event.target.value })}
                  maxLength={2000}
                />
              </label>
              <button className="button button-primary" type="submit" disabled={loading}>Request appointment</button>
            </form>
          )}
          <div className="result-list">
            {appointments.map((appointment) => (
              <article className="result-card" key={appointment.id}>
                <div>
                  <h3>{appointment.doctor_name || 'Appointment'} · {appointment.status}</h3>
                  <p>{appointment.patient_name || user.name}{appointment.patient_code ? ` · ${appointment.patient_code}` : ''} · {appointment.hospital || 'Hospital not specified'}</p>
                  <p>{formatDate(appointment.date)} {appointment.time || ''}</p>
                  {appointment.reason && <p>{appointment.reason}</p>}
                </div>
                {user.role === 'hospital' && appointment.status === 'Pending' && (
                  <div className="inline-actions">
                    <button className="button button-secondary" type="button" onClick={() => void changeAppointmentStatus(appointment, 'Confirmed')}>Confirm</button>
                    <button className="text-button" type="button" onClick={() => void changeAppointmentStatus(appointment, 'Rejected')}>Reject</button>
                  </div>
                )}
              </article>
            ))}
            {!appointments.length && !loading && <p>No appointments yet.</p>}
          </div>
        </div>
      )}

      {activeTab === 'orders' && (
        <div className="dashboard-panel">
          <h2>{user.role === 'patient' ? 'Your medicine orders' : 'Medicine orders'}</h2>
          <div className="result-list">
            {orders.map((order) => (
              <article className="result-card" key={order.id}>
                <div>
                  <h3>{order.medicine} · {order.status}</h3>
                  <p>{user.role !== 'patient' ? `${order.patient_name || 'Patient'} · ` : ''}{order.pharmacy_name || 'Pharmacy'} · {order.quantity} unit(s)</p>
                  <p>{formatDate(order.date)}</p>
                </div>
                {user.role === 'pharmacy' && (
                  <label className="status-control">
                    Update status
                    <select
                      value={order.status ?? 'Pending'}
                      onChange={(event) => {
                        const nextStatus = event.target.value
                        if (orderStatuses.includes(nextStatus as OrderStatus)) {
                          void changeOrderStatus(order, nextStatus as OrderStatus)
                        }
                      }}
                    >
                      {['Pending', ...orderStatuses].map((status) => <option key={status}>{status}</option>)}
                    </select>
                  </label>
                )}
              </article>
            ))}
            {!orders.length && !loading && <p>No orders yet.</p>}
          </div>
        </div>
      )}

      {activeTab === 'inventory' && user.role === 'pharmacy' && (
        <div className="dashboard-panel">
          <h2>Manage medicine inventory</h2>
          {!user.ref_id && <p className="dashboard-note">Your pharmacy account needs Admin approval before inventory can be managed.</p>}
          <form className="dashboard-form inventory-form" onSubmit={(event) => void saveInventory(event)}>
            <label>
              Medicine name
              <input
                value={stockForm.medicine_name}
                onChange={(event) => setStockForm({ ...stockForm, medicine_name: event.target.value })}
                maxLength={200}
                required
              />
            </label>
            <label>
              Quantity
              <input
                type="number"
                min={0}
                max={100000}
                value={stockForm.quantity}
                onChange={(event) => setStockForm({ ...stockForm, quantity: Number(event.target.value) })}
                required
              />
            </label>
            <label className="check-field">
              <input
                type="checkbox"
                checked={stockForm.available}
                onChange={(event) => setStockForm({ ...stockForm, available: event.target.checked })}
              />
              Available for patients
            </label>
            <button className="button button-primary" type="submit" disabled={loading || !user.ref_id}>Save stock</button>
          </form>
          <div className="result-list">
            {inventory.map((item) => (
              <article className="result-card" key={item.id}>
                <div>
                  <h3>{item.medicine_name}</h3>
                  <p>{item.available && item.quantity > 0 ? `${item.quantity} in stock` : 'Out of stock'}</p>
                  <p>Updated {formatDate(item.updated_at)}</p>
                </div>
              </article>
            ))}
            {!inventory.length && user.ref_id && !loading && <p>No inventory items yet.</p>}
          </div>
        </div>
      )}

      <p className="dashboard-disclaimer">
        Medicine stock may be out of date. Confirm availability directly with a pharmacy. Healvia does not provide medical diagnosis or treatment.
      </p>
    </section>
  )
}

export default Dashboard
