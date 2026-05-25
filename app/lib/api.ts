const BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export interface StepResult {
  ok: boolean;
  data: Record<string, unknown>;
  status: number;
}

async function call(
  method: "GET" | "POST",
  path: string,
  params?: Record<string, string>
): Promise<StepResult> {
  const url = new URL(`${BASE}${path}`);
  if (params) Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));

  try {
    const res = await fetch(url.toString(), { method, cache: "no-store" });
    const data = await res.json();
    return { ok: res.ok, data, status: res.status };
  } catch (e) {
    return {
      ok: false,
      status: 0,
      data: { detail: `Tidak dapat terhubung ke backend: ${(e as Error).message}` },
    };
  }
}

// Step 1
export const getToken = () => call("GET", "/registration/token");

// Step 2a
export const getPatientIhs = (nik: string) =>
  call("GET", "/registration/patient-ihs", { nik });

// Step 2b — by IHS Number
export const getPractitionerByIhs = (ihs_id: string) =>
  call("GET", "/registration/practitioner-by-ihs", { ihs_id });

// Step 3
export const createLocation = (location_name: string) =>
  call("POST", "/registration/location", { location_name });

// Step 4
export const createEncounter = (
  patient_ihs_id: string,
  practitioner_ihs_id: string,
  location_id: string
) =>
  call("POST", "/registration/encounter", {
    patient_ihs_id,
    practitioner_ihs_id,
    location_id,
  });
