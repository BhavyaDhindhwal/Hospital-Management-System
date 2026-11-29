
const { pool } = require("../config/db");

// ==========================================
// GET ALL APPOINTMENTS (ADMIN)
// ==========================================

const getAllAppointments = async (req, res) => {
  try {
    const [appointments] = await pool.query(`
      SELECT
        a.id,
        a.patient_id,
        pu.full_name AS patient_name,
        pu.email AS patient_email,
        a.doctor_id,
        du.full_name AS doctor_name,
        d.specialization,
        dep.department_name,
        a.appointment_date,
        a.appointment_time,
        a.reason,
        a.status,
        a.notes,
        a.created_at
      FROM appointments a
      JOIN patients p ON a.patient_id = p.id
      JOIN users pu ON p.user_id = pu.id
      JOIN doctors d ON a.doctor_id = d.id
      JOIN users du ON d.user_id = du.id
      JOIN departments dep ON d.department_id = dep.id
      ORDER BY a.appointment_date DESC, a.appointment_time DESC
    `);

    res.status(200).json({
      success: true,
      count: appointments.length,
      appointments
    });
  } catch (error) {
    console.error("Get Appointments Error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch appointments"
    });
  }
};

// ==========================================
// GET APPOINTMENT BY ID
// ==========================================

const getAppointmentById = async (req, res) => {
  try {
    const [appointments] = await pool.query(`
      SELECT
        a.*,
        pu.full_name AS patient_name,
        pu.email AS patient_email,
        du.full_name AS doctor_name,
        du.email AS doctor_email,
        d.specialization,
        dep.department_name
      FROM appointments a
      JOIN patients p ON a.patient_id = p.id
      JOIN users pu ON p.user_id = pu.id
      JOIN doctors d ON a.doctor_id = d.id
      JOIN users du ON d.user_id = du.id
      JOIN departments dep ON d.department_id = dep.id
      WHERE a.id = ?
    `, [req.params.id]);

    if (appointments.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found"
      });
    }

    const appointment = appointments[0];

    // Admin can view every appointment.
    // Patient and doctor can view only their own.
    if (req.user.role === "patient") {
      const [patient] = await pool.query(
        "SELECT id FROM patients WHERE user_id = ?",
        [req.user.id]
      );

      if (
        patient.length === 0 ||
        patient[0].id !== appointment.patient_id
      ) {
        return res.status(403).json({
          success: false,
          message: "You cannot access this appointment"
        });
      }
    } else if (req.user.role === "doctor") {
      const [doctor] = await pool.query(
        "SELECT id FROM doctors WHERE user_id = ?",
        [req.user.id]
      );

      if (
        doctor.length === 0 ||
        doctor[0].id !== appointment.doctor_id
      ) {
        return res.status(403).json({
          success: false,
          message: "You cannot access this appointment"
        });
      }
    }

    res.status(200).json({
      success: true,
      appointment
    });
  } catch (error) {
    console.error("Get Appointment Error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch appointment"
    });
  }
};

// ==========================================
// BOOK APPOINTMENT (PATIENT)
// ==========================================

