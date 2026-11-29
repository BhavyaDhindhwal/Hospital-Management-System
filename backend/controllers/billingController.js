
const { pool: db } = require("../config/db");
const crypto = require("crypto");

// Generate unique bill number
const generateBillNumber = () => {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const random = crypto.randomBytes(3).toString("hex").toUpperCase();

  return `HMS-${date}-${random}`;
};

// Get patient profile ID using logged-in user ID
const getPatientId = async (userId) => {
  const [rows] = await db.query(
    "SELECT id FROM patients WHERE user_id = ?",
    [userId]
  );

  return rows.length ? rows[0].id : null;
};

// Calculate bill status using completed payments
const updateBillStatus = async (connection, billId) => {
  const [billRows] = await connection.query(
    "SELECT total_amount FROM bills WHERE id = ?",
    [billId]
  );

  if (!billRows.length) {
    throw new Error("Bill not found");
  }

  const totalAmount = Number(billRows[0].total_amount);

  const [paymentRows] = await connection.query(
    `SELECT COALESCE(SUM(amount), 0) AS paid_amount
     FROM payments
     WHERE bill_id = ? AND payment_status = 'completed'`,
    [billId]
  );

  const paidAmount = Number(paymentRows[0].paid_amount);

  let status = "pending";

  if (paidAmount >= totalAmount && totalAmount > 0) {
    status = "paid";
  } else if (paidAmount > 0) {
    status = "partial";
  }

  await connection.query(
    "UPDATE bills SET status = ? WHERE id = ?",
    [status, billId]
  );

  return status;
};

// GET /api/billing
// Admin: Get all bills
const getAllBills = async (req, res) => {
  try {
    const [bills] = await db.query(
      `SELECT
        b.*,
        u.full_name AS patient_name,
        u.email AS patient_email
       FROM bills b
       JOIN patients p ON b.patient_id = p.id
       JOIN users u ON p.user_id = u.id
       ORDER BY b.bill_date DESC`
    );

    res.status(200).json({
      success: true,
      count: bills.length,
      bills,
    });
  } catch (error) {
    console.error("Get all bills error:", error.message);

    res.status(500).json({
      success: false,
      message: "Failed to fetch bills",
    });
  }
};

// GET /api/billing/my-bills
// Patient: Get own bills
const getMyBills = async (req, res) => {
  try {
    const patientId = await getPatientId(req.user.id);

    if (!patientId) {
      return res.status(404).json({
        success: false,
        message: "Patient profile not found",
      });
    }

    const [bills] = await db.query(
      `SELECT *
       FROM bills
       WHERE patient_id = ?
       ORDER BY bill_date DESC`,
      [patientId]
    );

    res.status(200).json({
      success: true,
      count: bills.length,
      bills,
    });
  } catch (error) {
    console.error("Get my bills error:", error.message);

    res.status(500).json({
      success: false,
      message: "Failed to fetch your bills",
    });
  }
};

// GET /api/billing/:id
// Admin or bill-owning patient
const getBillById = async (req, res) => {
  try {
    const billId = Number(req.params.id);

    if (!Number.isInteger(billId) || billId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid bill ID",
      });
    }

    const [billRows] = await db.query(
      `SELECT
        b.*,
        u.full_name AS patient_name,
        u.email AS patient_email
       FROM bills b
       JOIN patients p ON b.patient_id = p.id
       JOIN users u ON p.user_id = u.id
       WHERE b.id = ?`,
      [billId]
    );

    if (!billRows.length) {
      return res.status(404).json({
        success: false,
        message: "Bill not found",
      });
    }

    const bill = billRows[0];

    if (req.user.role === "patient") {
      const patientId = await getPatientId(req.user.id);

      if (Number(patientId) !== Number(bill.patient_id)) {
        return res.status(403).json({
          success: false,
          message: "You are not authorized to view this bill",
        });
      }
    }

    const [items] = await db.query(
      "SELECT * FROM bill_items WHERE bill_id = ?",
      [billId]
    );

    const [payments] = await db.query(
      `SELECT id, bill_id, amount, payment_method,
              transaction_reference, payment_status, payment_date
       FROM payments
       WHERE bill_id = ?
       ORDER BY payment_date DESC`,
      [billId]
    );

    res.status(200).json({
      success: true,
      bill,
      items,
      payments,
    });
  } catch (error) {
    console.error("Get bill by ID error:", error.message);

    res.status(500).json({
      success: false,
      message: "Failed to fetch bill details",
    });
  }
};

