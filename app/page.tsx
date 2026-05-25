"use client";
import { useState } from "react";
import {
  getToken, getPatientIhs, getPractitionerByIhs,
  createLocation, createEncounter,
} from "./lib/api";

type Screen = "dashboard" | "register" | "queue" | "poli";
type Status = "idle"|"loading"|"success"|"error";

interface PatientForm {
  nik: string; nama: string; tgl_lahir: string;
  jenis_kelamin: string; no_hp: string; alamat: string;
  keluhan: string; poli: string;
}

interface SessionData {
  patient_ihs_id: string;
  practitioner_ihs_id: string;
  location_id: string;
  encounter_id: string;
  patient_name: string;
  practitioner_name: string;
}

interface PoliItem {
  id: string;
  nama: string;
  location_id: string;
  created_at: string;
}

interface PoliForm {
  nama: string;
  tipe: string;
}

const DOKTER_LIST = [
  { ihs: "10006926841", nama: "dr. Ahmad Fauzi, Sp.PD", spesialis: "Penyakit Dalam", sesi: "08:00–12:00", kuota: 20, terisi: 14 },
  { ihs: "10006926841", nama: "dr. Siti Rahayu, Sp.A",  spesialis: "Anak",           sesi: "08:00–11:00", kuota: 15, terisi: 9  },
  { ihs: "10006926841", nama: "dr. Budi Santoso, Sp.B",  spesialis: "Bedah Umum",     sesi: "13:00–17:00", kuota: 12, terisi: 5  },
];

const INITIAL_POLI: PoliItem[] = [
  { id: "1", nama: "Poli Umum",           location_id: "loc-default-001", created_at: "10/05/2026 07:00" },
  { id: "2", nama: "Poli Anak",           location_id: "loc-default-002", created_at: "10/05/2026 07:00" },
  { id: "3", nama: "Poli Penyakit Dalam", location_id: "loc-default-003", created_at: "10/05/2026 07:05" },
];

const QUEUE_INIT: {no:string;nama:string;poli:string;status:string;jam:string}[] = [
  {no:"A001",nama:"Budi Hartono",    poli:"Poli Umum",           status:"Dipanggil",jam:"08:15"},
  {no:"A002",nama:"Dewi Anggraini",  poli:"Poli Umum",           status:"Menunggu", jam:"08:30"},
  {no:"A003",nama:"Riko Pratama",    poli:"Poli Anak",           status:"Menunggu", jam:"08:45"},
  {no:"A004",nama:"Siska Wulandari", poli:"Poli Penyakit Dalam", status:"Menunggu", jam:"09:00"},
];

