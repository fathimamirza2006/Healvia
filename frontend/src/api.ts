export type HealviaUser = {
  id: number
  patient_code?: string | null
  name: string
  email: string
  phone: string | null
  role: 'patient' | 'pharmacy' | 'hospital' | 'admin'
  org_name: string | null
  ref_id: number | null
  status: string | null
}

type ApiMessage = {
  success: boolean
  message?: string
  detail?: string | { msg?: string }[]
}

export type TriageResult = {
  success: true
  urgency: string
  level: 'low' | 'urgent' | 'consultation' | 'uncertain'
  message: string
  language: string
  symptoms: string[]
  recognized_symptoms: string[]
  recognized_symptoms_display: string[]
  needs_review: boolean
  analysis_method: 'local_multilingual_phrase_nlp'
  details: string
}

export type TriageReview = {
  id: number
  symptom_text: string
  language: string
  status: 'pending' | 'reviewed'
  label: 'low' | 'consultation' | 'urgent' | null
  created_at: string
  reviewed_at: string | null
  clinician_reviewed: boolean
}

export type NearbyFacility = {
  type: string
  id: number
  key: string
  lat: number
  lon: number
  distance_km: number
  tags: Record<string, string>
}

export function categorizeFacility(facility: NearbyFacility): 'hospital' | 'clinic' | 'pharmacy' {
  const tags = facility.tags
  const description = `${tags.amenity ?? ''} ${tags.healthcare ?? ''} ${tags.shop ?? ''}`.toLowerCase()
  if (description.includes('pharmacy') || description.includes('chemist')) return 'pharmacy'
  if (description.includes('hospital')) return 'hospital'
  return 'clinic'
}

export type FacilityReport = {
  osm_key: string
  name: string
  status: string
  report_count: number
  reported_at: string
  reviewed_at: string | null
}

export type MedicineResult = {
  pharmacy_id: number
  pharmacy_name: string
  phone: string | null
  address: string | null
  latitude: number | null
  longitude: number | null
  medicine_name: string
  available: boolean
  quantity: number
  updated_at: string
  distance_km: number | null
}

export type Appointment = {
  id: number
  patient_id: number | null
  patient_code: string | null
  patient_name: string | null
  doctor_name: string | null
  hospital: string | null
  date: string | null
  time: string | null
  reason: string | null
  status: string | null
}

export type HealviaOrder = {
  id: number
  patient_id: number | null
  patient_name: string | null
  pharmacy_id: number | null
  pharmacy_name: string | null
  medicine: string | null
  quantity: string | null
  total: number
  status: string | null
  date: string | null
  created_at: string | null
}

export type Doctor = {
  id: number
  name: string
  specialty: string | null
  hospital: string | null
}

export type Hospital = {
  id: number
  name: string
  location: string | null
}

export type InventoryItem = {
  id: number
  medicine_name: string
  available: boolean
  quantity: number
  updated_at: string
}

async function request<T extends ApiMessage>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await fetch(path, {
    ...options,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
    },
  })

  const result: unknown = await response.json()
  if (!result || typeof result !== 'object') {
    throw new Error('The server returned an invalid response.')
  }
  const body = result as ApiMessage & Record<string, unknown>
  if (!response.ok || body.success !== true) {
    const detail = Array.isArray(body.detail)
      ? body.detail.map((item) => item.msg).filter(Boolean).join(', ')
      : body.detail
    const message = typeof body.message === 'string' ? body.message : undefined
    throw new Error(message ?? detail ?? 'The request could not be completed.')
  }
  return body as T
}

export function getCurrentUser() {
  return request<{ success: true; user: HealviaUser | null }>('/api/me')
}

export function login(credentials: {
  email: string
  password: string
  role: HealviaUser['role']
}) {
  return request<{ success: true; user: HealviaUser }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(credentials),
  })
}

export function register(details: {
  name: string
  email: string
  password: string
  role: Exclude<HealviaUser['role'], 'admin'>
}) {
  return request<{
    success: true
    user?: HealviaUser | null
    pending?: boolean
    message?: string
  }>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(details),
  })
}

export function logout() {
  return request<{ success: true }>('/api/auth/logout', { method: 'POST' })
}