// POST /api/billing
// Admin: Create bill with multiple items
const createBill = async (req, res) => {
  const connection = await db.getConnection();

  try {
    const {
      patient_id,
      appointment_id,
      items,
      tax_amount = 0,
      discount_amount = 0,
    } = req.body;

    if (!patient_id || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Patient ID and at least one bill item are required",
      });
    }

    const patientId = Number(patient_id);
    const tax = Number(tax_amount);
    const discount = Number(discount_amount);

    if (
      !Number.isInteger(patientId) ||
      patientId <= 0 ||
      !Number.isFinite(tax) ||
      !Number.isFinite(discount) ||
      tax < 0 ||
      discount < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid patient, tax or discount value",
      });
    }

    const allowedTypes = [
      "consultation",
      "medicine",
      "room",
      "procedure",
      "other",
    ];

    let subtotal = 0;

    const validatedItems = [];

    for (const item of items) {
      const description = String(item.item_description || "").trim();
      const quantity = Number(item.quantity ?? 1);
      const unitPrice = Number(item.unit_price);
      const itemType = item.item_type || "other";

      if (
        !description ||
        description.length > 255 ||
        !Number.isInteger(quantity) ||
        quantity <= 0 ||
        !Number.isFinite(unitPrice) ||
        unitPrice < 0 ||
        !allowedTypes.includes(itemType)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid bill item details",
        });
      }

      const totalPrice = Number((quantity * unitPrice).toFixed(2));

      subtotal += totalPrice;

      validatedItems.push({
        item_description: description,
        item_type: itemType,
        quantity,
        unit_price: unitPrice,
        total_price: totalPrice,
      });
    }

    subtotal = Number(subtotal.toFixed(2));

    const totalAmount = Number(
      (subtotal + tax - discount).toFixed(2)
    );

    if (discount > subtotal + tax) {
      return res.status(400).json({
        success: false,
        message: "Discount cannot exceed subtotal plus tax",
      });
    }

    await connection.beginTransaction();

    // Check patient exists
    const [patientRows] = await connection.query(
      "SELECT id FROM patients WHERE id = ?",
      [patientId]
    );

    if (!patientRows.length) {
      await connection.rollback();

      return res.status(404).json({
        success: false,
        message: "Patient not found",
      });
    }

    // Validate appointment if provided
    if (appointment_id) {
      const [appointmentRows] = await connection.query(
        `SELECT id, patient_id
         FROM appointments
         WHERE id = ?`,
        [appointment_id]
      );

      if (
        !appointmentRows.length ||
        Number(appointmentRows[0].patient_id) !== patientId
      ) {
        await connection.rollback();

        return res.status(400).json({
          success: false,
          message: "Appointment does not belong to this patient",
        });
      }
    }

    const billNumber = generateBillNumber();

    const [billResult] = await connection.query(
      `INSERT INTO bills
       (patient_id, appointment_id, bill_number,
        subtotal, tax_amount, discount_amount,
        total_amount, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')`,
      [
        patientId,
        appointment_id || null,
        billNumber,
        subtotal,
        tax,
        discount,
        totalAmount,
      ]
    );

    const billId = billResult.insertId;

    for (const item of validatedItems) {
      await connection.query(
        `INSERT INTO bill_items
         (bill_id, item_description, item_type,
          quantity, unit_price, total_price)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          billId,
          item.item_description,
          item.item_type,
          item.quantity,
          item.unit_price,
          item.total_price,
        ]
      );
    }

    await connection.commit();

    res.status(201).json({
      success: true,
      message: "Bill created successfully",
      bill: {
        id: billId,
        bill_number: billNumber,
        patient_id: patientId,
        subtotal,
        tax_amount: tax,
        discount_amount: discount,
        total_amount: totalAmount,
        status: "pending",
      },
      items: validatedItems,
    });
  } catch (error) {
    await connection.rollback();

    console.error("Create bill error:", error.message);

    res.status(500).json({
      success: false,
      message: "Failed to create bill",
    });
  } finally {
    connection.release();
  }
};

// POST /api/billing/:id/payments
// Admin: Record a completed payment
const recordPayment = async (req, res) => {
  const connection = await db.getConnection();

  try {
    const billId = Number(req.params.id);
    const { amount, payment_method, transaction_reference } = req.body;

    const paymentAmount = Number(amount);

    const allowedMethods = [
      "cash",
      "card",
      "upi",
      "online",
      "insurance",
    ];

    if (
      !Number.isInteger(billId) ||
      billId <= 0 ||
      !Number.isFinite(paymentAmount) ||
      paymentAmount <= 0 ||
      !allowedMethods.includes(payment_method)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid bill ID, payment amount or payment method",
      });
    }

    await connection.beginTransaction();

    const [billRows] = await connection.query(
      `SELECT id, total_amount, status
       FROM bills
       WHERE id = ?
       FOR UPDATE`,
      [billId]
    );

    if (!billRows.length) {
      await connection.rollback();

      return res.status(404).json({
        success: false,
        message: "Bill not found",
      });
    }

    const bill = billRows[0];

    if (bill.status === "cancelled") {
      await connection.rollback();

      return res.status(400).json({
        success: false,
        message: "Cannot pay a cancelled bill",
      });
    }

    const [paidRows] = await connection.query(
      `SELECT COALESCE(SUM(amount), 0) AS paid_amount
       FROM payments
       WHERE bill_id = ? AND payment_status = 'completed'`,
      [billId]
    );

    const paidAmount = Number(paidRows[0].paid_amount);
    const remainingAmount = Number(
      (Number(bill.total_amount) - paidAmount).toFixed(2)
    );

    if (paymentAmount > remainingAmount) {
      await connection.rollback();

      return res.status(400).json({
        success: false,
        message: "Payment exceeds remaining bill amount",
        remaining_amount: remainingAmount,
      });
    }

    const [paymentResult] = await connection.query(
      `INSERT INTO payments
       (bill_id, amount, payment_method,
        transaction_reference, payment_status)
       VALUES (?, ?, ?, ?, 'completed')`,
      [
        billId,
        paymentAmount,
        payment_method,
        transaction_reference || null,
      ]
    );

    const status = await updateBillStatus(connection, billId);

    await connection.commit();

    res.status(201).json({
      success: true,
      message: "Payment recorded successfully",
      payment_id: paymentResult.insertId,
      bill_id: billId,
      payment_amount: paymentAmount,
      remaining_amount: Number(
        (remainingAmount - paymentAmount).toFixed(2)
      ),
      bill_status: status,
    });
  } catch (error) {
    await connection.rollback();

    console.error("Record payment error:", error.message);

    res.status(500).json({
      success: false,
      message: "Failed to record payment",
    });
  } finally {
    connection.release();
  }
};

// GET /api/billing/:id/payments
// Admin or bill-owning patient
const getBillPayments = async (req, res) => {
  try {
    const billId = Number(req.params.id);

    const [billRows] = await db.query(
      "SELECT id, patient_id FROM bills WHERE id = ?",
      [billId]
    );

    if (!billRows.length) {
      return res.status(404).json({
        success: false,
        message: "Bill not found",
      });
    }

    if (req.user.role === "patient") {
      const patientId = await getPatientId(req.user.id);

      if (Number(patientId) !== Number(billRows[0].patient_id)) {
        return res.status(403).json({
          success: false,
          message: "You are not authorized to view these payments",
        });
      }
    }

    const [payments] = await db.query(
      `SELECT id, bill_id, amount, payment_method,
              transaction_reference, payment_status, payment_date
       FROM payments
       WHERE bill_id = ?
       ORDER BY payment_date DESC`,
      [billId]
    );

    res.status(200).json({
      success: true,
      count: payments.length,
      payments,
    });
  } catch (error) {
    console.error("Get bill payments error:", error.message);

    res.status(500).json({
      success: false,
      message: "Failed to fetch payment history",
    });
  }
};

module.exports = {
  getAllBills,
  getMyBills,
  getBillById,
  createBill,
  recordPayment,
  getBillPayments,
};