export default function Home() {
  const [screen, setScreen]               = useState<Screen>("dashboard");
  const [poliList, setPoliList]           = useState<PoliItem[]>(INITIAL_POLI);
  const [poliForm, setPoliForm]           = useState<PoliForm>({ nama: "", tipe: "ro" });
  const [poliStatus, setPoliStatus]       = useState<Status>("idle");
  const [poliError, setPoliError]         = useState<string | null>(null);
  const [queue, setQueue]                 = useState(QUEUE_INIT);
  const [selectedDokter, setSelectedDokter] = useState(0);
  const [status, setStatus]               = useState<Status>("idle");
  const [session, setSession]             = useState<SessionData | null>(null);
  const [error, setError]                 = useState<string | null>(null);
  const [log, setLog]                     = useState<string[]>([]);

  // Form pendaftaran — default poli diambil dari poliList[0]
  const [form, setForm] = useState<PatientForm>({
    nik: "9271060312000001", nama: "", tgl_lahir: "", jenis_kelamin: "",
    no_hp: "", alamat: "", keluhan: "", poli: INITIAL_POLI[0].nama,
  });

  function addLog(msg: string) { setLog(p => [`[${new Date().toLocaleTimeString("id-ID")}] ${msg}`, ...p]); }
  function setF(k: keyof PatientForm) { return (v: string) => setForm(f => ({ ...f, [k]: v })); }

  // ── Daftarkan Pasien ──────────────────────────────────────────────────────
  async function handleDaftar() {
    if (!form.nik || !form.nama || !form.poli) {
      setError("Lengkapi NIK, Nama, dan Poli terlebih dahulu."); return;
    }
    setError(null); setStatus("loading"); setSession(null); setLog([]);
    const dokter  = DOKTER_LIST[selectedDokter];
    const locName = `${form.poli} ${Date.now()}`;

    try {
      addLog("Mengambil access token OAuth2...");
      const t = await getToken();
      if (!t.ok) throw new Error(t.data.detail as string);
      addLog("Token berhasil.");

      addLog(`Mencari IHS Number pasien NIK ${form.nik}...`);
      const p = await getPatientIhs(form.nik);
      if (!p.ok) throw new Error(p.data.detail as string);
      const patient_ihs_id = p.data.patient_ihs_id as string;
      const patient_name   = p.data.patient_name   as string;
      addLog(`Pasien ditemukan: ${patient_name} (${patient_ihs_id})`);

      addLog(`Mengambil data dokter IHS ${dokter.ihs}...`);
      const pr = await getPractitionerByIhs(dokter.ihs);
      if (!pr.ok) throw new Error(pr.data.detail as string);
      const practitioner_ihs_id = pr.data.practitioner_ihs_id as string;
      addLog(`Dokter: ${dokter.nama} (${practitioner_ihs_id})`);

      addLog(`Membuat Location: ${locName}...`);
      const loc = await createLocation(locName);
      if (!loc.ok) throw new Error(loc.data.detail as string);
      const location_id = loc.data.location_id as string;
      addLog(`Location ID: ${location_id}`);

      addLog("Mendaftarkan Encounter ke SATUSEHAT...");
      const enc = await createEncounter(patient_ihs_id, practitioner_ihs_id, location_id);
      if (!enc.ok) throw new Error(enc.data.detail as string);
      const encounter_id = enc.data.encounter_id as string;
      addLog(`Encounter berhasil! ID: ${encounter_id}`);

      const noAntrian = `A${String(queue.length + 1).padStart(3, "0")}`;
      setQueue(q => [...q, {
        no: noAntrian, nama: form.nama, poli: form.poli, status: "Menunggu",
        jam: new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }),
      }]);

      setSession({ patient_ihs_id, practitioner_ihs_id, location_id, encounter_id, patient_name, practitioner_name: dokter.nama });
      setStatus("success");
    } catch (e) {
      const msg = (e as Error).message;
      setError(msg); addLog(`ERROR: ${msg}`); setStatus("error");
    }
  }

  // ── Tambah Poli ───────────────────────────────────────────────────────────
  async function handleTambahPoli() {
    if (!poliForm.nama.trim()) {
      setPoliError("Nama poli tidak boleh kosong."); return;
    }
    setPoliError(null); setPoliStatus("loading");

    const t = await getToken();
    if (!t.ok) { setPoliError(t.data.detail as string); setPoliStatus("error"); return; }

    const uniqueName = `${poliForm.nama.trim()} ${Date.now()}`;
    const loc = await createLocation(uniqueName);
    if (!loc.ok) { setPoliError(loc.data.detail as string); setPoliStatus("error"); return; }

    const location_id = loc.data.location_id as string;
    const now = new Date().toLocaleString("id-ID", {
      day: "2-digit", month: "2-digit", year: "numeric",
      hour: "2-digit", minute: "2-digit",
    });

    const newPoli: PoliItem = {
      id: String(Date.now()),
      nama: poliForm.nama.trim(),
      location_id,
      created_at: now,
    };

    setPoliList(prev => [...prev, newPoli]);
    setPoliForm({ nama: "", tipe: "ro" });
    setPoliStatus("success");
    setTimeout(() => setPoliStatus("idle"), 3000);
  }

  // ── Derived ───────────────────────────────────────────────────────────────
  const menunggu  = queue.filter(q => q.status === "Menunggu").length;
  const poliNames = poliList.map(p => p.nama);

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div style={{ display: "flex", height: "100vh", overflow: "hidden", background: "var(--color-background-tertiary)", fontFamily: "var(--font-sans)" }}>

      {/* ── Sidebar ── */}
      <aside style={{ width: 220, background: "var(--color-background-primary)", borderRight: "0.5px solid var(--color-border-tertiary)", display: "flex", flexDirection: "column", flexShrink: 0 }}>
        <div style={{ padding: "20px 16px 12px", borderBottom: "0.5px solid var(--color-border-tertiary)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div style={{ width: 32, height: 32, borderRadius: 8, background: "#1a7a4a", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <i className="ti ti-heartbeat" style={{ fontSize: 18, color: "white" }} aria-hidden="true" />
            </div>
            <div>
              <div style={{ fontWeight: 500, fontSize: 14, color: "var(--color-text-primary)", lineHeight: 1.2 }}>SATUSEHAT</div>
              <div style={{ fontSize: 11, color: "var(--color-text-secondary)" }}>RS Contoh Sehat</div>
            </div>
          </div>
        </div>

        <nav style={{ padding: "8px 8px", flex: 1 }}>
          {([
            { id: "dashboard", icon: "ti-layout-dashboard",  label: "Dashboard"    },
            { id: "register",  icon: "ti-user-plus",         label: "Pendaftaran"  },
            { id: "queue",     icon: "ti-list-numbers",      label: "Antrian"      },
            { id: "poli",      icon: "ti-building-hospital", label: "Poli & Lokasi"},
          ] as { id: Screen; icon: string; label: string }[]).map(item => (
            <button key={item.id} onClick={() => setScreen(item.id)} style={{
              width: "100%", display: "flex", alignItems: "center", gap: 10, padding: "9px 10px",
              borderRadius: "var(--border-radius-md)", marginBottom: 2, border: "none", cursor: "pointer",
              background: screen === item.id ? "var(--color-background-secondary)" : "transparent",
              color:      screen === item.id ? "var(--color-text-primary)"         : "var(--color-text-secondary)",
              fontWeight: screen === item.id ? 500 : 400, fontSize: 14, textAlign: "left",
            }}>
              <i className={`ti ${item.icon}`} style={{ fontSize: 18 }} aria-hidden="true" />
              {item.label}
            </button>
          ))}
        </nav>

        <div style={{ padding: "12px 16px", borderTop: "0.5px solid var(--color-border-tertiary)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div style={{ width: 30, height: 30, borderRadius: "50%", background: "var(--color-background-info)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 500, color: "var(--color-text-info)" }}>AD</div>
            <div>
              <div style={{ fontSize: 13, fontWeight: 500, color: "var(--color-text-primary)" }}>Admin</div>
              <div style={{ fontSize: 11, color: "var(--color-text-secondary)" }}>Resepsionis</div>
            </div>
          </div>
        </div>
      </aside>

      {/* ── Main ── */}
      <main style={{ flex: 1, overflow: "auto", display: "flex", flexDirection: "column" }}>

        {/* Topbar */}
        <header style={{ background: "var(--color-background-primary)", borderBottom: "0.5px solid var(--color-border-tertiary)", padding: "0 24px", height: 52, display: "flex", alignItems: "center", justifyContent: "space-between", flexShrink: 0 }}>
          <h1 style={{ fontSize: 16, fontWeight: 500, color: "var(--color-text-primary)", margin: 0 }}>
            {screen === "dashboard" ? "Dashboard"
              : screen === "register" ? "Pendaftaran Pasien Baru"
              : screen === "poli"     ? "Poli & Lokasi"
              : "Antrian Hari Ini"}
          </h1>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#1a7a4a" }} />
            <span style={{ fontSize: 13, color: "var(--color-text-secondary)" }}>
              Sandbox · {new Date().toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
            </span>
          </div>
        </header>

        <div style={{ padding: 24, flex: 1 }}>

          {/* ══════════════════════ DASHBOARD ══════════════════════ */}
          {screen === "dashboard" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>

              {/* Stat cards — poli sinkron dengan poliList */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 12 }}>
                {[
                  { icon: "ti-users",             label: "Pasien Hari Ini", val: String(queue.length),    color: "var(--color-text-info)"    },
                  { icon: "ti-clock",             label: "Menunggu",        val: String(menunggu),         color: "var(--color-text-warning)" },
                  { icon: "ti-check",             label: "Selesai",         val: "8",                      color: "var(--color-text-success)" },
                  { icon: "ti-stethoscope",       label: "Dokter Aktif",    val: String(DOKTER_LIST.length), color: "var(--color-text-primary)" },
                  { icon: "ti-building-hospital", label: "Poli Aktif",      val: String(poliList.length),  color: "var(--color-text-info)"    },
                ].map(c => (
                  <div key={c.label} style={{ background: "var(--color-background-secondary)", borderRadius: "var(--border-radius-md)", padding: "1rem", display: "flex", flexDirection: "column", gap: 6 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <i className={`ti ${c.icon}`} style={{ fontSize: 18, color: c.color }} aria-hidden="true" />
                      <span style={{ fontSize: 13, color: "var(--color-text-secondary)" }}>{c.label}</span>
                    </div>
                    <span style={{ fontSize: 28, fontWeight: 500, color: "var(--color-text-primary)" }}>{c.val}</span>
                  </div>
                ))}
              </div>

              {/* Tabel antrian */}
              <div style={{ background: "var(--color-background-primary)", border: "0.5px solid var(--color-border-tertiary)", borderRadius: "var(--border-radius-lg)", padding: "1rem 1.25rem" }}>
                <p style={{ fontSize: 14, fontWeight: 500, marginBottom: 12, color: "var(--color-text-primary)" }}>Antrian terkini</p>
                <table style={{ width: "100%", fontSize: 13, borderCollapse: "collapse" }}>
                  <thead>
                    <tr style={{ color: "var(--color-text-secondary)" }}>
                      {["No", "Nama", "Poli", "Status", "Jam"].map(h => (
                        <th key={h} style={{ textAlign: "left", padding: "6px 8px", fontWeight: 400, borderBottom: "0.5px solid var(--color-border-tertiary)" }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {queue.map(r => (
                      <tr key={r.no}>
                        <td style={{ padding: "8px", color: "var(--color-text-secondary)", fontFamily: "var(--font-mono)", fontSize: 12 }}>{r.no}</td>
                        <td style={{ padding: "8px", fontWeight: 500, color: "var(--color-text-primary)" }}>{r.nama}</td>
                        <td style={{ padding: "8px", color: "var(--color-text-secondary)" }}>{r.poli}</td>
                        <td style={{ padding: "8px" }}>
                          <span style={{ fontSize: 11, padding: "2px 8px", borderRadius: 999,
                            background: r.status === "Dipanggil" ? "var(--color-background-success)" : "var(--color-background-warning)",
                            color:      r.status === "Dipanggil" ? "var(--color-text-success)"       : "var(--color-text-warning)",
                          }}>{r.status}</span>
                        </td>
                        <td style={{ padding: "8px", color: "var(--color-text-secondary)", fontFamily: "var(--font-mono)", fontSize: 12 }}>{r.jam}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <button onClick={() => setScreen("register")} style={{
                background: "#1a7a4a", color: "white", border: "none", borderRadius: "var(--border-radius-md)",
                padding: "10px 20px", fontSize: 14, fontWeight: 500, cursor: "pointer",
                display: "flex", alignItems: "center", gap: 8, width: "fit-content",
              }}>
                <i className="ti ti-user-plus" style={{ fontSize: 18 }} aria-hidden="true" />
                Daftarkan Pasien Baru
              </button>
            </div>
          )}

          {/* ══════════════════════ REGISTER ══════════════════════ */}
          {screen === "register" && (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 340px", gap: 20, alignItems: "start" }}>

              {/* Form kiri */}
              <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>

                {/* Data Pasien */}
                <div style={{ background: "var(--color-background-primary)", border: "0.5px solid var(--color-border-tertiary)", borderRadius: "var(--border-radius-lg)", padding: "1rem 1.25rem" }}>
                  <p style={{ fontSize: 14, fontWeight: 500, marginBottom: 14, color: "var(--color-text-primary)", display: "flex", alignItems: "center", gap: 8 }}>
                    <i className="ti ti-id-badge" style={{ fontSize: 18, color: "var(--color-text-secondary)" }} aria-hidden="true" /> Data Identitas Pasien
                  </p>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                    {[
                      { label: "NIK *",          key: "nik",      placeholder: "16 digit NIK", full: true  },
                      { label: "Nama Lengkap *",  key: "nama",     placeholder: "Sesuai KTP",   full: true  },
                      { label: "Tanggal Lahir",   key: "tgl_lahir",placeholder: "",             type: "date"},
                      { label: "No. HP",          key: "no_hp",    placeholder: "08xx"                      },
                    ].map(f => (
                      <div key={f.key} style={{ gridColumn: f.full ? "1/-1" : "auto" }}>
                        <label style={{ display: "block", fontSize: 12, color: "var(--color-text-secondary)", marginBottom: 4 }}>{f.label}</label>
                        <input type={f.type || "text"} value={form[f.key as keyof PatientForm]} placeholder={f.placeholder}
                          onChange={e => setF(f.key as keyof PatientForm)(e.target.value)}
                          style={{ width: "100%", fontSize: 13, fontFamily: "var(--font-sans)" }} />
                      </div>
                    ))}

                    <div>
                      <label style={{ display: "block", fontSize: 12, color: "var(--color-text-secondary)", marginBottom: 4 }}>Jenis Kelamin</label>
                      <select value={form.jenis_kelamin} onChange={e => setF("jenis_kelamin")(e.target.value)} style={{ width: "100%", fontSize: 13 }}>
                        <option value="">Pilih</option>
                        <option value="L">Laki-laki</option>
                        <option value="P">Perempuan</option>
                      </select>
                    </div>

                    {/* ▶ Dropdown Poli — pakai poliList (sinkron) */}
                    <div>
                      <label style={{ display: "block", fontSize: 12, color: "var(--color-text-secondary)", marginBottom: 4 }}>Poli Tujuan *</label>
                      <select value={form.poli} onChange={e => setF("poli")(e.target.value)} style={{ width: "100%", fontSize: 13 }}>
                        {poliNames.map(p => <option key={p} value={p}>{p}</option>)}
                      </select>
                    </div>

                    <div style={{ gridColumn: "1/-1" }}>
                      <label style={{ display: "block", fontSize: 12, color: "var(--color-text-secondary)", marginBottom: 4 }}>Alamat</label>
                      <input type="text" value={form.alamat} placeholder="Alamat lengkap"
                        onChange={e => setF("alamat")(e.target.value)} style={{ width: "100%", fontSize: 13 }} />
                    </div>
                    <div style={{ gridColumn: "1/-1" }}>
                      <label style={{ display: "block", fontSize: 12, color: "var(--color-text-secondary)", marginBottom: 4 }}>Keluhan Utama</label>
                      <textarea value={form.keluhan} placeholder="Keluhan yang dirasakan pasien..."
                        onChange={e => setF("keluhan")(e.target.value)}
                        rows={3} style={{ width: "100%", fontSize: 13, fontFamily: "var(--font-sans)", resize: "vertical", padding: "8px 12px", border: "0.5px solid var(--color-border-tertiary)", borderRadius: "var(--border-radius-md)", background: "var(--color-background-primary)", color: "var(--color-text-primary)", boxSizing: "border-box" }} />
                    </div>
                  </div>
                </div>

                {/* Pilih Dokter */}
                <div style={{ background: "var(--color-background-primary)", border: "0.5px solid var(--color-border-tertiary)", borderRadius: "var(--border-radius-lg)", padding: "1rem 1.25rem" }}>
                  <p style={{ fontSize: 14, fontWeight: 500, marginBottom: 14, color: "var(--color-text-primary)", display: "flex", alignItems: "center", gap: 8 }}>
                    <i className="ti ti-stethoscope" style={{ fontSize: 18, color: "var(--color-text-secondary)" }} aria-hidden="true" /> Pilih Dokter
                  </p>
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {DOKTER_LIST.map((d, i) => (
                      <button key={i} onClick={() => setSelectedDokter(i)} style={{
                        display: "flex", alignItems: "center", gap: 12, padding: "10px 12px",
                        borderRadius: "var(--border-radius-md)",
                        border: selectedDokter === i ? "2px solid #1a7a4a" : "0.5px solid var(--color-border-tertiary)",
                        background: selectedDokter === i ? "rgba(26,122,74,0.05)" : "var(--color-background-primary)",
                        cursor: "pointer", textAlign: "left", width: "100%",
                      }}>
                        <div style={{ width: 40, height: 40, borderRadius: "50%", background: "var(--color-background-info)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, fontWeight: 500, color: "var(--color-text-info)", flexShrink: 0 }}>
                          {d.nama.split(" ").slice(1, 3).map(n => n[0]).join("")}
                        </div>
                        <div style={{ flex: 1 }}>
                          <div style={{ fontSize: 13, fontWeight: 500, color: "var(--color-text-primary)" }}>{d.nama}</div>
                          <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>{d.spesialis} · {d.sesi}</div>
                        </div>
                        <div style={{ textAlign: "right", flexShrink: 0 }}>
                          <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>{d.terisi}/{d.kuota}</div>
                          <div style={{ fontSize: 11, color: d.terisi < d.kuota ? "var(--color-text-success)" : "var(--color-text-danger)" }}>
                            {d.terisi < d.kuota ? "Tersedia" : "Penuh"}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {error && (
                  <div style={{ background: "var(--color-background-danger)", border: "0.5px solid var(--color-border-danger)", borderRadius: "var(--border-radius-md)", padding: "10px 14px", fontSize: 13, color: "var(--color-text-danger)", display: "flex", gap: 8, alignItems: "flex-start" }}>
                    <i className="ti ti-alert-circle" style={{ fontSize: 16, flexShrink: 0, marginTop: 1 }} aria-hidden="true" />
                    {error}
                  </div>
                )}

                <button onClick={handleDaftar} disabled={status === "loading"} style={{
                  background: status === "loading" ? "var(--color-background-secondary)" : "#1a7a4a",
                  color:      status === "loading" ? "var(--color-text-secondary)"       : "white",
                  border: "none", borderRadius: "var(--border-radius-md)", padding: "11px 20px",
                  fontSize: 14, fontWeight: 500, cursor: status === "loading" ? "not-allowed" : "pointer",
                  display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                }}>
                  {status === "loading"
                    ? <><i className="ti ti-loader-2" style={{ fontSize: 18 }} aria-hidden="true" /> Mendaftarkan ke SATUSEHAT...</>
                    : <><i className="ti ti-user-check" style={{ fontSize: 18 }} aria-hidden="true" /> Daftarkan Pasien</>}
                </button>
              </div>

              {/* Panel kanan */}
              <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>

                {status === "success" && session && (
                  <div style={{ background: "var(--color-background-success)", border: "0.5px solid var(--color-border-success)", borderRadius: "var(--border-radius-lg)", padding: "1rem 1.25rem" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
                      <i className="ti ti-circle-check" style={{ fontSize: 20, color: "var(--color-text-success)" }} aria-hidden="true" />
                      <span style={{ fontWeight: 500, fontSize: 14, color: "var(--color-text-success)" }}>Pendaftaran Berhasil</span>
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                      {[
                        { label: "Nama Pasien", val: session.patient_name || form.nama },
                        { label: "Dokter",      val: session.practitioner_name         },
                        { label: "Poli",        val: form.poli                         },
                        { label: "No. Antrian", val: `A${String(queue.length).padStart(3,"0")}` },
                        { label: "Encounter ID",val: session.encounter_id, mono: true  },
                      ].map(r => (
                        <div key={r.label} style={{ background: "var(--color-background-primary)", borderRadius: "var(--border-radius-md)", padding: "8px 10px" }}>
                          <div style={{ fontSize: 11, color: "var(--color-text-secondary)", marginBottom: 2 }}>{r.label}</div>
                          <div style={{ fontSize: 13, fontWeight: 500, color: "var(--color-text-primary)", fontFamily: r.mono ? "var(--font-mono)" : undefined, wordBreak: "break-all" }}>{r.val}</div>
                        </div>
                      ))}
                    </div>
                    <button onClick={() => {
                      setStatus("idle"); setSession(null); setLog([]);
                      setForm({ nik: "", nama: "", tgl_lahir: "", jenis_kelamin: "", no_hp: "", alamat: "", keluhan: "", poli: poliList[0]?.nama ?? "" });
                    }} style={{ marginTop: 12, width: "100%", border: "none", background: "#1a7a4a", color: "white", padding: "8px", borderRadius: "var(--border-radius-md)", fontSize: 13, fontWeight: 500, cursor: "pointer" }}>
                      Daftarkan Pasien Berikutnya
                    </button>
                  </div>
                )}

                {/* Log SATUSEHAT */}
                <div style={{ background: "var(--color-background-primary)", border: "0.5px solid var(--color-border-tertiary)", borderRadius: "var(--border-radius-lg)", padding: "1rem 1.25rem" }}>
                  <p style={{ fontSize: 13, fontWeight: 500, marginBottom: 10, color: "var(--color-text-primary)", display: "flex", alignItems: "center", gap: 6 }}>
                    <i className="ti ti-activity" style={{ fontSize: 16, color: "var(--color-text-secondary)" }} aria-hidden="true" /> Log SATUSEHAT
                  </p>
                  <div style={{ background: "var(--color-background-tertiary)", borderRadius: "var(--border-radius-md)", padding: "10px 12px", minHeight: 120, maxHeight: 260, overflowY: "auto" }}>
                    {log.length === 0
                      ? <p style={{ fontSize: 12, color: "var(--color-text-secondary)", fontStyle: "italic" }}>Belum ada aktivitas...</p>
                      : log.map((l, i) => (
                          <p key={i} style={{ fontSize: 11, fontFamily: "var(--font-mono)", color: "var(--color-text-secondary)", marginBottom: 4, lineHeight: 1.5 }}>{l}</p>
                        ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ══════════════════════ QUEUE ══════════════════════ */}
          {screen === "queue" && (
            <div style={{ background: "var(--color-background-primary)", border: "0.5px solid var(--color-border-tertiary)", borderRadius: "var(--border-radius-lg)", padding: "1rem 1.25rem" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                <p style={{ fontSize: 14, fontWeight: 500, color: "var(--color-text-primary)" }}>Antrian Hari Ini — {queue.length} pasien</p>
                <button onClick={() => setScreen("register")} style={{
                  background: "#1a7a4a", color: "white", border: "none", borderRadius: "var(--border-radius-md)",
                  padding: "7px 14px", fontSize: 13, fontWeight: 500, cursor: "pointer", display: "flex", alignItems: "center", gap: 6,
                }}>
                  <i className="ti ti-plus" style={{ fontSize: 16 }} aria-hidden="true" /> Pasien Baru
                </button>
              </div>
              <table style={{ width: "100%", fontSize: 13, borderCollapse: "collapse" }}>
                <thead>
                  <tr style={{ color: "var(--color-text-secondary)" }}>
                    {["No Antrian", "Nama Pasien", "Poli", "Status", "Jam Daftar"].map(h => (
                      <th key={h} style={{ textAlign: "left", padding: "8px", fontWeight: 400, borderBottom: "0.5px solid var(--color-border-tertiary)" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {queue.map((r, i) => (
                    <tr key={i} style={{ borderBottom: "0.5px solid var(--color-border-tertiary)" }}>
                      <td style={{ padding: "10px 8px", fontFamily: "var(--font-mono)", fontSize: 12, color: "var(--color-text-secondary)" }}>{r.no}</td>
                      <td style={{ padding: "10px 8px", fontWeight: 500, color: "var(--color-text-primary)" }}>{r.nama}</td>
                      <td style={{ padding: "10px 8px", color: "var(--color-text-secondary)" }}>{r.poli}</td>
                      <td style={{ padding: "10px 8px" }}>
                        <span style={{
                          fontSize: 11, padding: "3px 10px", borderRadius: 999,
                          background: r.status === "Dipanggil" ? "var(--color-background-success)" : r.status === "Selesai" ? "var(--color-background-secondary)" : "var(--color-background-warning)",
                          color:      r.status === "Dipanggil" ? "var(--color-text-success)"       : r.status === "Selesai" ? "var(--color-text-secondary)"         : "var(--color-text-warning)",
                        }}>{r.status}</span>
                      </td>
                      <td style={{ padding: "10px 8px", color: "var(--color-text-secondary)", fontFamily: "var(--font-mono)", fontSize: 12 }}>{r.jam}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* ══════════════════════ POLI ══════════════════════ */}
          {screen === "poli" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>

              {/* Form tambah poli */}
              <div style={{ background: "var(--color-background-primary)", border: "0.5px solid var(--color-border-tertiary)", borderRadius: "var(--border-radius-lg)", padding: "1rem 1.25rem" }}>
                <p style={{ fontSize: 14, fontWeight: 500, marginBottom: 14, color: "var(--color-text-primary)", display: "flex", alignItems: "center", gap: 8 }}>
                  <i className="ti ti-plus" style={{ fontSize: 18, color: "var(--color-text-secondary)" }} aria-hidden="true" /> Tambah Poli / Lokasi Baru
                </p>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                  <div style={{ gridColumn: "1/-1" }}>
                    <label style={{ display: "block", fontSize: 12, color: "var(--color-text-secondary)", marginBottom: 4 }}>Nama Poli / Ruangan *</label>
                    <input type="text" value={poliForm.nama}
                      placeholder="cth: Poli Kandungan, IGD, Ruang Bedah Minor"
                      onChange={e => setPoliForm(f => ({ ...f, nama: e.target.value }))}
                      style={{ width: "100%", fontSize: 13 }} />
                  </div>
                  <div>
                    <label style={{ display: "block", fontSize: 12, color: "var(--color-text-secondary)", marginBottom: 4 }}>Tipe Fisik</label>
                    <select value={poliForm.tipe} onChange={e => setPoliForm(f => ({ ...f, tipe: e.target.value }))} style={{ width: "100%", fontSize: 13 }}>
                      <option value="ro">Ruangan (Room)</option>
                      <option value="bu">Gedung (Building)</option>
                      <option value="wi">Sayap (Wing)</option>
                      <option value="lvl">Lantai (Level)</option>
                      <option value="co">Koridor</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ display: "block", fontSize: 12, color: "var(--color-text-secondary)", marginBottom: 4 }}>Organisasi</label>
                    <input type="text" value="RS Contoh Sehat (10000004)" disabled style={{ width: "100%", fontSize: 13, opacity: 0.6 }} />
                  </div>
                </div>

                {poliError && (
                  <div style={{ marginTop: 12, background: "var(--color-background-danger)", border: "0.5px solid var(--color-border-danger)", borderRadius: "var(--border-radius-md)", padding: "10px 14px", fontSize: 13, color: "var(--color-text-danger)", display: "flex", gap: 8, alignItems: "center" }}>
                    <i className="ti ti-alert-circle" style={{ fontSize: 16 }} aria-hidden="true" />{poliError}
                  </div>
                )}

                {poliStatus === "success" && (
                  <div style={{ marginTop: 12, background: "var(--color-background-success)", border: "0.5px solid var(--color-border-success)", borderRadius: "var(--border-radius-md)", padding: "10px 14px", fontSize: 13, color: "var(--color-text-success)", display: "flex", gap: 8, alignItems: "center" }}>
                    <i className="ti ti-circle-check" style={{ fontSize: 16 }} aria-hidden="true" />
                    Poli berhasil didaftarkan ke SATUSEHAT. Location ID tersimpan dan dropdown Pendaftaran diperbarui.
                  </div>
                )}

                <button onClick={handleTambahPoli} disabled={poliStatus === "loading"} style={{
                  marginTop: 14,
                  background: poliStatus === "loading" ? "var(--color-background-secondary)" : "#1a7a4a",
                  color:      poliStatus === "loading" ? "var(--color-text-secondary)"       : "white",
                  border: "none", borderRadius: "var(--border-radius-md)", padding: "10px 20px",
                  fontSize: 14, fontWeight: 500, cursor: poliStatus === "loading" ? "not-allowed" : "pointer",
                  display: "flex", alignItems: "center", gap: 8,
                }}>
                  {poliStatus === "loading"
                    ? <><i className="ti ti-loader-2" style={{ fontSize: 16 }} aria-hidden="true" /> Mendaftarkan ke SATUSEHAT...</>
                    : <><i className="ti ti-building-hospital" style={{ fontSize: 16 }} aria-hidden="true" /> Daftarkan Poli</>}
                </button>
              </div>

              {/* Daftar poli */}
              <div style={{ background: "var(--color-background-primary)", border: "0.5px solid var(--color-border-tertiary)", borderRadius: "var(--border-radius-lg)", padding: "1rem 1.25rem" }}>
                <p style={{ fontSize: 14, fontWeight: 500, marginBottom: 14, color: "var(--color-text-primary)", display: "flex", alignItems: "center", gap: 8 }}>
                  <i className="ti ti-list" style={{ fontSize: 18, color: "var(--color-text-secondary)" }} aria-hidden="true" />
                  Daftar Poli Terdaftar
                  <span style={{ marginLeft: "auto", fontSize: 12, fontWeight: 400, color: "var(--color-text-secondary)" }}>{poliList.length} lokasi</span>
                </p>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {poliList.map((poli, i) => (
                    <div key={i} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 14px", border: "0.5px solid var(--color-border-tertiary)", borderRadius: "var(--border-radius-md)", background: "var(--color-background-secondary)" }}>
                      <div style={{ width: 36, height: 36, borderRadius: "var(--border-radius-md)", background: "var(--color-background-info)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                        <i className="ti ti-building-hospital" style={{ fontSize: 18, color: "var(--color-text-info)" }} aria-hidden="true" />
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 13, fontWeight: 500, color: "var(--color-text-primary)" }}>{poli.nama}</div>
                        <div style={{ fontSize: 11, color: "var(--color-text-secondary)", fontFamily: "var(--font-mono)", marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          Location ID: {poli.location_id}
                        </div>
                      </div>
                      <div style={{ textAlign: "right", flexShrink: 0 }}>
                        <span style={{ fontSize: 11, padding: "2px 8px", borderRadius: 999, background: "var(--color-background-success)", color: "var(--color-text-success)" }}>Aktif</span>
                        <div style={{ fontSize: 11, color: "var(--color-text-secondary)", marginTop: 3 }}>{poli.created_at}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

            </div>
          )}

        </div>
      </main>
    </div>
  );
}