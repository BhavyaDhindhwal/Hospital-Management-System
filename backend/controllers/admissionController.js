
const { pool: db } = require("../config/db");

// GET ALL ROOMS
const getAllRooms = async (req, res) => {
  try {
    const [rooms] = await db.query(
      "SELECT * FROM rooms ORDER BY room_number"
    );

    res.json({
      success: true,
      count: rooms.length,
      rooms
    });
  } catch (error) {
    console.error("Get rooms error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch rooms"
    });
  }
};

// GET ROOM BY ID
const getRoomById = async (req, res) => {
  try {
    const [rooms] = await db.query(
      "SELECT * FROM rooms WHERE id = ?",
      [req.params.id]
    );

    if (!rooms.length) {
      return res.status(404).json({
        success: false,
        message: "Room not found"
      });
    }

    res.json({
      success: true,
      room: rooms[0]
    });
  } catch (error) {
    console.error("Get room error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch room"
    });
  }
};

// GET ALL ADMISSIONS (ADMIN)
const getAllAdmissions = async (req, res) => {
  try {
    const [admissions] = await db.query(`
      SELECT
        a.*,
        p.user_id,
        u.full_name AS patient_name,
        r.room_number,
        r.room_type,
        r.daily_charge
      FROM admissions a
      JOIN patients p ON a.patient_id = p.id
      JOIN users u ON p.user_id = u.id
      JOIN rooms r ON a.room_id = r.id
      ORDER BY a.admitted_on DESC
    `);

    res.json({
      success: true,
      count: admissions.length,
      admissions
    });
  } catch (error) {
    console.error("Get admissions error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch admissions"
    });
  }
};

// GET MY ADMISSIONS (PATIENT / DOCTOR)
const getMyAdmissions = async (req, res) => {
  try {
    let query = `
      SELECT
        a.*,
        p.user_id,
        u.full_name AS patient_name,
        r.room_number,
        r.room_type,
        r.daily_charge
      FROM admissions a
      JOIN patients p ON a.patient_id = p.id
      JOIN users u ON p.user_id = u.id
      JOIN rooms r ON a.room_id = r.id
    `;

    let params = [];

    if (req.user.role === "patient") {
      query += " WHERE p.user_id = ?";
      params.push(req.user.id);
    }

    query += " ORDER BY a.admitted_on DESC";

    const [admissions] = await db.query(query, params);

    res.json({
      success: true,
      count: admissions.length,
      admissions
    });
  } catch (error) {
    console.error("Get my admissions error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch admissions"
    });
  }
};