const bookAppointment = async (req, res) => {
  let connection;

  try {
    const {
      doctor_id,
      appointment_date,
      appointment_time,
      reason,
      notes
    } = req.body;

    if (
      !doctor_id ||
      !appointment_date ||
      !appointment_time
    ) {
      return res.status(400).json({
        success: false,
        message: "Doctor, appointment date and time are required"
      });
    }

    // Validate date format
    if (!/^\d{4}-\d{2}-\d{2}$/.test(appointment_date)) {
      return res.status(400).json({
        success: false,
        message: "Invalid date format. Use YYYY-MM-DD"
      });
    }

    // Validate time format
    if (!/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(appointment_time)) {
      return res.status(400).json({
        success: false,
        message: "Invalid time format. Use HH:MM or HH:MM:SS"
      });
    }

    // Reject invalid calendar dates
    const parsedDate = new Date(`${appointment_date}T00:00:00Z`);

    if (
      Number.isNaN(parsedDate.getTime()) ||
      parsedDate.toISOString().slice(0, 10) !== appointment_date
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid appointment date"
      });
    }

    // Reject past dates (database server date)
    const [dateCheck] = await pool.query(
      "SELECT ? < CURDATE() AS isPast",
      [appointment_date]
    );

    if (dateCheck[0].isPast) {
      return res.status(400).json({
        success: false,
        message: "Cannot book an appointment in the past"
      });
    }

    const [patients] = await pool.query(
      `SELECT p.id
       FROM patients p
       JOIN users u ON p.user_id = u.id
       WHERE p.user_id = ? AND u.is_active = 1`,
      [req.user.id]
    );

    if (patients.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Patient profile not found or inactive"
      });
    }

    connection = await pool.getConnection();
    await connection.beginTransaction();

    // Lock doctor record to reduce simultaneous double booking.
    const [doctors] = await connection.query(
      `SELECT d.id
       FROM doctors d
       JOIN users u ON d.user_id = u.id
       WHERE d.id = ? AND u.is_active = 1
       FOR UPDATE`,
      [doctor_id]
    );

    if (doctors.length === 0) {
      await connection.rollback();

      return res.status(404).json({
        success: false,
        message: "Doctor not found or inactive"
      });
    }

    // Check whether the doctor already has this time slot.
    const [conflicts] = await connection.query(
      `SELECT id
       FROM appointments
       WHERE doctor_id = ?
         AND appointment_date = ?
         AND appointment_time = ?
         AND status IN ('pending', 'confirmed')
       LIMIT 1`,
      [doctor_id, appointment_date, appointment_time]
    );

    if (conflicts.length > 0) {
      await connection.rollback();

      return res.status(409).json({
        success: false,
        message: "Doctor already has an appointment at this date and time"
      });
    }

    const [result] = await connection.query(
      `INSERT INTO appointments
       (
         patient_id,
         doctor_id,
         appointment_date,
         appointment_time,
         reason,
         status,
         notes
       )
       VALUES (?, ?, ?, ?, ?, 'pending', ?)`,
      [
        patients[0].id,
        doctor_id,
        appointment_date,
        appointment_time,
        reason || null,
        notes || null
      ]
    );

    await connection.commit();

    res.status(201).json({
      success: true,
      message: "Appointment booked successfully",
      appointmentId: result.insertId,
      status: "pending"
    });
  } catch (error) {
    if (connection) await connection.rollback();

    console.error("Book Appointment Error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to book appointment"
    });
  } finally {
    if (connection) connection.release();
  }
};

// ==========================================
// GET PATIENT'S OWN APPOINTMENTS
// ==========================================

const getMyAppointments = async (req, res) => {
  try {
    const [appointments] = await pool.query(
      `SELECT
        a.*,
        du.full_name AS doctor_name,
        d.specialization,
        d.consultation_fee,
        dep.department_name
       FROM appointments a
       JOIN patients p ON a.patient_id = p.id
       JOIN doctors d ON a.doctor_id = d.id
       JOIN users du ON d.user_id = du.id
       JOIN departments dep ON d.department_id = dep.id
       WHERE p.user_id = ?
       ORDER BY a.appointment_date DESC, a.appointment_time DESC`,
      [req.user.id]
    );

    res.status(200).json({
      success: true,
      count: appointments.length,
      appointments
    });
  } catch (error) {
    console.error("My Appointments Error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch patient appointments"
    });
  }
};

// ==========================================
// GET DOCTOR'S OWN APPOINTMENTS
// ==========================================