export function updateProfile(details: { name: string; phone: string }) {
  return request<{ success: true; user: HealviaUser }>('/api/auth/profile', {
    method: 'POST',
    body: JSON.stringify(details),
  })
}

export function changePassword(details: { current_password: string; new_password: string }) {
  return request<{ success: true }>('/api/auth/change-password', {
    method: 'POST',
    body: JSON.stringify(details),
  })
}

export function assessSymptoms(details: string, language = 'English') {
  return request<TriageResult>('/api/triage', {
    method: 'POST',
    body: JSON.stringify({ symptoms: [], details, language }),
  })
}

export function submitTriageReview(details: {
  symptom_text: string
  language: string
  consent: true
}) {
  return request<{ success: true; review_id: number; status: 'pending' }>(
    '/api/triage/reviews',
    {
      method: 'POST',
      body: JSON.stringify(details),
    },
  )
}

export function getTriageReviews() {
  return request<{ success: true; reviews: TriageReview[] }>(
    '/api/admin/triage/reviews',
  )
}

export function saveTriageReview(
  reviewId: number,
  details: { label: 'low' | 'consultation' | 'urgent'; clinician_reviewed: boolean },
) {
  return request<{ success: true; status: 'reviewed'; label: string }>(
    `/api/admin/triage/reviews/${reviewId}`,
    {
      method: 'PATCH',
      body: JSON.stringify(details),
    },
  )
}

export function getVoiceConfig() {
  return request<{ success: true; enabled: boolean }>('/api/voice/config')
}

export function getSmsConfig() {
  return request<{ success: true; enabled: boolean; number: string }>('/api/sms/config')
}

export async function transcribeAudio(audio: Blob, language: string) {
  const form = new FormData()
  form.append('audio', audio, 'healvia-voice.webm')
  form.append('consent', 'true')
  form.append('language', language)
  const response = await fetch('/api/transcribe', {
    method: 'POST',
    credentials: 'include',
    body: form,
  })
  const result: unknown = await response.json()
  if (!result || typeof result !== 'object') {
    throw new Error('The server returned an invalid response.')
  }
  const body = result as { success?: boolean; text?: string; detail?: string }
  if (!response.ok || body.success !== true || typeof body.text !== 'string') {
    throw new Error(body.detail ?? 'Voice transcription failed.')
  }
  return body.text
}

export function getSupportTickets() {
  return request<{
    success: true
    tickets: {
      id: number
      name: string | null
      role: string | null
      subject: string | null
      message: string | null
      status: string | null
      created_at: string | null
    }[]
  }>('/api/support')
}

export function createSupportTicket(details: { subject: string; message: string }) {
  return request<{ success: true; ticket_id: number }>('/api/support', {
    method: 'POST',
    body: JSON.stringify(details),
  })
}

export function askSupportAssistant(details: {
  question: string
  language: string
  consent: boolean
}) {
  return request<{
    success: true
    answer: string
    ticket_created: boolean
    ticket_id?: number
  }>('/api/support/assistant', {
    method: 'POST',
    body: JSON.stringify(details),
  })
}

export function resolveSupportTicket(ticketId: number) {
  return request<{ success: true }>(`/api/support/${ticketId}/resolve`, {
    method: 'PATCH',
  })
}

export function getUsers() {
  return request<{
    success: true
    users: {
      id: number
      name: string
      email: string
      phone: string | null
      role: string
      org_name: string | null
      status: string | null
      created_at: string
    }[]
  }>('/api/users')
}

export function createUser(details: {
  name: string
  email: string
  password: string
  phone: string
  role: 'patient' | 'pharmacy' | 'hospital'
}) {
  return request<{ success: true; user: { id: number; name: string; email: string; role: string; status: string } }>(
    '/api/users',
    { method: 'POST', body: JSON.stringify(details) },
  )
}

export function deleteUser(id: number) {
  return request<{ success: true }>(`/api/users/${id}`, { method: 'DELETE' })
}

export function updateUserApproval(id: number, decision: 'approve' | 'reject') {
  return request<{ success: true; message?: string }>(
    `/api/users/${id}/${decision}`,
    { method: 'PATCH' },
  )
}