// GET ADMISSION BY ID
const getAdmissionById = async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT
        a.*,
        p.user_id,
        u.full_name AS patient_name,
        r.room_number,
        r.room_type,
        r.daily_charge
      FROM admissions a
      JOIN patients p ON a.patient_id = p.id
      JOIN users u ON p.user_id = u.id
      JOIN rooms r ON a.room_id = r.id
      WHERE a.id = ?
    `, [req.params.id]);

    if (!rows.length) {
      return res.status(404).json({
        success: false,
        message: "Admission not found"
      });
    }

    const admission = rows[0];

    if (
      req.user.role === "patient" &&
      Number(admission.user_id) !== Number(req.user.id)
    ) {
      return res.status(403).json({
        success: false,
        message: "Access denied"
      });
    }

    res.json({
      success: true,
      admission
    });
  } catch (error) {
    console.error("Get admission error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch admission"
    });
  }
};

// ADMIT PATIENT (ADMIN)
const admitPatient = async (req, res) => {
  const { patient_id, room_id, admission_reason } = req.body;

  if (!patient_id || !room_id) {
    return res.status(400).json({
      success: false,
      message: "Patient ID and Room ID are required"
    });
  }

  let connection;

  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    const [patients] = await connection.query(
      "SELECT id FROM patients WHERE id = ?",
      [patient_id]
    );

    if (!patients.length) {
      await connection.rollback();
      return res.status(404).json({
        success: false,
        message: "Patient not found"
      });
    }

    const [rooms] = await connection.query(
      "SELECT * FROM rooms WHERE id = ? FOR UPDATE",
      [room_id]
    );

    if (!rooms.length) {
      await connection.rollback();
      return res.status(404).json({
        success: false,
        message: "Room not found"
      });
    }

    if (rooms[0].status !== "available") {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: "Room is not available"
      });
    }

    const [activeAdmissions] = await connection.query(
      `SELECT id FROM admissions
       WHERE patient_id = ? AND status = 'admitted'`,
      [patient_id]
    );

    if (activeAdmissions.length) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: "Patient already has an active admission"
      });
    }

    const [result] = await connection.query(
      `INSERT INTO admissions
       (patient_id, room_id, admission_reason, status)
       VALUES (?, ?, ?, 'admitted')`,
      [patient_id, room_id, admission_reason || null]
    );

    await connection.query(
      "UPDATE rooms SET status = 'occupied' WHERE id = ?",
      [room_id]
    );

    await connection.commit();

    res.status(201).json({
      success: true,
      message: "Patient admitted successfully",
      admission_id: result.insertId,
      patient_id,
      room_id,
      status: "admitted"
    });
  } catch (error) {
    if (connection) await connection.rollback();

    console.error("Admit patient error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to admit patient"
    });
  } finally {
    if (connection) connection.release();
  }
};

// DISCHARGE PATIENT (ADMIN)
const dischargePatient = async (req, res) => {
  const admissionId = req.params.id;
  let connection;

  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    const [rows] = await connection.query(
      "SELECT * FROM admissions WHERE id = ? FOR UPDATE",
      [admissionId]
    );

    if (!rows.length) {
      await connection.rollback();
      return res.status(404).json({
        success: false,
        message: "Admission not found"
      });
    }

    const admission = rows[0];

    if (admission.status !== "admitted") {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: "Patient is not currently admitted"
      });
    }

    await connection.query(
      `UPDATE admissions
       SET status = 'discharged', discharged_on = NOW()
       WHERE id = ?`,
      [admissionId]
    );

    await connection.query(
      "UPDATE rooms SET status = 'available' WHERE id = ?",
      [admission.room_id]
    );

    await connection.commit();

    res.json({
      success: true,
      message: "Patient discharged successfully",
      admission_id: admissionId,
      room_id: admission.room_id,
      status: "discharged"
    });
  } catch (error) {
    if (connection) await connection.rollback();

    console.error("Discharge error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to discharge patient"
    });
  } finally {
    if (connection) connection.release();
  }
};

// CREATE ROOM (ADMIN)
const createRoom = async (req, res) => {
  try {
    const { room_number, room_type, floor_number, daily_charge } = req.body;

    const allowedTypes = ["general", "private", "icu", "emergency", "operation"];

    if (!room_number || !String(room_number).trim()) {
      return res.status(400).json({
        success: false,
        message: "Room number is required"
      });
    }

    if (!allowedTypes.includes(room_type)) {
      return res.status(400).json({
        success: false,
        message: "Invalid room type"
      });
    }

    const charge = Number(daily_charge ?? 0);
    const floor =
      floor_number === undefined || floor_number === null || floor_number === ""
        ? null
        : Number(floor_number);

    if (
      !Number.isFinite(charge) ||
      charge < 0 ||
      (floor !== null && !Number.isInteger(floor))
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid floor number or daily charge"
      });
    }

    const [existing] = await db.query(
      "SELECT id FROM rooms WHERE room_number = ?",
      [String(room_number).trim()]
    );

    if (existing.length) {
      return res.status(409).json({
        success: false,
        message: "Room number already exists"
      });
    }

    const [result] = await db.query(
      `INSERT INTO rooms (room_number, room_type, floor_number, daily_charge)
       VALUES (?, ?, ?, ?)`,
      [String(room_number).trim(), room_type, floor, charge]
    );

    res.status(201).json({
      success: true,
      message: "Room created successfully",
      roomId: result.insertId
    });
  } catch (error) {
    console.error("Create Room Error:", error.message);

    res.status(500).json({
      success: false,
      message: "Failed to create room"
    });
  }
};

// UPDATE ROOM (ADMIN)
const updateRoom = async (req, res) => {
  try {
    const { id } = req.params;
    const { room_type, floor_number, daily_charge, status } = req.body;

    const [rooms] = await db.query("SELECT * FROM rooms WHERE id = ?", [id]);

    if (!rooms.length) {
      return res.status(404).json({
        success: false,
        message: "Room not found"
      });
    }

    const room = rooms[0];

    if (
      room_type !== undefined &&
      !["general", "private", "icu", "emergency", "operation"].includes(room_type)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid room type"
      });
    }

    if (
      status !== undefined &&
      !["available", "occupied", "maintenance"].includes(status)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid room status"
      });
    }

    // Occupancy is controlled by admit / discharge, not by hand.
    if (status !== undefined && status !== room.status) {
      if (status === "occupied") {
        return res.status(400).json({
          success: false,
          message: "Rooms become occupied only by admitting a patient"
        });
      }

      if (room.status === "occupied") {
        return res.status(400).json({
          success: false,
          message: "Discharge the patient before changing this room's status"
        });
      }
    }

    if (
      daily_charge !== undefined &&
      (!Number.isFinite(Number(daily_charge)) || Number(daily_charge) < 0)
    ) {
      return res.status(400).json({
        success: false,
        message: "Daily charge must be a non-negative number"
      });
    }

    await db.query(
      `UPDATE rooms
       SET room_type = COALESCE(?, room_type),
           floor_number = COALESCE(?, floor_number),
           daily_charge = COALESCE(?, daily_charge),
           status = COALESCE(?, status)
       WHERE id = ?`,
      [
        room_type ?? null,
        floor_number === undefined || floor_number === "" ? null : Number(floor_number),
        daily_charge === undefined ? null : Number(daily_charge),
        status ?? null,
        id
      ]
    );

    res.json({
      success: true,
      message: "Room updated successfully"
    });
  } catch (error) {
    console.error("Update Room Error:", error.message);

    res.status(500).json({
      success: false,
      message: "Failed to update room"
    });
  }
};

module.exports = {
  getAllRooms,
  getRoomById,
  createRoom,
  updateRoom,
  getAllAdmissions,
  getMyAdmissions,
  getAdmissionById,
  admitPatient,
  dischargePatient
};