const getDoctorAppointments = async (req, res) => {
  try {
    const [appointments] = await pool.query(
      `SELECT
        a.*,
        pu.full_name AS patient_name,
        pu.email AS patient_email,
        pu.phone AS patient_phone
       FROM appointments a
       JOIN doctors d ON a.doctor_id = d.id
       JOIN patients p ON a.patient_id = p.id
       JOIN users pu ON p.user_id = pu.id
       WHERE d.user_id = ?
       ORDER BY a.appointment_date ASC, a.appointment_time ASC`,
      [req.user.id]
    );

    res.status(200).json({
      success: true,
      count: appointments.length,
      appointments
    });
  } catch (error) {
    console.error("Doctor Appointments Error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch doctor appointments"
    });
  }
};

// ==========================================
// UPDATE APPOINTMENT STATUS
// ==========================================

const updateAppointmentStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const appointmentId = req.params.id;

    const allowedStatuses = [
      "pending",
      "confirmed",
      "completed",
      "cancelled"
    ];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid appointment status"
      });
    }

    const [appointments] = await pool.query(
      "SELECT id, doctor_id, status FROM appointments WHERE id = ?",
      [appointmentId]
    );

    if (appointments.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found"
      });
    }

    const appointment = appointments[0];

    if (req.user.role === "doctor") {
      const [doctor] = await pool.query(
        "SELECT id FROM doctors WHERE user_id = ?",
        [req.user.id]
      );

      if (
        doctor.length === 0 ||
        doctor[0].id !== appointment.doctor_id
      ) {
        return res.status(403).json({
          success: false,
          message: "You cannot update this appointment"
        });
      }
    }

    if (
      appointment.status === "cancelled" ||
      appointment.status === "completed"
    ) {
      return res.status(400).json({
        success: false,
        message: "Completed or cancelled appointments cannot be changed"
      });
    }

    await pool.query(
      "UPDATE appointments SET status = ? WHERE id = ?",
      [status, appointmentId]
    );

    res.status(200).json({
      success: true,
      message: "Appointment status updated successfully",
      status
    });
  } catch (error) {
    console.error("Update Appointment Status Error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to update appointment status"
    });
  }
};

// ==========================================
// CANCEL APPOINTMENT
// ==========================================

const cancelAppointment = async (req, res) => {
  try {
    const appointmentId = req.params.id;

    const [appointments] = await pool.query(
      "SELECT id, patient_id, status FROM appointments WHERE id = ?",
      [appointmentId]
    );

    if (appointments.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found"
      });
    }

    const appointment = appointments[0];

    if (req.user.role === "patient") {
      const [patient] = await pool.query(
        "SELECT id FROM patients WHERE user_id = ?",
        [req.user.id]
      );

      if (
        patient.length === 0 ||
        patient[0].id !== appointment.patient_id
      ) {
        return res.status(403).json({
          success: false,
          message: "You cannot cancel this appointment"
        });
      }
    }

    if (
      appointment.status === "completed" ||
      appointment.status === "cancelled"
    ) {
      return res.status(400).json({
        success: false,
        message: "This appointment cannot be cancelled"
      });
    }

    await pool.query(
      "UPDATE appointments SET status = 'cancelled' WHERE id = ?",
      [appointmentId]
    );

    res.status(200).json({
      success: true,
      message: "Appointment cancelled successfully"
    });
  } catch (error) {
    console.error("Cancel Appointment Error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to cancel appointment"
    });
  }
};

// ==========================================
// RESCHEDULE APPOINTMENT
// ==========================================