export function getSmsStatus() {
  return request<{
    success: true
    provider: string
    configured: boolean
    automatic_enabled: boolean
    log: {
      to_number: string | null
      text: string | null
      status: string | null
      detail: string | null
      created_at: string | null
    }[]
  }>('/api/admin/sms')
}

export function sendTestSms(to: string) {
  return fetch('/api/admin/sms/test', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ to }),
  }).then(async (response) => {
    const result: unknown = await response.json()
    if (!result || typeof result !== 'object') {
      throw new Error('The server returned an invalid response.')
    }
    const body = result as {
      success?: unknown
      status?: unknown
      message?: unknown
      detail?: unknown
    }
    if (!response.ok) {
      throw new Error(
        typeof body.detail === 'string'
          ? body.detail
          : 'The SMS test could not be completed.',
      )
    }
    if (
      typeof body.success !== 'boolean'
      || typeof body.status !== 'string'
      || typeof body.message !== 'string'
    ) {
      throw new Error('The server returned an invalid SMS result.')
    }
    return {
      success: body.success,
      status: body.status,
      message: body.message,
    }
  })
}

export function getSupportAssistantStatus() {
  return request<{ success: true; enabled: boolean }>('/api/support/assistant')
}

export type SupportTicket = {
  id: number
  name: string | null
  role: string | null
  subject: string | null
  message: string | null
  status: string | null
  created_at: string | null
}

export function getAdminAuthorizations() {
  return request<{
    success: true
    bootstrap_email: string
    authorizations: { email: string; created_at: string }[]
  }>('/api/admin/authorizations')
}

export function authorizeGoogleAdmin(email: string) {
  return request<{ success: true; message: string }>('/api/admin/authorizations', {
    method: 'POST',
    body: JSON.stringify({ email }),
  })
}

export function revokeGoogleAdmin(email: string) {
  return request<{ success: true }>(`/api/admin/authorizations/${encodeURIComponent(email)}`, {
    method: 'DELETE',
  })
}

export function getNotifications() {
  return request<{
    success: true
    notifications: {
      id: number
      title: string | null
      message: string | null
      type: string | null
      date: string | null
      status: string | null
    }[]
  }>('/api/notifications?all=true')
}

export function markNotificationRead(id: number) {
  return request<{ success: true }>(`/api/notifications/${id}/read`, {
    method: 'PATCH',
  })
}

export function dismissNotification(id: number) {
  return request<{ success: true }>(`/api/notifications/${id}`, {
    method: 'DELETE',
  })
}

export function createNotification(details: {
  title: string
  message: string
  type: string
  target_role: 'all' | 'patient' | 'hospital' | 'pharmacy'
}) {
  return request<{ success: true }>('/api/notifications', {
    method: 'POST',
    body: JSON.stringify(details),
  })
}

export function getSchemes() {
  return request<{
    success: true
    schemes: { id: number; name: string | null; description: string | null; eligibility: string | null }[]
  }>('/api/schemes')
}

export function createScheme(details: { name: string; description: string; eligibility: string }) {
  return request<{ success: true; scheme: { id: number; name: string } }>('/api/schemes', {
    method: 'POST',
    body: JSON.stringify(details),
  })
}

export function getHealthRecords() {
  return request<{
    success: true
    records: { id: number; patient_id: number | null; patient_code: string | null; patient_name: string | null; title: string | null; record_type: string | null; date: string | null; notes: string | null; hospital: string | null }[]
  }>('/api/records')
}

export function getHealthRecordPatients() {
  return request<{
    success: true
    patients: { id: number; name: string; patient_code: string }[]
  }>('/api/records/patients')
}

export function createHealthRecord(details: {
  patient_id: number
  title: string
  record_type: string
  date: string
  notes: string
}) {
  return request<{ success: true; record_id: number }>('/api/records', {
    method: 'POST',
    body: JSON.stringify(details),
  })
}

export function createDoctor(details: {
  name: string
  specialty: string
  hospital: string
  phone: string
  email: string
}) {
  return request<{ success: true; doctor: Doctor }>('/api/doctors', {
    method: 'POST',
    body: JSON.stringify(details),
  })
}

