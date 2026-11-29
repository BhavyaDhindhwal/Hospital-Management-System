import { useState } from "react";
import api, { errMsg } from "../../api";
import useLoad from "../../hooks/useLoad";
import useDebounce from "../../hooks/useDebounce";
import { useToast } from "../../context/ToastContext";
import {
  Async, Badge, Card, ConfirmDialog, DetailGrid, EmptyState, Modal, PageHeader, SearchBox, Table,
} from "../../components/ui";
import { ageFromDob, fmtDate, patientCode, titleCase } from "../../utils";

export default function Patients() {
  const toast = useToast();
  const [search, setSearch] = useState("");
  const debounced = useDebounce(search);
  const [selected, setSelected] = useState(null);
  const [toggle, setToggle] = useState(null);
  const [busy, setBusy] = useState(false);

  const list = useLoad(
    () => api.get("/patients", { params: { search: debounced } }).then((r) => r.data.patients),
    [debounced]
  );

  const confirmToggle = async () => {
    const next = Number(toggle.is_active) === 1 ? 0 : 1;
    setBusy(true);

    try {
      await api.patch(`/patients/${toggle.patient_id}/status`, { is_active: next });
      toast.success(next ? "Patient account activated" : "Patient account deactivated");
      setToggle(null);
      setSelected(null);
      list.reload();
    } catch (error) {
      toast.error(errMsg(error));
    } finally {
      setBusy(false);
    }
  };

  const patients = list.data || [];

  return (
    <>
      <PageHeader title="Patients" subtitle="Search, review and manage registered patients" />

      <Card
        title="Registered Patients"
        subtitle={`${patients.length} record${patients.length === 1 ? "" : "s"}`}
        actions={<SearchBox value={search} onChange={setSearch} placeholder="Name, email, phone or ID…" />}
        flush
      >
        <Async state={list}>
          <Table
            rows={patients}
            rowKey="patient_id"
            empty={<EmptyState title="No patients found" text="Try a different name, email, phone or ID." />}
            columns={[
              { header: "ID", render: (p) => patientCode(p.patient_id) },
              {
                header: "Patient",
                render: (p) => (
                  <>
                    <strong>{p.full_name}</strong>
                    <small>{p.email}</small>
                  </>
                ),
              },
              { header: "Phone", render: (p) => p.phone || "—" },
              { header: "Blood", render: (p) => p.blood_group || "—" },
              {
                header: "Status",
                render: (p) => <Badge status={Number(p.is_active) ? "active" : "inactive"} />,
              },
              {
                header: "",
                className: "actions",
                render: (p) => (
                  <>
                    <button className="btn btn-soft btn-sm" onClick={() => setSelected(p)}>
                      View
                    </button>
                    <button
                      className={`btn btn-sm ${Number(p.is_active) ? "btn-soft-danger" : "btn-soft-success"}`}
                      onClick={() => setToggle(p)}
                    >
                      {Number(p.is_active) ? "Deactivate" : "Activate"}
                    </button>
                  </>
                ),
              },
            ]}
          />
        </Async>
      </Card>

      {selected && (
        <Modal
          title={selected.full_name}
          subtitle={`Patient ID ${patientCode(selected.patient_id)}`}
          onClose={() => setSelected(null)}
          footer={
            <button className="btn btn-ghost" onClick={() => setSelected(null)}>
              Close
            </button>
          }
        >
          <DetailGrid
            items={[
              ["Email", selected.email],
              ["Phone", selected.phone],
              ["Date of birth", selected.date_of_birth && `${fmtDate(selected.date_of_birth)} (${ageFromDob(selected.date_of_birth)} yrs)`],
              ["Gender", selected.gender && titleCase(selected.gender)],
              ["Blood group", selected.blood_group],
              ["Emergency contact", selected.emergency_contact],
              ["Address", selected.address],
              ["Allergies", selected.allergies],
              ["Registered on", fmtDate(selected.created_at)],
              ["Account", Number(selected.is_active) ? "Active" : "Inactive"],
            ]}
          />
        </Modal>
      )}

      {toggle && (
        <ConfirmDialog
          title={Number(toggle.is_active) ? "Deactivate patient?" : "Activate patient?"}
          message={
            Number(toggle.is_active)
              ? `${toggle.full_name} will no longer be able to sign in. Their records are kept.`
              : `${toggle.full_name} will be able to sign in again.`
          }
          confirmLabel={Number(toggle.is_active) ? "Deactivate" : "Activate"}
          danger={Boolean(Number(toggle.is_active))}
          busy={busy}
          onConfirm={confirmToggle}
          onCancel={() => setToggle(null)}
        />
      )}
    </>
  );
}
