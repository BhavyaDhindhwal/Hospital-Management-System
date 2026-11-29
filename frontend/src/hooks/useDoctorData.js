import api from "../api";
import useLoad from "./useLoad";

/** Everything the doctor portal needs, loaded once per page. */
export default function useDoctorData() {
  const appointments = useLoad(() => api.get("/appointments/doctor/my-appointments").then((r) => r.data.appointments), []);
  const records = useLoad(() => api.get("/medical-records/my-records").then((r) => r.data.records), []);
  const prescriptions = useLoad(() => api.get("/prescriptions/my-records").then((r) => r.data.prescriptions), []);
  return { appointments, records, prescriptions };
}
