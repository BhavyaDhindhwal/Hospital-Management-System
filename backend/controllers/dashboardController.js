
const { pool } = require("../config/db");

// ==========================================
// ADMIN DASHBOARD STATISTICS
// ==========================================

const getDashboardStats = async (req, res) => {
  try {
    // Total patients
    const [patientRows] = await pool.query(
      "SELECT COUNT(*) AS totalPatients FROM patients p JOIN users u ON p.user_id = u.id WHERE u.is_active = 1"
    );

    // Total doctors
    const [doctorRows] = await pool.query(
      "SELECT COUNT(*) AS totalDoctors FROM doctors d JOIN users u ON d.user_id = u.id WHERE u.is_active = 1"
    );

    // Total appointments
    const [appointmentRows] = await pool.query(
      "SELECT COUNT(*) AS totalAppointments FROM appointments"
    );

    // Total received revenue
    const [revenueRows] = await pool.query(`
      SELECT COALESCE(SUM(amount), 0) AS totalRevenue
      FROM payments
      WHERE LOWER(payment_status) IN (
        'completed',
        'success',
        'successful',
        'paid'
      )
    `);

    // Recent appointments
    const [recentAppointments] = await pool.query(`
      SELECT
        a.id,
        a.appointment_date,
        a.appointment_time,
        a.status,
        patient_user.full_name AS patient_name,
        doctor_user.full_name AS doctor_name
      FROM appointments a

      JOIN patients p
        ON a.patient_id = p.id

      JOIN users patient_user
        ON p.user_id = patient_user.id

      JOIN doctors d
        ON a.doctor_id = d.id

      JOIN users doctor_user
        ON d.user_id = doctor_user.id

      ORDER BY
        a.appointment_date DESC,
        a.appointment_time DESC

      LIMIT 5
    `);

    res.status(200).json({
      success: true,
      message: "Dashboard statistics fetched successfully",

      data: {
        stats: {
          totalPatients: Number(
            patientRows[0].totalPatients
          ),

          totalDoctors: Number(
            doctorRows[0].totalDoctors
          ),

          totalAppointments: Number(
            appointmentRows[0].totalAppointments
          ),

          totalRevenue: Number(
            revenueRows[0].totalRevenue
          ),
        },

        recentAppointments,
      },
    });
  } catch (error) {
    console.error(
      "Dashboard Stats Error:",
      error.message
    );

    res.status(500).json({
      success: false,
      message: "Failed to fetch dashboard statistics",
    });
  }
};

module.exports = {
  getDashboardStats,
};
