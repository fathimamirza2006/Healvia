/* Healvia dashboards: makes every sidebar button work (admin, patient, hospital) + map extras. */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var E = function (x) { return hvEsc(x); };
  var css = document.createElement("style");
  css.textContent = ".sec-mode>*:not(.sec-box){display:none!important}.sec-box:empty{display:none}.sec-box .bar{height:14px;border-radius:7px;background:#16a06b;margin:4px 0}.sec-box .bl{display:flex;justify-content:space-between;font-size:13px;margin-top:8px}.sec-box details{border-bottom:1px solid #dce9e2;padding:10px 0}.sec-box summary{cursor:pointer;font-weight:700}.sec-box .kv{display:grid;grid-template-columns:140px 1fr;gap:6px;margin:6px 0}.mapfind{display:flex;gap:8px;margin:12px 0;flex-wrap:wrap}.mapfind input{flex:1;min-width:200px}.sec-box .note{padding:10px 12px;border-radius:10px;background:#eef7f2;margin:8px 0;font-size:13px}";
  css.textContent += ".pharmacy-box{flex-wrap:wrap}.pharmacy-box>input,.pharmacy-box>select{flex:1 1 170px;min-width:150px}.pharmacy-box>button{flex:0 0 auto}#hvToasts{position:fixed;right:18px;bottom:18px;z-index:99999;display:flex;flex-direction:column;gap:10px;max-width:340px}.hv-toast{background:#fff;border:1px solid #dce9e2;border-left:5px solid #16a06b;border-radius:12px;padding:12px 14px;box-shadow:0 8px 28px #0003;font-size:13px;animation:hvin .3s}.hv-toast b{display:block;margin-bottom:3px}@keyframes hvin{from{transform:translateY(20px);opacity:0}}.hv-banner{background:#b42318;color:#fff;padding:10px 16px;text-align:center;font-weight:700;position:sticky;top:0;z-index:99999}.nearby-dashboard-row{display:flex;align-items:center;gap:12px;padding:12px 0;border-bottom:1px solid #eef4f0}.nearby-dashboard-row:last-child{border:0}.nearby-dashboard-row>div:first-child{flex:1;min-width:0}.nearby-dashboard-row small{display:block;color:#667085;margin-top:4px}.nearby-dashboard-actions{display:flex;gap:7px;flex-wrap:wrap}.nearby-dashboard-actions a,.nearby-dashboard-actions button{font:inherit;font-size:12px;text-decoration:none;padding:7px 10px;border-radius:8px;cursor:pointer}.nearby-dashboard-actions a{color:#0b7a55;border:1px solid #dce9e2;background:#fff}.nearby-dashboard-actions button{color:#fff;border:1px solid #0b7a55;background:#0b7a55}.dbell{border:0;background:transparent;padding:8px 10px;border-radius:10px;cursor:pointer;line-height:1}.dbell:hover,.dbell:focus-visible{background:#e8f5ee;outline:2px solid #16a06b;outline-offset:1px}.hv-notif-actions{display:flex;gap:8px;flex-wrap:wrap}.hv-notif-actions button{font:inherit;font-size:12px;font-weight:700;padding:8px 13px;border-radius:9px;cursor:pointer;transition:background .15s,transform .15s}.hv-notif-actions button:hover{transform:translateY(-1px)}.hv-notif-read{color:#087a55;background:#e8f6ef;border:1px solid #b9e5cf}.hv-notif-read:hover{background:#d8f0e3}.hv-notif-dismiss{color:#59665f;background:#fff;border:1px solid #dce5df}.hv-notif-dismiss:hover{background:#f3f6f4}.hv-settings-intro{color:#667085;margin:4px 0 16px}.hv-settings-group{border-top:1px solid #e6eee9;padding-top:14px;margin-top:14px}.hv-settings-group h4{margin:0 0 6px;color:#143d30}.hv-settings-group p{margin:4px 0;color:#667085;font-size:13px}.hv-settings-label{font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:#748078;font-weight:800;margin-bottom:10px}.hv-ai-consent{display:flex;align-items:flex-start;gap:10px;line-height:1.5}.hv-ai-consent input[type=checkbox]{width:18px;min-width:18px;height:18px;flex:0 0 18px;margin:2px 0 0;padding:0;accent-color:#0b7a55}";
  css.textContent += ".hv-hs-heading{display:flex;align-items:center;gap:15px;margin:8px 0 18px}.hv-hs-mark{font-size:32px;color:#087a55}.hv-hs-heading h2{margin:0}.hv-hs-heading p{margin:4px 0;color:#667085}.hv-hs-layout{display:grid;grid-template-columns:minmax(190px,230px) minmax(0,1fr);gap:18px;background:#fff;border:1px solid #e5eee9;border-radius:16px;padding:12px}.hv-hs-nav{position:static!important;top:auto!important;z-index:auto!important;width:auto!important;display:block;background:#f0f7f4!important;box-shadow:none!important;border:0!important;padding:10px!important;gap:0}.hv-hs-nav button{display:block;width:100%;text-align:left;border:0;background:transparent;padding:12px;border-radius:9px;margin:2px 0;font:inherit;cursor:pointer;color:#34443c}.hv-hs-nav button:hover{background:#e1f2eb}.hv-hs-nav button.active{background:#d0f1e5;color:#075c40;font-weight:700;border-left:4px solid #087a55}.hv-hs-panel{padding:10px 12px;min-width:0}.hv-hs-panel[hidden]{display:none}.hv-hs-panel h3{margin:4px 0 14px}.hv-hs-panel .kv{display:grid;grid-template-columns:minmax(130px,180px) 1fr;gap:10px;padding:9px 0;border-bottom:1px solid #eef2ef}.hv-hs-panel .dcard{box-shadow:none;padding:0}.hv-hs-panel .note{margin-top:14px}.hv-hs-panel .dtable{width:100%}.hv-hospital-profile-form{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:14px 0}.hv-hospital-profile-form label{display:block;font-size:12px;font-weight:700;color:#34443c}.hv-hospital-profile-form input{width:100%;margin-top:6px;background:#fff}.hv-hospital-profile-form .wide{grid-column:1/-1}.hv-hospital-profile-actions{display:flex;align-items:center;gap:12px;flex-wrap:wrap}.hv-hospital-profile-actions .note{margin:0}@media(max-width:760px){.hv-hs-layout{grid-template-columns:1fr}.hv-hs-nav{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:3px}.hv-hs-nav button{font-size:12px;padding:10px}.hv-hs-panel{padding:8px 4px}.hv-hospital-profile-form{grid-template-columns:1fr}.hv-hospital-profile-form .wide{grid-column:auto}}";
  document.head.appendChild(css);

  var cur = { admin: "dash", patient: "dash", hospital: "dash" };
  var box = {}, main = {};
  var card = function (h, b) { return '<div class="dcard"><h3>' + h + "</h3>" + b + "</div>"; };
  var form = function (inputs, btn, fn) { return '<div class="pharmacy-box" style="margin-top:12px">' + inputs + '<button class="primary" onclick="' + fn + '">' + btn + "</button></div>"; };
  var inp = function (id, ph, type) { return '<input id="' + id + '" placeholder="' + ph + '"' + (type ? ' type="' + type + '"' : "") + ">"; };
  var empty = function (rows, msg) { return rows.length ? "" : '<p class="note">' + msg + "</p>"; };
  var bars = function (obj) { var m = Math.max.apply(null, Object.values(obj).concat([1])); return Object.keys(obj).map(function (k) { return '<div class="bl"><span>' + E(k) + "</span><b>" + obj[k] + '</b></div><div class="bar" style="width:' + Math.max(3, obj[k] / m * 100) + '%"></div>'; }).join(""); };
  var count = function (arr, key) { var o = {}; arr.forEach(function (x) { o[x[key] || "-"] = (o[x[key] || "-"] || 0) + 1; }); return o; };
  var notificationActions = function (item) { return '<div class="hv-notif-actions">' + (item.status !== "Read" ? '<button class="hv-notif-read" type="button" onclick="hvNotificationState(' + item.id + ',\'read\')">✓ Mark as read</button>' : '') + '<button class="hv-notif-dismiss" type="button" onclick="hvNotificationState(' + item.id + ',\'dismiss\')">Dismiss</button></div>'; };
  var apptRows = function (list, acts) { return window.hvTable(["Patient", "Doctor", "Date & Time", "Reason", "Status"].concat(acts ? [""] : []), list.map(function (a) { var patient = E(a.patient_name) + (a.patient_code ? '<small style="display:block;color:#667085">' + E(a.patient_code) + '</small>' : ""); var r = [patient, E(a.doctor_name), E(a.date) + " " + E(a.time || ""), E(a.reason || ""), hvPill(a.status)]; if (acts && a.status === "Pending") r.push('<span class="viewlink" onclick="hvApptStatus(' + a.id + ",'Confirmed')\">Confirm</span> · <span class=\"viewlink\" onclick=\"hvApptStatus(" + a.id + ",'Rejected')\">Reject</span>"); return r; })); };
  var pwCard = card("🔒 Change password", form(inp("cpOld", "Current password", "password") + inp("cpNew", "New password (6+ characters)", "password"), "Change password", "dashChangePw()") + '<p id="cpMsg" class="note" style="display:none"></p>');
  var profCard = function () { var u = window.HV_USER || {}; return card("👤 My profile", '<div class="kv"><b>Email</b><span>' + E(u.email) + '</span></div><div class="kv"><b>Role</b><span>' + E(u.role) + '</span></div><div class="kv"><b>Organisation</b><span>' + E(u.org_name || "-") + "</span></div>" + form('<input id="pfName" placeholder="Name" value="' + E(u.name || "") + '"><input id="pfPhone" placeholder="Phone" type="tel" value="' + E(u.phone || "") + '">', "Save profile", "dashSaveProfile()") + '<p id="pfMsg" class="note" style="display:none"></p>'); };
  var settingsCard = function (role, extra) { var title = role === "admin" ? "Platform settings" : role === "hospital" ? "Hospital account settings" : "Account settings"; var scope = role === "admin" ? "Manage access to your admin account and platform messaging." : role === "hospital" ? "Keep your sign-in secure and review how hospital alerts reach your account." : "Keep your account secure and stay up to date with appointment and account alerts."; return card("⚙️ " + title, '<p class="hv-settings-intro">' + scope + '</p><div class="hv-settings-label">Security</div>' + pwCard + '<div class="hv-settings-group"><h4>Notifications</h4><p>New alerts appear in the bell menu and Messages. You can mark an alert as read or dismiss it from your inbox.</p></div>' + (role === "patient" ? '<div class="hv-settings-group"><h4>Appointments and health records</h4><p>Appointment updates are available in Messages. Your health records remain in Health Records.</p></div>' : '') + (extra || '')); };
  var hospitalProfileFields = function (hospital, user) {
    var name = hospital.name || user.org_name || user.name || "";
    var location = hospital.location || "";
    var email = hospital.email || user.email || "";
    return '<div class="hv-hospital-profile-form"><label for="hsHospitalName">Hospital name<input id="hsHospitalName" maxlength="160" required value="' + E(name) + '"></label><label for="hsHospitalLocation">Location / address<input id="hsHospitalLocation" maxlength="300" value="' + E(location) + '" placeholder="Enter hospital location"></label><label class="wide" for="hsHospitalEmail">Hospital contact email / Gmail<input id="hsHospitalEmail" type="email" maxlength="254" required value="' + E(email) + '" placeholder="name@gmail.com"></label></div><div class="hv-hospital-profile-actions"><button type="button" class="primary" onclick="dashSaveHospitalProfile()">Save Changes</button><p id="hsHospitalProfileResult" class="note" style="display:none"></p></div>';
  };
  var hospitalSettings = async function () {
    var user = window.HV_USER || {}, name = user.org_name || user.name || "Hospital";
    var data = await Promise.all([hvApi("/api/hospitals"), hvApi("/api/doctors")]);
    var hospital = data[0].hospitals.filter(function (x) { return (x.name || "").toLowerCase() === name.toLowerCase(); })[0] || {};
    var doctors = data[1].doctors, specialties = {};
    doctors.forEach(function (d) { if (d.specialty) specialties[d.specialty] = (specialties[d.specialty] || 0) + 1; });
    var labels = ["Hospital Profile", "Departments & Services", "Doctors & Staff", "Appointment Settings", "Notifications", "Privacy & Support"];
    var tabs = labels.map(function (label, i) { return '<button type="button" class="' + (!i ? "active" : "") + '" data-hs-tab="' + i + '" aria-selected="' + (!i) + '" onclick="hvHospitalSettingsTab(' + i + ')">' + E(label) + "</button>"; }).join("");
    var profile = '<h3>Hospital Profile</h3><p class="hv-settings-intro">Update the hospital details and contact email used by your account.</p>' + hospitalProfileFields(hospital, user);
    var services = '<h3>Departments &amp; Services</h3><p class="hv-settings-intro">Specialties represented by doctors registered to this hospital.</p>' + (Object.keys(specialties).length ? window.hvTable(["Department / Specialty", "Doctors"], Object.keys(specialties).sort().map(function (s) { return [E(s), specialties[s]]; })) : '<p class="note">No departments are listed yet. Add doctors and their specialties under Doctors &amp; Staff.</p>');
    var staff = '<h3>Doctors &amp; Staff</h3><p class="hv-settings-intro">Only staff associated with this hospital are shown.</p>' + window.hvTable(["Name", "Specialty", "Status"], doctors.map(function (d) { return [E(d.name), E(d.specialty || "Not set"), hvPill(d.status || "Active")]; })) + empty(doctors, "No doctors have been added for this hospital yet.") + '<button type="button" class="primary" onclick="hvHospitalSettingsAction(\'doctors\')">Manage doctors</button>';
    var appointments = '<h3>Appointment Settings</h3><p class="hv-settings-intro">Appointment requests appear on your dashboard. Confirm or reject pending requests from Appointments.</p><button type="button" class="primary" onclick="hvHospitalSettingsAction(\'appts\')">Open appointments</button>';
    var notifications = '<h3>Notifications</h3><p>New appointment and account alerts appear in the notification bell and Messages.</p><p>Mark items as read to keep them in your history, or dismiss them to remove them from your inbox.</p>';
    var privacy = '<h3>Privacy &amp; Support</h3><p class="hv-settings-intro">Keep account access secure. Contact support if you need help with this hospital account.</p>' + pwCard + '<div class="hv-settings-group"><h4>Support</h4><p>Use Support from the sidebar to send a message to Healvia support.</p></div>';
    var bodies = [profile, services, staff, appointments, notifications, privacy].map(function (html, i) { return '<section class="hv-hs-panel" data-hs-panel="' + i + '"' + (i ? " hidden" : "") + '>' + html + "</section>"; }).join("");
    return '<div class="hv-hospital-settings"><div class="hv-hs-heading"><span class="hv-hs-mark">⚙</span><div><h2>Settings</h2><p>Manage your hospital account and services.</p></div></div><div class="hv-hs-layout"><nav class="hv-hs-nav" aria-label="Hospital settings">' + tabs + '</nav><div class="hv-hs-content">' + bodies + "</div></div></div>";
  };
  window.hvHospitalSettingsTab = function (index) { var root = $(".hv-hospital-settings", box.hospital); if (!root) return; root.querySelectorAll("[data-hs-tab]").forEach(function (button) { var active = Number(button.getAttribute("data-hs-tab")) === index; button.classList.toggle("active", active); button.setAttribute("aria-selected", String(active)); }); root.querySelectorAll("[data-hs-panel]").forEach(function (panel) { panel.hidden = Number(panel.getAttribute("data-hs-panel")) !== index; }); };
  window.hvHospitalSettingsAction = function (section) { openSec("hospital", section); };
  var support = card("🎧 Support", '<details><summary>How do I get a doctor appointment?</summary><p>Open Book Appointment, pick a doctor, date and time. The hospital confirms it.</p></details><details><summary>How do I know a medicine is in stock?</summary><p>Use Medicine Availability. Each result shows when the pharmacy last updated it. Please call before visiting.</p></details><details><summary>A hospital on the map is closed</summary><p>On Nearby Healthcare tap the 🚫 button next to it. Places reported closed by 2 people are hidden.</p></details><p class="note">Healvia gives guidance only, not a diagnosis. In an emergency call <b>108</b>.</p>');

  var supportSec = async function () {
    var role = (window.HV_USER || {}).role, t = (await hvApi("/api/support")).tickets, adm = role === "admin";
    var aiEnabled = (await hvApi("/api/support/assistant")).enabled;
    var contact = adm ? "" : card("✉️ Contact support", form(inp("spSubject", "Subject") + inp("spMsg", "Describe your problem"), "Send", "dashSendSupport()") + '<p id="spOut" class="note" style="display:none"></p>');
    var assistant = card("🤖 Healvia Support Assistant",
      (aiEnabled
        ? '<p>Ask in English, Hindi, Kannada, Tamil, or Telugu. It answers Healvia app-use questions only; it is not medical advice and is not available offline.</p>' +
          '<textarea id="spAiQuestion" maxlength="800" placeholder="Describe your Healvia app question"></textarea>' +
          '<select id="spAiLanguage" aria-label="Answer language"><option>English</option><option>Hindi</option><option>Kannada</option><option>Tamil</option><option>Telugu</option></select>' +
          '<label class="note hv-ai-consent" for="spAiConsent"><input id="spAiConsent" type="checkbox"><span>I agree to send this question to Google for an AI reply. I will not include personal or medical details. Free-tier content may be used to improve Google products, and usage may incur charges depending on the project billing plan.</span></label>' +
          '<button class="primary" onclick="dashAskSupport()">Ask</button><p id="spAiOut" class="note" style="display:none;white-space:pre-wrap"></p>'
        : '<p class="note">The AI assistant is not enabled on this server. Use Contact Support to reach the Admin team.</p>') +
      '<p class="note">For symptoms, use Healvia Symptom Triage; for emergencies in India, call <b>108</b>.</p>');
    var list = card(adm ? "🎫 Support tickets" : "🎫 My tickets", window.hvTable(adm ? ["From", "Subject", "Message", "Status", ""] : ["Subject", "Message", "Status", "Date"], t.map(function (x) { return adm ? [E(x.name) + " (" + E(x.role) + ")", E(x.subject), E(x.message), hvPill(x.status), x.status !== "Resolved" ? '<span class="viewlink" onclick="dashResolve(' + x.id + ')">✔ Resolve</span>' : ""] : [E(x.subject), E(x.message), hvPill(x.status), E((x.created_at || "").slice(0, 10))]; })) + empty(t, "No tickets yet."));
    return assistant + contact + list + support;
  };
  window.hvSupportContent = supportSec;
  var SEC = {
    admin: {
      users: async function () { var d = await hvApi("/api/users"); return card("Users", '<p class="csub">Accounts appear here after users register. Review pending hospital and pharmacy registrations, then manage account access.</p>' + window.hvTable(["ID", "Name", "Email", "Phone", "Role", "Status", ""], d.users.map(function (u) { return [u.id, E(u.name), E(u.email), E(u.phone || ""), hvPill(u.role), hvPill(u.status), (u.status === "Pending" ? '<span class="viewlink" onclick="hvApproveUser(' + u.id + ')">Approve</span> | <span class="viewlink" onclick="hvRejectUser(' + u.id + ')">Reject</span> | ' : "") + (u.role !== "admin" ? '<span class="viewlink" onclick="hvDeleteUser(' + u.id + ')">Delete</span>' : "")]; })) + empty(d.users, "No user accounts yet.")); },
      doctors: async function () { var d = await hvApi("/api/doctors"); return card("Doctor directory", '<p class="csub">Hospitals manage their own doctor and staff registrations. This directory is read-only for Admin.</p>' + window.hvTable(["Name", "Specialty", "Hospital", "Status"], d.doctors.map(function (x) { return [E(x.name), E(x.specialty), E(x.hospital), hvPill(x.status)]; })) + empty(d.doctors, "No doctors have been listed yet.")); },
      hospitals: async function () {
        var data = await Promise.all([hvApi("/api/hospitals"), hvApi("/api/appointments"), hvApi("/api/users"), hvApi("/api/admin/facility-reports")]);
        var accounts = data[2].users.filter(function (u) { return u.role === "hospital"; });
        var statusFor = function (h) { var key = String(h.name || "").trim().toLowerCase(), account = accounts.find(function (u) { return String(u.org_name || u.name || "").trim().toLowerCase() === key; }); return account ? account.status : "Directory only"; };
        var hospitals = data[0].hospitals, appointments = data[1].appointments.slice().sort(function (a, b) { return String(b.created_at || b.date || "").localeCompare(String(a.created_at || a.date || "")); });
        var reports = data[3], reportRows = (reports.pending || []).map(function (f) { return [E(f.name), E(f.osm_key), f.report_count, E((f.reported_at || "").slice(0, 10)), '<button class="secondary" data-key="' + E(f.osm_key) + '" onclick="hvReviewFacility(this.dataset.key,\'dismiss\')">Keep visible</button> <button class="primary" data-key="' + E(f.osm_key) + '" onclick="hvReviewFacility(this.dataset.key,\'hide\')">Confirm closed</button>']; });
        var hiddenRows = (reports.hidden || []).map(function (f) { return [E(f.name), E(f.osm_key), E((f.reviewed_at || "").slice(0, 10)), '<button class="secondary" data-key="' + E(f.osm_key) + '" onclick="hvReviewFacility(this.dataset.key,\'restore\')">Restore to maps</button>']; });
        return card("Hospital &amp; clinic directory", '<p class="csub">Hospital sign-in is linked to a registered hospital account. Approve registrations in Users; directory-only locations do not have a Healvia login.</p>' + window.hvTable(["Name", "Location", "Type", "Account"], hospitals.map(function (h) { return [E(h.name), E(h.location), E(h.type), hvPill(statusFor(h))]; })) + empty(hospitals, "No hospitals or clinics are listed.")) + card("Appointments across hospitals", window.hvTable(["Patient", "Hospital", "Doctor", "Date", "Status"], appointments.map(function (a) { return [E(a.patient_name), E(a.hospital), E(a.doctor_name), E(a.date), hvPill(a.status)]; })) + empty(appointments, "No appointments yet.")) + card("Closed facility reports", '<p class="csub">Review reported closures before they are hidden from nearby healthcare results.</p>' + window.hvTable(["Facility", "Map ID", "Reports", "Reported", "Review"], reportRows) + empty(reportRows, "No closure reports are waiting for review.")) + (hiddenRows.length ? card("Hidden facilities", window.hvTable(["Facility", "Map ID", "Hidden on", "Action"], hiddenRows)) : "");
      },
      pharmacies: async function () {
        var data = await Promise.all([hvApi("/api/pharmacies"), hvApi("/api/orders"), hvApi("/api/users")]);
        var pharmacies = data[0].pharmacies, orders = data[1].orders, accounts = data[2].users.filter(function (u) { return u.role === "pharmacy"; });
        var accountFor = function (p) { return accounts.find(function (u) { return (u.ref_id && String(u.ref_id) === String(p.id)) || String(u.org_name || u.name || "").trim().toLowerCase() === String(p.name || "").trim().toLowerCase(); }); };
        var deliveredTotal = function (list) { return list.filter(function (o) { return String(o.status).toLowerCase() === "delivered"; }).reduce(function (sum, o) { return sum + (Number(o.total) || 0); }, 0); };
        var deliveredSales = deliveredTotal(orders);
        var rows = pharmacies.map(function (p) { var related = orders.filter(function (o) { return String(o.pharmacy_id) === String(p.id); }), account = accountFor(p); return ["HV-PH-" + String(p.id).padStart(6, "0"), E(p.name), E(p.owner_name), account ? hvPill(account.status) : hvPill("Directory only"), related.length, "&#8377;" + deliveredTotal(related).toLocaleString("en-IN")]; });
        var recent = orders.slice().sort(function (a, b) { return Number(b.id) - Number(a.id); }).slice(0, 15);
        return '<div class="dstats"><div class="dstat"><div><small>Pharmacies</small><b>' + pharmacies.length + '</b></div></div><div class="dstat"><div><small>Total orders</small><b>' + orders.length + '</b></div></div><div class="dstat"><div><small>Delivered sales</small><b>&#8377;' + deliveredSales.toLocaleString("en-IN") + '</b></div></div></div>' + card("Pharmacy accounts, orders &amp; sales", '<p class="csub">Sales totals include delivered orders only. Pharmacies with an account show its registration status.</p>' + window.hvTable(["Pharmacy ID", "Pharmacy", "Owner", "Account", "Orders", "Delivered sales"], rows) + empty(pharmacies, "No pharmacies have been registered.")) + card("Recent pharmacy orders", window.hvTable(["Order", "Pharmacy", "Patient", "Medicine", "Date", "Amount", "Status"], recent.map(function (o) { var p = pharmacies.find(function (item) { return String(item.id) === String(o.pharmacy_id); }); return ["#" + o.id, E(p ? p.name : o.pharmacy_name), E(o.patient_name), E(o.medicine), E(o.date), "&#8377;" + (Number(o.total) || 0).toLocaleString("en-IN"), hvPill(o.status)]; })) + empty(recent, "No pharmacy orders yet."));
      },
      medicines: async function () { var d = await hvApi("/api/medicines/all"); return card("💊 Medicine inventory (all pharmacies)", window.hvTable(["Medicine", "Pharmacy", "Qty", "Status", "Updated"], d.medicines.map(function (m) { return [E(m.medicine_name), E(m.pharmacy_name), m.quantity, hvPill(m.available && m.quantity > 0 ? "Active" : "Cancelled").replace(/>[^<]*</, ">" + (m.available && m.quantity > 0 ? "In stock" : "Out of stock") + "<"), E((m.updated_at || "").replace("T", " "))]; }))); },
      appts: async function () { var d = await hvApi("/api/appointments"); return card("📅 Appointments", apptRows(d.appointments, false) + empty(d.appointments, "No appointments yet.")); },
      consults: async function () { var d = await hvApi("/api/appointments"); var c = d.appointments.filter(function (a) { return a.status === "Confirmed"; }); return card("🎥 Consultations (confirmed appointments)", apptRows(c) + empty(c, "No confirmed consultations yet.")); },
      records: async function () { var d = await hvApi("/api/records"); return card("Health records", window.hvTable(["Patient", "Hospital", "Title", "Type", "Date"], d.records.map(function (r) { return [E(r.patient_name) + (r.patient_code ? '<small style="display:block;color:#667085">' + E(r.patient_code) + '</small>' : ""), E(r.hospital_org || "Care provider"), E(r.title), E(r.record_type), E(r.date)]; })) + empty(d.records, "No records yet.")); },
      schemes: async function () { var d = await hvApi("/api/schemes"); return card("🎁 Schemes & Benefits", window.hvTable(["Scheme", "Description", "Eligibility"], d.schemes.map(function (x) { return [E(x.name), E(x.description), E(x.eligibility)]; })) + form(inp("scName", "Scheme name") + inp("scDesc", "Description") + inp("scElig", "Eligibility"), "+ Add scheme", "dashAddScheme()")); },
      notifs: async function () { var d = await hvApi("/api/notifications?all=true"); return card("🔔 Notifications", '<p>Read items stay in your history. Dismiss hides an item only from your inbox.</p>' + window.hvTable(["Title", "Type", "Date", "Status", ""], d.notifications.map(function (x) { return [E(x.title), hvPill(x.type), E(x.date), hvPill(x.status), notificationActions(x)]; })) + empty(d.notifications, "No notifications.") + form(inp("anTitle", "Title") + inp("anMsg", "Message"), "+ Send", "hvAddNotification()")); },
      reports: async function () { var o = await hvApi("/api/overview"), a = await hvApi("/api/appointments"), u = await hvApi("/api/users"); return card("📊 Platform totals", bars({ Users: o.users, Doctors: o.doctors, Hospitals: o.hospitals, Pharmacies: o.pharmacies, Appointments: o.appointments, Orders: o.orders })) + card("Appointments by status", bars(count(a.appointments, "status"))) + card("Users by role", bars(count(u.users, "role"))) + card("Sales", "<p>Total sales (orders not cancelled): <b>₹" + (o.sales || 0) + "</b></p>"); },
      settings: async function () {
        var data = await Promise.all([hvApi("/api/admin/sms"), hvApi("/api/admin/authorizations")]);
        var sm = data[0], auth = data[1];
        var status = sm.configured ? "Ready to send. Test with a phone number that can receive SMS." : sm.provider === "demo" ? "Not configured. Set SMS_PROVIDER and the matching gateway credentials in .env (or your hosting environment), then restart the server." : sm.provider === "unconfigured" ? "The selected provider is missing credentials. Add them to .env (or your hosting environment), then restart the server." : "Invalid SMS_PROVIDER. Choose auto, fast2sms, or twilio.";
        var adminRows = [];
        if (auth.bootstrap_email) adminRows.push([E(auth.bootstrap_email), "Configured owner", "Cannot be removed here"]);
        (auth.authorizations || []).forEach(function (item) { adminRows.push([E(item.email), "Authorized by Admin", '<button class="secondary" type="button" data-email="' + E(item.email) + '" onclick="hvRevokeAdminAuthorization(this.dataset.email)">Revoke</button>']); });
        var adminCard = card("Authorized Admin accounts", '<p class="csub">Only these approved email addresses can sign in with the Admin role.</p>' + form('<input id="adminEmailToAuthorize" type="email" placeholder="Admin email address">', "Authorize email", "hvAddAdminAuthorization()") + window.hvTable(["Email", "Access", "Action"], adminRows));
        return profCard() + pwCard + adminCard + card("SMS", '<p class="note">Provider: <b>' + E(sm.provider) + "</b> | " + E(status) + "</p><p class=\"note\">Automatic SMS goes to saved profile phone numbers. The number below is only for a test message.</p>" + form(inp("smsTo", "Phone number to test (10 digits)", "tel"), "Send test SMS", "dashSmsTest()") + '<p id="smsOut" class="note" style="display:none"></p>' + window.hvTable(["To", "Message", "Result", "When"], (sm.log || []).map(function (x) { return [E(x.to_number), E(x.text), hvPill(x.status === "sent" ? "Active" : x.status === "demo" ? "Pending" : "Cancelled"), E((x.created_at || "").replace("T", " "))]; })) + empty(sm.log || [], "No SMS attempts yet."));
      },
      support: supportSec
    },
    patient: {
      book: async function () {
        var d = await hvApi("/api/doctors"), a = await hvApi("/api/appointments");
        var requested = window.patientRequestedHospital || "";
        var matches = requested ? d.doctors.filter(function (x) {
          var hospital = (x.hospital || "").toLowerCase(), target = requested.toLowerCase();
          return hospital && (hospital === target || hospital.indexOf(target) !== -1 || target.indexOf(hospital) !== -1);
        }) : [];
        var choices = requested ? matches : d.doctors;
        var notice = requested
          ? '<p class="note">Selected nearby hospital: <b>' + E(requested) + '</b>. Choose a doctor listed for this hospital.</p>' +
            (matches.length ? "" : '<p class="note">No doctors are currently listed for this hospital in Healvia. <button type="button" class="text-button" onclick="showPatientView(\'book\')">Choose another listed hospital</button>.</p>')
          : "";
        var content = notice + '<div class="pharmacy-box"><select id="bkDoctor">' + choices.map(function (x) {
          return '<option value="' + E(x.name) + "|" + E(x.hospital) + '">' + E(x.name) + " — " + E(x.specialty) + " (" + E(x.hospital) + ")</option>";
        }).join("") + '</select><input id="bkDate" type="date"><input id="bkTime" placeholder="Time e.g. 10:30 AM"><input id="bkReason" placeholder="Reason"><button class="primary" onclick="dashBook()"' + (choices.length ? "" : " disabled") + '>Book</button></div><p id="bkResult" class="note" style="display:none"></p>';
        return card("📅 Book an appointment", content) + card("📋 My appointments", apptRows(a.appointments) + empty(a.appointments, "You have no appointments yet."));
      },
      records: async function () { var d = await hvApi("/api/records"); return card("My health records", "<p>Records entered by your hospital or care provider.</p>" + window.hvTable(["Hospital", "Title", "Type", "Date", "Notes"], d.records.map(function (r) { return [E(r.hospital_org || "Care provider"), E(r.title), E(r.record_type), E(r.date), E(r.notes)]; })) + empty(d.records, "No health records have been added yet.")); },
      messages: async function () { var d = await hvApi("/api/notifications?all=true"); return card("✉️ Messages & alerts", '<p>Read items stay in your history. Dismiss hides an item only from your inbox.</p>' + window.hvTable(["Title", "Message", "Date", "Status", ""], d.notifications.map(function (x) { return [E(x.title), E(x.message), E(x.date), hvPill(x.status), notificationActions(x)]; })) + empty(d.notifications, "No messages.")); },
      profile: async function () { return card("👤 My profile", '<p class="hv-settings-intro">Your personal details identify your account. Update your name and phone number here; sign-in and alert options are under Settings.</p>' + profCard()); },
      settings: async function () { return settingsCard("patient"); },
      support: supportSec
    },
    hospital: {
      records: async function () {
        var p = await hvApi("/api/records/patients"), d = await hvApi("/api/records");
        var options = p.patients.map(function (x) { return '<option value="' + x.id + '">' + E(x.name) + ' · ' + E(x.patient_code) + '</option>'; }).join("");
        var inputs = '<select id="hrPatient"><option value="">Select patient</option>' + options + '</select>' + inp("hrTitle", "Record title") + inp("hrType", "Type (Visit, Allergy, Test...)") + inp("hrDate", "Record date", "date") + '<textarea id="hrNotes" maxlength="4000" placeholder="Notes"></textarea>';
        return card("Patient health records", '<p>Add clinical records for patients who have visited this hospital. Patients can view their records in their account.</p>' + form(inputs, "Add record", "dashHospAddRecord()") + window.hvTable(["Patient", "Title", "Type", "Date", "Notes"], d.records.map(function (r) { return [E(r.patient_name) + (r.patient_code ? '<small style="display:block;color:#667085">' + E(r.patient_code) + '</small>' : ""), E(r.title), E(r.record_type), E(r.date), E(r.notes)]; })) + empty(d.records, "No records for your hospital yet."));
      },
      appts: async function () { var d = await hvApi("/api/appointments"); return card("📅 Appointments", apptRows(d.appointments, true) + empty(d.appointments, "No appointments yet.")); },
      doctors: async function () { var d = await hvApi("/api/doctors"); return card("👨‍⚕️ Our doctors", window.hvTable(["Name", "Specialty", "Hospital", "Status"], d.doctors.map(function (x) { return [E(x.name), E(x.specialty), E(x.hospital), hvPill(x.status)]; })) + form(inp("hdName", "Dr. Name") + inp("hdSpec", "Specialty"), "+ Add doctor", "dashHospAddDoctor()")); },
      patients: async function () { var d = await hvApi("/api/appointments"), m = {}; d.appointments.forEach(function (a) { var key = a.patient_id || ("name:" + (a.patient_name || "").toLowerCase()); var p = m[key] || (m[key] = { name: a.patient_name, code: a.patient_code, n: 0, last: "", s: "" }); p.n++; if ((a.date || "") >= p.last) { p.last = a.date || ""; p.s = a.status; } }); var k = Object.keys(m); return card("👥 Patients", window.hvTable(["Patient", "Visits", "Last visit", "Latest status"], k.map(function (n) { var p = m[n]; return [E(p.name) + (p.code ? '<small style="display:block;color:#667085">' + E(p.code) + '</small>' : ""), p.n, E(p.last), hvPill(p.s)]; })) + empty(k, "No patients yet.")); },
      profile: async function () { var h = await hvApi("/api/hospitals"), u = window.HV_USER || {}, x = h.hospitals.filter(function (r) { return (r.name || "").toLowerCase() === (u.org_name || u.name || "").toLowerCase(); })[0] || {}; return card("Hospital Profile", '<p class="hv-settings-intro">Update your hospital name, location, and contact email.</p>' + hospitalProfileFields(x, u)); },
      reports: async function () { var a = await hvApi("/api/appointments"), d = await hvApi("/api/doctors"); return card("📊 Appointments by status", bars(count(a.appointments, "status"))) + card("Summary", "<p>Total appointments: <b>" + a.appointments.length + "</b> · Doctors: <b>" + d.doctors.length + "</b></p>"); },
      messages: async function () { var d = await hvApi("/api/notifications?all=true"); return card("✉️ Messages & alerts", '<p>Read items stay in your history. Dismiss hides an item only from your inbox.</p>' + window.hvTable(["Title", "Message", "Date", "Status", ""], d.notifications.map(function (x) { return [E(x.title), E(x.message), E(x.date), hvPill(x.status), notificationActions(x)]; })) + empty(d.notifications, "No messages.")); },
      settings: hospitalSettings,
      support: supportSec
    }
  };
  var PAGE = { admin: "#sp-admin", patient: "#sp-patient", hospital: "#sp-hospital" };
  var KEYS = {
    admin: { dashboard: "dash", users: "users", doctors: "doctors", "hospitals & clinics": "hospitals", pharmacies: "pharmacies", medicines: "medicines", consultations: "consults", "health records": "records", "schemes & benefits": "schemes", notifications: "notifs", "reports & analytics": "reports", settings: "settings", support: "support" },
    patient: { dashboard: "dash", "book appointment": "book", "health records": "records", messages: "messages", profile: "profile", settings: "settings", support: "support" },
    hospital: { dashboard: "dash", appointments: "appts", doctors: "doctors", patients: "patients", "patient records": "records", "hospital profile": "profile", reports: "reports", messages: "messages", settings: "settings", support: "support" }
  };
  var orig = { admin: window.loadAdminLive, patient: window.loadPatientLive, hospital: window.loadHospitalLive };
  async function render(role) {
    var sec = cur[role], m = main[role], b = box[role];
    if (sec === "dash") {
      m.classList.remove("sec-mode"); b.innerHTML = "";
      if (role === "admin") return orig.admin();
      if (role === "hospital") return Promise.resolve(orig.hospital()).then(refreshHospitalDashboard);
      return orig[role]();
    }
    var lv = document.getElementById({ admin: "liveAdmin", patient: "livePatient", hospital: "liveHospital" }[role]); if (lv) lv.innerHTML = ""; /* avoid duplicate form ids */
    m.classList.add("sec-mode"); b.innerHTML = '<div class="dcard">Loading…</div>';
    try { b.innerHTML = await SEC[role][sec](); } catch (e) { b.innerHTML = '<div class="dcard">❌ ' + E(e.message) + "</div>"; }
  }
  window.loadAdminLive = function () { return render("admin"); };
  window.loadPatientLive = function () { return render("patient"); };
  window.loadHospitalLive = function () { return render("hospital"); };
  window.showPatientView = function (view, hospitalName) {
    if (["book", "records", "messages", "profile", "settings"].indexOf(view) === -1) return;
    window.patientRequestedHospital = hospitalName || "";
    cur.patient = view;
    var side = $(PAGE.patient + " .dside");
    if (side) side.querySelectorAll("a").forEach(function (a) {
      var label = a.textContent.replace(/[^a-zA-Z& ]/g, "").replace(/\s+/g, " ").trim().toLowerCase();
      a.classList.toggle("on", KEYS.patient[label] === view);
    });
    render("patient");
    window.scrollTo(0, 0);
  };
  var dashboardNearbyHospitals = [];
  window.bookNearbyHospital = function (index) {
    var hospital = dashboardNearbyHospitals[index];
    if (hospital) window.showPatientView("book", hospital.name);
  };
  window.loadDashboardNearbyHospitals = function () {
    var output = document.getElementById("dashboardNearbyHospitals");
    if (!output) return;
    if (!navigator.geolocation) { output.innerHTML = '<p class="note">Location is not available in this browser. Open the nearby map to search by area.</p>'; return; }
    output.innerHTML = '<p class="note">Finding hospitals near your location…</p>';
    navigator.geolocation.getCurrentPosition(async function (position) {
      try {
        var lat = position.coords.latitude, lng = position.coords.longitude, elements = [];
        for (var radius of [5000, 15000, 30000]) {
          var response = await fetch("/api/nearby?lat=" + encodeURIComponent(lat) + "&lng=" + encodeURIComponent(lng) + "&radius=" + radius);
          var data = await response.json().catch(function () { return {}; });
          if (!response.ok || data.success === false) throw new Error(data.message || "Nearby hospitals could not be loaded.");
          elements = (data.elements || []).filter(function (place) { return ((place.tags || {}).amenity || "").toLowerCase() === "hospital"; });
          if (elements.length) break;
        }
        var radians = function (value) { return value * Math.PI / 180; };
        dashboardNearbyHospitals = elements.map(function (place) {
          var point = place.center || place, plat = Number(place.lat || point.lat), plng = Number(place.lon || point.lon);
          if (!Number.isFinite(plat) || !Number.isFinite(plng)) return null;
          var dlat = radians(plat - lat), dlng = radians(plng - lng), a = Math.sin(dlat / 2) ** 2 + Math.cos(radians(lat)) * Math.cos(radians(plat)) * Math.sin(dlng / 2) ** 2;
          return { name: (place.tags || {}).name || "Hospital", lat: plat, lng: plng, distance: 12742 * Math.asin(Math.sqrt(a)) };
        }).filter(Boolean).sort(function (a, b) { return a.distance - b.distance; }).slice(0, 4);
        if (!dashboardNearbyHospitals.length) {
          output.innerHTML = '<p class="note">No hospitals were found within 30 km. Use the nearby map to search another area or see clinics.</p>';
          return;
        }
        output.innerHTML = dashboardNearbyHospitals.map(function (hospital, index) {
          var directions = "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(hospital.lat + "," + hospital.lng);
          return '<div class="nearby-dashboard-row"><div><b>' + E(hospital.name) + '</b><small>' + hospital.distance.toFixed(1) + ' km away</small></div><div class="nearby-dashboard-actions"><a href="' + directions + '" target="_blank" rel="noopener noreferrer">Directions</a><button type="button" onclick="bookNearbyHospital(' + index + ')">Book appointment</button></div></div>';
        }).join("") + '<p class="note">Directions open your map app. Booking is available when doctors for that hospital are listed in Healvia.</p>';
      } catch (error) {
        output.innerHTML = '<p class="note">' + E(error.message || "Nearby hospitals could not be loaded.") + ' Try again or search from the nearby map.</p>';
      }
    }, function (error) {
      var message = error.code === 1 ? "Location permission was denied. Allow location access or search by area on the nearby map." : "Could not get your location. Try again or search by area on the nearby map.";
      output.innerHTML = '<p class="note">' + message + '</p>';
    }, { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 });
  };
  function wire(role) {
    var page = $(PAGE[role]); if (!page) return;
    var side = $(".dside", page); main[role] = side.nextElementSibling;
    box[role] = document.createElement("div"); box[role].className = "sec-box"; main[role].insertBefore(box[role], main[role].firstChild);
    if (role !== "admin" && !side.querySelector("[data-sup]")) { var all = side.querySelectorAll("a"), lo = all[all.length - 1], sa = document.createElement("a"); sa.setAttribute("data-sup", "1"); sa.textContent = "🎧 Support"; lo.parentNode.insertBefore(sa, lo); }
    side.querySelectorAll("a").forEach(function (a) {
      var t = a.textContent.replace(/[^a-zA-Z& ]/g, "").replace(/\s+/g, " ").trim().toLowerCase();
      var key = KEYS[role][t];
      if (!key) {
        if (role === "patient" && t === "find pharmacies") a.onclick = function () { showPage("nearby"); setTimeout(function () { var b = $('.ftabs button[data-t="pharmacy"]'); if (b) b.click(); }, 80); };
        return;
      }
      if (key === "notifs" || key === "messages") { a.setAttribute("data-nb", "1"); a.querySelectorAll("i,.badge,.nbadge").forEach(function (x) { x.remove(); }); }
      a.onclick = function () { side.querySelectorAll("a").forEach(function (x) { x.classList.remove("on"); }); a.classList.add("on"); cur[role] = key; render(role); window.scrollTo(0, 0); };
    });
  }

  /* replace the mock-up sample numbers on the admin dashboard with real data */
  var agoT = function (t) { var x = (Date.now() - new Date(t)) / 1e3; return x < 60 ? "just now" : x < 3600 ? Math.floor(x / 60) + "m ago" : x < 86400 ? Math.floor(x / 3600) + "h ago" : Math.floor(x / 86400) + "d ago"; };
  async function liveify() {
    var m = main.admin; if (!m) return;
    try {
      var ov = await hvApi("/api/overview"), us = (await hvApi("/api/users")).users, ap = (await hvApi("/api/appointments")).appointments, dc = (await hvApi("/api/doctors")).doctors, ho = (await hvApi("/api/hospitals")).hospitals, ph = (await hvApi("/api/pharmacies")).pharmacies;
      var top = m.querySelector(":scope > .dstats");
      if (top) { var v = [ov.users, ov.doctors, ov.hospitals, ov.appointments]; top.querySelectorAll(".dstat").forEach(function (c, i) { c.querySelector("b").textContent = v[i]; var up = c.querySelector(".up"); if (up) up.remove(); }); }
      var wk = Date.now() - 7 * 864e5, rc = function (a) { return a.filter(function (x) { return new Date(x.created_at) >= wk; }).length; };
      var g = m.querySelector(":scope > .dgrid3");
      if (g) {
        var t = g.querySelector("table");
        if (t) t.innerHTML = "<tr><th>#</th><th>Patient</th><th>Doctor</th><th>Date &amp; Time</th><th>Status</th></tr>" + (ap.slice(0, 5).map(function (a) { return "<tr><td>#AP" + String(a.id).padStart(4, "0") + "</td><td>" + E(a.patient_name) + "</td><td>" + E(a.doctor_name) + "</td><td>" + E(a.date) + "<br>" + E(a.time || "") + "</td><td>" + hvPill(a.status) + "</td></tr>"; }).join("") || '<tr><td colspan="5">No appointments yet.</td></tr>');
        var cnt = [rc(us), rc(dc), rc(ho), rc(ph)]; g.querySelectorAll(".regrow b").forEach(function (x, i) { x.textContent = "+" + cnt[i]; });
        g.querySelectorAll(".regrow .spark").forEach(function (x) { x.remove(); });
        var card2 = g.querySelectorAll(":scope > .dcard")[1];
        if (card2) {
          card2.querySelectorAll(".actrow").forEach(function (x) { x.remove(); });
          var items = [].concat(us.map(function (u) { return { t: "New user registered", s: u.name, at: u.created_at, i: "👤" }; }), ap.map(function (a) { return { t: "New appointment booked", s: a.patient_name + " with " + a.doctor_name, at: a.created_at, i: "📅" }; }), dc.map(function (d) { return { t: "Doctor added", s: d.name, at: d.created_at, i: "👨‍⚕️" }; }), ho.map(function (h) { return { t: "Hospital registered", s: h.name, at: h.created_at, i: "🏥" }; }), ph.map(function (x) { return { t: "Pharmacy added", s: x.name, at: x.created_at, i: "🏪" }; })).sort(function (a, b) { return String(b.at).localeCompare(String(a.at)); }).slice(0, 4);
          card2.insertAdjacentHTML("beforeend", items.map(function (x) { return '<div class="actrow"><div class="aic" style="background:#e7f6ee">' + x.i + "</div><div><b>" + E(x.t) + "</b><small>" + E(x.s) + "</small></div><time>" + agoT(x.at) + "</time></div>"; }).join("") || '<p class="csub">No activity yet.</p>');
        }
      }
      var act = us.length ? Math.round(us.filter(function (u) { return u.status === "Active"; }).length * 100 / us.length) : 0;
      var dn = m.querySelector(".donut"); if (dn) { dn.style.background = "conic-gradient(#16a06b 0 " + act + "%, #e4e7ec " + act + "% 100%)"; dn.querySelector("b").textContent = act + "%"; }
      var fl = m.querySelectorAll('[style*="float:right"]'); if (fl[0]) fl[0].textContent = act + "%"; if (fl[1]) fl[1].textContent = (100 - act) + "%";
      var lt = m.querySelector(":scope > .dcard table");
      if (lt) lt.innerHTML = "<tr><th>Name</th><th>Email</th><th>Role</th><th>Registered On</th></tr>" + (us.slice(0, 5).map(function (u) { return "<tr><td>" + E(u.name) + "</td><td>" + E(u.email) + "</td><td>" + hvPill(u.role) + "</td><td>" + E((u.created_at || "").slice(0, 10)) + "</td></tr>"; }).join("") || '<tr><td colspan="4">No users yet.</td></tr>');
    } catch (e) { /* not logged in yet */ }
  }
  async function refreshHospitalDashboard() {
    var page = $(PAGE.hospital), user = window.HV_USER || {}, org = user.org_name || user.name || "Hospital";
    var data = await Promise.all([hvApi("/api/appointments"), hvApi("/api/doctors"), hvApi("/api/hospitals")]);
    var appointments = data[0].appointments || [], doctors = data[1].doctors || [];
    var hospital = (data[2].hospitals || []).filter(function (x) { return (x.name || "").toLowerCase() === org.toLowerCase(); })[0] || {};
    var avatar = $(".davatar .av", page), identity = avatar && avatar.nextElementSibling;
    if (avatar) avatar.textContent = String(user.name || org).trim().charAt(0).toUpperCase();
    if (identity) { var node = identity.firstChild; if (node && node.nodeType === 3) node.nodeValue = user.name || org; if (identity.querySelector("small")) identity.querySelector("small").textContent = org; }
    var title = $(".dmain > .dtitle", page), bannerTitle = $(".appt-banner h3", page), location = $(".appt-banner p", page);
    if (title) title.textContent = org;
    if (bannerTitle) bannerTitle.textContent = "\uD83C\uDFE5 " + org;
    if (location) location.textContent = hospital.location || "Hospital account";
    var patients = {}, pending = 0;
    appointments.forEach(function (a) { patients[a.patient_id || String(a.patient_name || "").toLowerCase()] = true; if ((a.status || "").toLowerCase() === "pending") pending++; });
    var stats = $(".dstats", page), cards = stats ? stats.querySelectorAll(".dstat") : [], values = [appointments.length, doctors.length, Object.keys(patients).length, pending];
    cards.forEach(function (item, i) { var value = item.querySelector("b"); if (value && values[i] !== undefined) value.textContent = String(values[i]); var trend = item.querySelector(".up"); if (trend) trend.remove(); });
    var dashCards = page.querySelectorAll(".dgrid > .dcard"), apptCard = dashCards[0];
    if (apptCard) {
      var rows = Array.from(apptCard.querySelectorAll(".actrow")), quick = apptCard.querySelector(".qa-grid"), oldEmpty = apptCard.querySelector(".hv-empty-upcoming");
      rows.forEach(function (row) { row.remove(); }); if (oldEmpty) oldEmpty.remove();
      var heading = apptCard.querySelector("h3"); if (heading && heading.firstChild) heading.firstChild.nodeValue = "Appointments ";
      var future = appointments.filter(function (a) { return a.date && a.date >= new Date().toISOString().slice(0, 10); }).slice(0, 4);
      if (!future.length) apptCard.insertBefore(Object.assign(document.createElement("p"), { className: "csub hv-empty-upcoming", textContent: "No upcoming appointments." }), apptCard.querySelector("h3[style]") || quick);
      future.forEach(function (a) { var row = document.createElement("div"); row.className = "actrow"; row.innerHTML = '<div class="aic" style="background:#e7f6ee">&#128467;</div><div><b>' + E(a.patient_name || "Patient") + '</b><small>' + E(a.doctor_name || "Doctor") + '</small></div><time>' + E(a.date) + (a.time ? " &middot; " + E(a.time) : "") + "</time>"; apptCard.insertBefore(row, apptCard.querySelector("h3[style]") || quick); });
    }
    var summary = dashCards[1], total = appointments.length, statuses = count(appointments, "status"), colors = { Pending: "#f59e0b", Confirmed: "#10a06e", Rejected: "#e05252", Cancelled: "#98a2b3" };
    if (summary) {
      var heading = summary.querySelector("h3"), donut = summary.querySelector(".donut"), legend = summary.querySelector(".donut + div"), offset = 0, slices = [];
      if (heading) heading.textContent = "Appointments by status";
      Object.keys(statuses).forEach(function (key) { var next = offset + (total ? statuses[key] * 100 / total : 0); slices.push((colors[key] || "#8b7fd4") + " " + offset + "% " + next + "%"); offset = next; });
      if (donut) { donut.style.background = slices.length ? "conic-gradient(" + slices.join(",") + ")" : "conic-gradient(#dce5df 0 100%)"; var number = donut.querySelector("b"); if (number) number.textContent = String(total); }
      if (legend) legend.innerHTML = Object.keys(statuses).length ? Object.keys(statuses).map(function (key) { return '<div>' + E(key) + '<b style="float:right">' + statuses[key] + "</b></div>"; }).join("") : "<div>No appointments yet.</div>";
    }
  }
  function openSec(role, key) { var side = $(".dside", $(PAGE[role])); cur[role] = key; side.querySelectorAll("a").forEach(function (a) { a.classList.toggle("on", KEYS[role][a.textContent.replace(/[^a-zA-Z& ]/g, "").replace(/\s+/g, " ").trim().toLowerCase()] === key); }); render(role); window.scrollTo(0, 0); }
  window.hvAdminSection = function (key) { openSec("admin", key); };
  window.hvReloadAdminSection = function () { return render("admin"); };
  (function wireExtras() {
    var pg = $("#sp-admin"); if (!pg) return;
    pg.querySelectorAll(".qa").forEach(function (q) { var t = q.textContent; q.onclick = function () { openSec("admin", /Appointments/.test(t) ? "appts" : /Doctor/.test(t) ? "doctors" : /Pharmacy/.test(t) ? "pharmacies" : "hospitals"); }; });
    pg.querySelectorAll(".viewall").forEach(function (v) { var h = v.parentNode.textContent; v.style.cursor = "pointer"; v.onclick = function () { openSec("admin", /Appointments/.test(h) ? "appts" : /Activity/.test(h) ? "reports" : "users"); }; });
    var bell = $(".dbell", pg); if (bell) bell.onclick = function () { openSec("admin", "notifs"); };
    ["patient", "hospital"].forEach(function (role) {
      var el = $(".dbell", $(PAGE[role])); if (!el) return;
      el.setAttribute("role", "button"); el.setAttribute("tabindex", "0");
      el.setAttribute("aria-label", "Open notifications and messages");
      var open = function () { openSec(role, "messages"); };
      el.onclick = open; el.onkeydown = function (event) { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); open(); } };
    });
    var hospitalPage = $(PAGE.hospital);
    if (hospitalPage) {
      var profileButton = $(".appt-banner .primary", hospitalPage);
      if (profileButton) profileButton.onclick = function () { openSec("hospital", "profile"); };
      hospitalPage.querySelectorAll(".qa").forEach(function (action) {
        var label = action.textContent.replace(/\s+/g, " ").trim().toLowerCase();
        var destination = label.indexOf("add doctor") !== -1 ? "doctors" :
          label.indexOf("view patients") !== -1 ? "patients" :
          label.indexOf("manage schedule") !== -1 ? "appts" :
          label.indexOf("reports") !== -1 ? "reports" :
          label.indexOf("medicine availability") !== -1 ? "medicine" : "";
        if (!destination) return;
        action.setAttribute("role", "button");
        action.setAttribute("tabindex", "0");
        action.onclick = function () { if (destination === "medicine") showPage("medicine"); else openSec("hospital", destination); };
        action.onkeydown = function (event) {
          if (event.key === "Enter" || event.key === " ") { event.preventDefault(); if (destination === "medicine") showPage("medicine"); else openSec("hospital", destination); }
        };
      });
    }
    var patientPage = $(PAGE.patient);
    if (patientPage) {
      patientPage.querySelectorAll(".qa-grid .qa").forEach(function (action) {
        var label = action.textContent.replace(/\s+/g, " ").trim().toLowerCase();
        var run = label.indexOf("symptoms") !== -1 ? function () { showPage("symptoms"); } :
          label.indexOf("health records") !== -1 ? function () { showPatientView("records"); } :
          label.indexOf("messages") !== -1 ? function () { showPatientView("messages"); } :
          label.indexOf("emergency") !== -1 ? function () { showPage("nearby"); } : null;
        if (!run) return;
        action.setAttribute("role", "button"); action.setAttribute("tabindex", "0"); action.onclick = run;
        action.onkeydown = function (event) { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); run(); } };
      });
      patientPage.querySelectorAll(".quick4 .q4").forEach(function (action) {
        var label = action.textContent.replace(/\s+/g, " ").trim().toLowerCase();
        var run = label.indexOf("book appointment") !== -1 ? function () { showPatientView("book"); } :
          label.indexOf("find hospitals") !== -1 ? function () { showPage("nearby"); } :
          label.indexOf("find pharmacies") !== -1 ? function () { showPage("nearby"); setTimeout(function () { var tab = $('.ftabs button[data-t="pharmacy"]'); if (tab) tab.click(); }, 80); } :
          label.indexOf("check symptoms") !== -1 ? function () { showPage("symptoms"); } : null;
        if (!run) return;
        action.setAttribute("role", "button"); action.setAttribute("tabindex", "0"); action.onclick = run;
        action.onkeydown = function (event) { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); run(); } };
      });
    }
  })();
  window.dashBook = window.hvBook = async function () { try { var parts = bkDoctor.value.split("|"); var d = await hvApi("/api/appointments", { method: "POST", body: JSON.stringify({ doctor_name: parts[0], hospital: parts[1] || "", date: bkDate.value, time: bkTime.value, reason: bkReason.value }) }); await window.loadPatientLive(); dashFlash("bkResult", d.message, 1); } catch (e) { dashFlash("bkResult", e.message); } };
  window.hvNotificationState = async function (id, action) {
    try {
      await hvApi("/api/notifications/" + id + (action === "read" ? "/read" : ""), { method: action === "read" ? "PATCH" : "DELETE" });
      await render((window.HV_USER || {}).role || "patient");
    } catch (e) { alert(e.message || "Notification could not be updated."); }
  };
  window.hvOrder = async function () { try { var d = await hvApi("/api/orders", { method: "POST", body: JSON.stringify({ medicine: odMed.value, pharmacy_id: parseInt(odPharmacy.value), quantity: odQty.value || "1 Strip" }) }); await window.loadPatientLive(); var r = document.getElementById("odResult"); if (r) { r.style.display = "block"; r.textContent = "✅ " + d.message; } } catch (e) { var r2 = document.getElementById("odResult"); if (r2) { r2.style.display = "block"; r2.textContent = "❌ " + e.message; } } };
  var oldDoLogin = window.doLogin; if (oldDoLogin) window.doLogin = async function () { var r = await oldDoLogin.apply(this, arguments); setTimeout(window.pollNotifs, 500); return r; };
  window.dashSmsTest = async function () { try { var d = await hvApi("/api/admin/sms/test", { method: "POST", body: JSON.stringify({ to: smsTo.value }) }); await render("admin"); dashFlash("smsOut", d.message, d.success); } catch (e) { dashFlash("smsOut", e.message); } };
  window.dashSaveHospitalProfile = async function () {
    try {
      var data = await hvApi("/api/hospital/profile", { method: "POST", body: JSON.stringify({
        name: document.getElementById("hsHospitalName").value,
        location: document.getElementById("hsHospitalLocation").value,
        email: document.getElementById("hsHospitalEmail").value
      }) });
      window.HV_USER = data.user; localStorage.setItem("healviaUser", JSON.stringify(data.user)); hvSyncNav();
      var page = $(PAGE.hospital), name = data.hospital.name, header = $(".davatar .av", page), identity = header && header.nextElementSibling;
      if (identity && identity.querySelector("small")) identity.querySelector("small").textContent = name;
      var title = $(".dmain > .dtitle", page), banner = $(".appt-banner h3", page), location = $(".appt-banner p", page);
      if (title) title.textContent = name;
      if (banner) banner.textContent = "🏥 " + name;
      if (location) location.textContent = data.hospital.location || "Hospital account";
      document.getElementById("hsHospitalName").value = data.hospital.name || "";
      document.getElementById("hsHospitalLocation").value = data.hospital.location || "";
      document.getElementById("hsHospitalEmail").value = data.hospital.email || data.user.email || "";
      dashFlash("hsHospitalProfileResult", "Hospital profile and contact email saved.", 1);
    } catch (error) { dashFlash("hsHospitalProfileResult", error.message || "Hospital profile could not be saved."); }
  };
  window.dashSendSupport = async function () { try { var d = await hvApi("/api/support", { method: "POST", body: JSON.stringify({ subject: spSubject.value, message: spMsg.value }) }); if (HV_USER.role === "pharmacy" && window.loadPharmacySupportState) await window.loadPharmacySupportState(); else await render(HV_USER.role); dashFlash("spOut", d.message, 1); } catch (e) { dashFlash("spOut", e.message); } };
  window.dashAskSupport = async function () {
    var question = document.getElementById("spAiQuestion"), language = document.getElementById("spAiLanguage");
    var consent = document.getElementById("spAiConsent"), output = document.getElementById("spAiOut");
    if (!question || !language || !consent || !output) return;
    output.style.display = "block";
    if (!consent.checked) { output.textContent = "Please confirm the privacy notice and remove personal or medical details."; return; }
    try {
      var d = await hvApi("/api/support/assistant", { method: "POST", body: JSON.stringify({ question: question.value, language: language.value, consent: true }) });
      output.textContent = d.answer + (d.ticket_created ? " (Admin follow-up ticket #" + d.ticket_id + " created.)" : "");
    } catch (e) { output.textContent = e.message; }
  };
  window.dashResolve = async function (id) { try { await hvApi("/api/support/" + id + "/resolve", { method: "PATCH" }); render("admin"); } catch (e) { alert(e.message); } };
  /* live notifications: toast + bell badge + refresh when something new arrives */
  var tbox = document.createElement("div"); tbox.id = "hvToasts"; document.body.appendChild(tbox);
  function toast(n) { var t = document.createElement("div"); t.className = "hv-toast"; t.innerHTML = "<b>🔔 " + E(n.title) + "</b>" + E(n.message); tbox.appendChild(t); setTimeout(function () { t.remove(); }, 9000); }
  window.pollNotifs = async function () {
    var u = window.HV_USER; if (!u || !u.id) return;
    try {
      var d = await (await fetch("/api/notifications")).json(); if (!d.success) return;
      var L = d.notifications, mx = L.length ? L[0].id : 0, kT = "hvToast_" + u.id, seen = localStorage.getItem(kT);
      window._maxNotif = mx;
      if (seen === null) localStorage.setItem(kT, mx);
      else {
        var fresh = L.filter(function (n) { return n.id > +seen; }).reverse();
        if (fresh.length) {
          fresh.slice(-3).forEach(toast); localStorage.setItem(kT, mx);
          var ae = document.activeElement, typing = ae && /INPUT|TEXTAREA|SELECT/.test(ae.tagName);
          if (!typing) { if (cur[u.role] !== undefined) render(u.role); else if (u.role === "pharmacy" && window.loadPharmacyLive) window.loadPharmacyLive(); }
        }
      }
      var un = L.filter(function (n) { return n.status !== "Read"; }).length;
      document.querySelectorAll(".dbell").forEach(function (bell) {
        var badge = bell.querySelector("i");
        if (!badge) { badge = document.createElement("i"); bell.appendChild(badge); }
        badge.textContent = un; badge.style.display = un ? "" : "none";
      });
      document.querySelectorAll("[data-nb]").forEach(function (a) { var b = a.querySelector(".nbadge"); if (!b) { b = document.createElement("span"); b.className = "nbadge"; b.style.cssText = "float:right;background:#e5484d;color:#fff;border-radius:10px;padding:0 7px;font-size:11px"; a.appendChild(b); } b.textContent = un; b.style.display = un ? "" : "none"; });
    } catch (e) { /* offline */ }
  };
  setInterval(window.pollNotifs, 12000); setTimeout(window.pollNotifs, 1500);
  if (location.protocol === "file:") { var bn = document.createElement("div"); bn.className = "hv-banner"; bn.textContent = "You opened this file directly. Run  python app.py  and open http://127.0.0.1:5000 instead."; document.body.prepend(bn); }
  window.dashFlash = function (id, msg, ok) { var n = document.getElementById(id); if (n) { n.style.display = "block"; n.textContent = (ok ? "✅ " : "❌ ") + msg; } };
  window.dashAddScheme = async function () { try { await hvApi("/api/schemes", { method: "POST", body: JSON.stringify({ name: scName.value, description: scDesc.value, eligibility: scElig.value }) }); render("admin"); } catch (e) { alert(e.message); } };
  window.dashHospAddRecord = async function () { try { await hvApi("/api/records", { method: "POST", body: JSON.stringify({ patient_id: parseInt(hrPatient.value, 10), title: hrTitle.value, record_type: hrType.value, date: hrDate.value, notes: hrNotes.value }) }); render("hospital"); } catch (e) { alert(e.message); } };
  window.dashHospAddDoctor = async function () { try { await hvApi("/api/doctors", { method: "POST", body: JSON.stringify({ name: hdName.value, specialty: hdSpec.value, hospital: (HV_USER && HV_USER.org_name) || "" }) }); render("hospital"); } catch (e) { alert(e.message); } };
  window.dashChangePw = async function () { try { var d = await hvApi("/api/auth/change-password", { method: "POST", body: JSON.stringify({ old_password: cpOld.value, new_password: cpNew.value }) }); dashFlash("cpMsg", d.message, 1); cpOld.value = cpNew.value = ""; } catch (e) { dashFlash("cpMsg", e.message); } };
  window.dashSaveProfile = async function () { try { var d = await hvApi("/api/auth/profile", { method: "POST", body: JSON.stringify({ name: pfName.value, phone: pfPhone.value }) }); window.HV_USER = d.user; localStorage.setItem("healviaUser", JSON.stringify(d.user)); hvSyncNav(); dashFlash("pfMsg", "Profile saved.", 1); } catch (e) { dashFlash("pfMsg", e.message); } };
  var oldShow = window.showPage;
  window.showPage = function (p) { oldShow(p); if (cur[p] && p !== "nearby") { /* logging in again resets to the main dashboard view */ } };
  ["admin", "patient", "hospital"].forEach(wire);
  /* reset to the dashboard view after logout / role change */
  var oldLogout = window.hvLogout;
  window.hvLogout = async function () { ["admin", "patient", "hospital"].forEach(function (r) { cur[r] = "dash"; if (main[r]) main[r].classList.remove("sec-mode"); box[r].innerHTML = ""; var s = $(".dside", $(PAGE[r])); s.querySelectorAll("a").forEach(function (x, i) { x.classList.toggle("on", i === 0); }); }); return oldLogout(); };

  /* ---------- MAPS: works without GPS, and survives a blocked CDN ---------- */
  if (!window.L) { var l = document.createElement("link"); l.rel = "stylesheet"; l.href = "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css"; document.head.appendChild(l); var sc = document.createElement("script"); sc.src = "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js"; document.head.appendChild(sc); }
  var st = document.getElementById("locationStatus");
  if (st) {
    var row = document.createElement("div"); row.className = "mapfind";
    row.innerHTML = '<input id="placeQ" placeholder="No GPS? Type your town or area (e.g. Hassan)"><button class="secondary" onclick="searchPlace()">🔎 Search this place</button>';
    st.parentNode.insertBefore(row, st);
    document.getElementById("placeQ").addEventListener("keydown", function (e) { if (e.key === "Enter") searchPlace(); });
  }
  window.searchPlace = async function () {
    var q = document.getElementById("placeQ").value.trim(), s = document.getElementById("locationStatus");
    if (!q) return;
    s.textContent = "🔎 Searching for " + q + "…";
    try {
      var r = await fetch("/api/geocode?q=" + encodeURIComponent(q)), d = await r.json();
      if (!d.success) throw new Error(d.message);
      initializeHealthcareMap(d.lat, d.lng); window.userPos = [d.lat, d.lng];
      s.textContent = "📍 Showing places near " + d.name.split(",").slice(0, 2).join(",");
      loadNearbyHealthcare(d.lat, d.lng);
    } catch (e) { s.textContent = "⚠️ " + e.message; }
  };
  window.reportClosed = async function (i) {
    var it = nearbyItems[i]; if (!it || !it.key) return;
    if (!confirm('Report "' + it.name + '" as closed? Two different reports notify an Admin. The place stays visible until reviewed.')) return;
    try {
      var r = await fetch("/api/facility/report", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key: it.key, name: it.name }) });
      var d = await r.json();
      if (!r.ok || !d.success) throw new Error(d.message || "Could not send the report.");
      alert(d.message);
    } catch (e) { alert(e.message || "Could not send the report. Try again."); }
  };
  /* Demo mode controls sample accounts and data, not dashboard features. */
  fetch("/api/config").then(function (r) { return r.json(); }).then(function (config) {
    if (!config.demo) document.querySelectorAll("[data-demo-only]").forEach(function (element) { element.style.display = "none"; });
  }).catch(function () {});
})();