const rescheduleAppointment = async (req, res) => {
  let connection;

  try {
    const appointmentId = req.params.id;
    const { appointment_date, appointment_time } = req.body;

    if (!appointment_date || !appointment_time) {
      return res.status(400).json({
        success: false,
        message: "New appointment date and time are required"
      });
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(appointment_date)) {
      return res.status(400).json({
        success: false,
        message: "Invalid date format. Use YYYY-MM-DD"
      });
    }

    if (!/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(appointment_time)) {
      return res.status(400).json({
        success: false,
        message: "Invalid time format. Use HH:MM or HH:MM:SS"
      });
    }

    const parsedDate = new Date(`${appointment_date}T00:00:00Z`);

    if (
      Number.isNaN(parsedDate.getTime()) ||
      parsedDate.toISOString().slice(0, 10) !== appointment_date
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid appointment date"
      });
    }

    const [dateCheck] = await pool.query(
      "SELECT ? < CURDATE() AS isPast",
      [appointment_date]
    );

    if (dateCheck[0].isPast) {
      return res.status(400).json({
        success: false,
        message: "Cannot reschedule to a past date"
      });
    }

    connection = await pool.getConnection();
    await connection.beginTransaction();

    const [appointments] = await connection.query(
      `SELECT id, patient_id, doctor_id, status
       FROM appointments
       WHERE id = ?
       FOR UPDATE`,
      [appointmentId]
    );

    if (appointments.length === 0) {
      await connection.rollback();

      return res.status(404).json({
        success: false,
        message: "Appointment not found"
      });
    }

    const appointment = appointments[0];

    if (req.user.role === "patient") {
      const [patient] = await connection.query(
        "SELECT id FROM patients WHERE user_id = ?",
        [req.user.id]
      );

      if (
        patient.length === 0 ||
        patient[0].id !== appointment.patient_id
      ) {
        await connection.rollback();

        return res.status(403).json({
          success: false,
          message: "You cannot reschedule this appointment"
        });
      }
    }

    if (
      appointment.status === "completed" ||
      appointment.status === "cancelled"
    ) {
      await connection.rollback();

      return res.status(400).json({
        success: false,
        message: "Completed or cancelled appointments cannot be rescheduled"
      });
    }

    const [conflicts] = await connection.query(
      `SELECT id
       FROM appointments
       WHERE doctor_id = ?
         AND appointment_date = ?
         AND appointment_time = ?
         AND id != ?
         AND status IN ('pending', 'confirmed')
       LIMIT 1`,
      [
        appointment.doctor_id,
        appointment_date,
        appointment_time,
        appointmentId
      ]
    );

    if (conflicts.length > 0) {
      await connection.rollback();

      return res.status(409).json({
        success: false,
        message: "Doctor already has an appointment at this date and time"
      });
    }

    await connection.query(
      `UPDATE appointments
       SET appointment_date = ?,
           appointment_time = ?,
           status = 'pending'
       WHERE id = ?`,
      [appointment_date, appointment_time, appointmentId]
    );

    await connection.commit();

    res.status(200).json({
      success: true,
      message: "Appointment rescheduled successfully",
      appointment_date,
      appointment_time,
      status: "pending"
    });
  } catch (error) {
    if (connection) await connection.rollback();

    console.error("Reschedule Appointment Error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to reschedule appointment"
    });
  } finally {
    if (connection) connection.release();
  }
};

// ==========================================
// GET BOOKED TIME SLOTS FOR A DOCTOR ON A DATE
// ==========================================
const getBookedSlots = async (req, res) => {
  try {
    const { doctor_id, date } = req.query;

    if (!Number.isInteger(Number(doctor_id)) || Number(doctor_id) <= 0) {
      return res.status(400).json({
        success: false,
        message: "A valid doctor_id is required"
      });
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date || ""))) {
      return res.status(400).json({
        success: false,
        message: "Invalid date format. Use YYYY-MM-DD"
      });
    }

    const [rows] = await pool.query(
      `SELECT TIME_FORMAT(appointment_time, '%H:%i') AS time
       FROM appointments
       WHERE doctor_id = ?
         AND appointment_date = ?
         AND status IN ('pending', 'confirmed')`,
      [Number(doctor_id), date]
    );

    res.status(200).json({
      success: true,
      slots: rows.map((row) => row.time)
    });
  } catch (error) {
    console.error("Booked Slots Error:", error.message);

    res.status(500).json({
      success: false,
      message: "Failed to fetch booked slots"
    });
  }
};

module.exports = {
  getBookedSlots,
  getAllAppointments,
  getAppointmentById,
  bookAppointment,
  getMyAppointments,
  getDoctorAppointments,
  updateAppointmentStatus,
  cancelAppointment,
  rescheduleAppointment
};