export function createHospital(details: {
  name: string
  location: string
  type: string
  phone: string
  email: string
}) {
  return request<{ success: true; hospital: { id: number; name: string } }>('/api/hospitals', {
    method: 'POST',
    body: JSON.stringify(details),
  })
}

export function getOverview() {
  return request<{
    success: true
    users: number
    doctors: number
    hospitals: number
    pharmacies: number
    appointments: number
    medicines: number
    orders: number
    sales: number
  }>('/api/overview')
}

export function getNearbyFacilities(lat: number, lng: number) {
  const query = new URLSearchParams({
    lat: String(lat),
    lng: String(lng),
    radius: '10000',
  })
  return request<{
    success: true
    elements: NearbyFacility[]
    count: number
    source: string
    note?: string
  }>(`/api/nearby?${query}`)
}

export function geocodeLocation(query: string) {
  const parameters = new URLSearchParams({ query })
  return request<{
    success: true
    locations: { name: string; lat: number; lng: number }[]
  }>(`/api/geocode?${parameters}`)
}

export function reportFacilityClosed(details: { osm_key: string; name: string }) {
  return request<{
    success: true
    report_count: number
    review_pending: boolean
    message: string
  }>('/api/facility/report', {
    method: 'POST',
    body: JSON.stringify(details),
  })
}

export function getFacilityReports() {
  return request<{ success: true; reports: FacilityReport[] }>('/api/admin/facility-reports')
}

export function reviewFacilityReport(osmKey: string, status: 'hidden' | 'dismissed') {
  return request<{ success: true; status: string }>('/api/admin/facility-reports', {
    method: 'PATCH',
    body: JSON.stringify({ osm_key: osmKey, status }),
  })
}

export function searchMedicines(medicine: string, location?: { lat: number; lng: number }) {
  const query = new URLSearchParams({ medicine })
  if (location) {
    query.set('lat', String(location.lat))
    query.set('lng', String(location.lng))
  }
  return request<{
    success: true
    medicine: string
    count: number
    pharmacies: MedicineResult[]
  }>(`/api/pharmacy/search?${query}`)
}

export function getDoctors() {
  return request<{ success: true; doctors: Doctor[] }>('/api/doctors')
}

export function getHospitals() {
  return request<{ success: true; hospitals: Hospital[] }>('/api/hospitals')
}

export function getAppointments() {
  return request<{ success: true; appointments: Appointment[] }>('/api/appointments')
}

export function createAppointment(details: {
  doctor_id?: number
  doctor_name: string
  hospital: string
  date: string
  time: string
  reason: string
}) {
  return request<{
    success: true
    message: string
    appointment: Appointment
  }>('/api/appointments', {
    method: 'POST',
    body: JSON.stringify(details),
  })
}

export function updateAppointmentStatus(id: number, status: 'Confirmed' | 'Rejected') {
  return request<{ success: true; appointment: Appointment }>(
    `/api/appointments/${id}/status`,
    {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    },
  )
}

export function getOrders() {
  return request<{ success: true; orders: HealviaOrder[] }>('/api/orders')
}

export function createOrder(details: {
  pharmacy_id: number
  medicine: string
  quantity: number
}) {
  return request<{ success: true; message: string; order: HealviaOrder }>('/api/orders', {
    method: 'POST',
    body: JSON.stringify(details),
  })
}

export function updateOrderStatus(
  id: number,
  status: 'Confirmed' | 'Processing' | 'Shipped' | 'Delivered' | 'Cancelled',
) {
  return request<{ success: true; order: HealviaOrder }>(`/api/orders/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  })
}

export function getPharmacyInventory(pharmacyId: number) {
  return request<{
    success: true
    pharmacy_id: number
    count: number
    inventory: InventoryItem[]
  }>(`/api/pharmacy/${pharmacyId}/inventory`)
}

export function updatePharmacyInventory(details: {
  pharmacy_id: number
  medicine_name: string
  available: boolean
  quantity: number
}) {
  return request<{
    success: true
    message: string
    medicine: string
    quantity: number
  }>('/api/pharmacy/inventory', {
    method: 'POST',
    body: JSON.stringify(details),
  })
}
