import { useEffect, useState } from "react";
import api from "../api";
import { fmtTime, timeSlots, todayStr } from "../utils";
import { Loading } from "./ui";

const SLOTS = timeSlots(9, 17, 30);

/**
 * Time-slot grid for one doctor on one date.
 * Slots already booked (or in the past, for today) are disabled.
 * `ignoreTime` keeps the appointment being rescheduled selectable.
 */
export default function SlotPicker({ doctorId, date, value, onChange, ignoreTime }) {
  const [booked, setBooked] = useState(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      if (!doctorId || !date) return;
      setBooked(null);

      try {
        const { data } = await api.get("/appointments/booked-slots", {
          params: { doctor_id: doctorId, date },
        });
        if (!cancelled) setBooked(data.slots || []);
      } catch {
        if (!cancelled) setBooked([]);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [doctorId, date]);

  if (!doctorId || !date) return null;
  if (booked === null) return <Loading label="Checking availability…" />;

  const now = new Date();
  const isToday = date === todayStr();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const ignored = ignoreTime ? String(ignoreTime).slice(0, 5) : null;

  const isTaken = (slot) => booked.includes(slot) && slot !== ignored;
  const isPast = (slot) => {
    if (!isToday) return false;
    const [h, m] = slot.split(":").map(Number);
    return h * 60 + m <= nowMinutes;
  };

  const free = SLOTS.filter((s) => !isTaken(s) && !isPast(s)).length;

  return (
    <>
      <div className="slot-grid">
        {SLOTS.map((slot) => {
          const disabled = isTaken(slot) || isPast(slot);

          return (
            <button
              key={slot}
              type="button"
              disabled={disabled}
              title={disabled ? "Not available" : "Available"}
              className={value === slot ? "slot selected" : "slot"}
              onClick={() => onChange(slot)}
            >
              {fmtTime(slot)}
            </button>
          );
        })}
      </div>
      {free === 0 && (
        <p style={{ marginTop: 10, color: "var(--warn)", fontSize: 13, fontWeight: 600 }}>
          No free slots on this date. Please choose another day.
        </p>
      )}
    </>
  );
}
