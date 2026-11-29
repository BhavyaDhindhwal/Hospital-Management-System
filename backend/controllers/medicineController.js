
const { pool: db } = require("../config/db");

// ==========================================
// GET ALL MEDICINES + SEARCH + CATEGORY
// ==========================================

const getAllMedicines = async (req, res) => {
  try {
    const { search, category } = req.query;

    let query = "SELECT * FROM medicines WHERE 1=1";
    const params = [];

    if (search) {
      query += " AND medicine_name LIKE ?";
      params.push(`%${search}%`);
    }

    if (category) {
      query += " AND category = ?";
      params.push(category);
    }

    query += " ORDER BY medicine_name ASC";

    const [medicines] = await db.query(query, params);

    res.status(200).json({
      success: true,
      count: medicines.length,
      medicines
    });
  } catch (error) {
    console.error("Get medicines error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch medicines"
    });
  }
};

// ==========================================
// GET MEDICINE BY ID
// ==========================================

const getMedicineById = async (req, res) => {
  try {
    const [medicines] = await db.query(
      "SELECT * FROM medicines WHERE id = ?",
      [req.params.id]
    );

    if (medicines.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Medicine not found"
      });
    }

    res.status(200).json({
      success: true,
      medicine: medicines[0]
    });
  } catch (error) {
    console.error("Get medicine by ID error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch medicine"
    });
  }
};

// ==========================================
// ADD NEW MEDICINE
// ==========================================

const addMedicine = async (req, res) => {
  try {
    const {
      medicine_name,
      manufacturer,
      category,
      batch_number,
      expiry_date,
      stock_quantity,
      unit_price
    } = req.body;

    if (
      !medicine_name ||
      unit_price === undefined ||
      unit_price === null ||
      unit_price === ""
    ) {
      return res.status(400).json({
        success: false,
        message: "Medicine name and unit price are required"
      });
    }

    const price = Number(unit_price);
    const stock = Number(stock_quantity ?? 0);

    if (
      !Number.isFinite(price) ||
      !Number.isFinite(stock) ||
      price < 0 ||
      stock < 0 ||
      !Number.isInteger(stock)
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Price must be valid and stock must be a non-negative integer"
      });
    }

    const [result] = await db.query(
      `INSERT INTO medicines
      (
        medicine_name,
        manufacturer,
        category,
        batch_number,
        expiry_date,
        stock_quantity,
        unit_price
      )
      VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        medicine_name.trim(),
        manufacturer || null,
        category || null,
        batch_number || null,
        expiry_date || null,
        stock,
        price
      ]
    );

    const [medicines] = await db.query(
      "SELECT * FROM medicines WHERE id = ?",
      [result.insertId]
    );

    res.status(201).json({
      success: true,
      message: "Medicine added successfully",
      medicine: medicines[0]
    });
  } catch (error) {
    console.error("Add medicine error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to add medicine"
    });
  }
};

// ==========================================
// UPDATE MEDICINE
// ==========================================

const updateMedicine = async (req, res) => {
  try {
    const { id } = req.params;

    const allowedFields = [
      "medicine_name",
      "manufacturer",
      "category",
      "batch_number",
      "expiry_date",
      "stock_quantity",
      "unit_price"
    ];

    const updates = [];
    const values = [];

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates.push(`${field} = ?`);
        values.push(req.body[field]);
      }
    }

    if (updates.length === 0) {
      return res.status(400).json({
        success: false,
        message: "At least one field is required to update"
      });
    }

    if (
      req.body.medicine_name !== undefined &&
      (
        typeof req.body.medicine_name !== "string" ||
        !req.body.medicine_name.trim()
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Medicine name cannot be empty"
      });
    }

    if (req.body.unit_price !== undefined) {
      const price = Number(req.body.unit_price);

      if (!Number.isFinite(price) || price < 0) {
        return res.status(400).json({
          success: false,
          message: "Unit price must be a valid non-negative number"
        });
      }

      values[updates.indexOf("unit_price = ?")] = price;
    }

    if (req.body.stock_quantity !== undefined) {
      const stock = Number(req.body.stock_quantity);

      if (!Number.isInteger(stock) || stock < 0) {
        return res.status(400).json({
          success: false,
          message: "Stock must be a non-negative integer"
        });
      }

      values[updates.indexOf("stock_quantity = ?")] = stock;
    }

    if (req.body.medicine_name !== undefined) {
      values[updates.indexOf("medicine_name = ?")] =
        req.body.medicine_name.trim();
    }

    const [existing] = await db.query(
      "SELECT id FROM medicines WHERE id = ?",
      [id]
    );

    if (existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Medicine not found"
      });
    }

    values.push(id);

    await db.query(
      `UPDATE medicines
       SET ${updates.join(", ")}
       WHERE id = ?`,
      values
    );

    const [medicines] = await db.query(
      "SELECT * FROM medicines WHERE id = ?",
      [id]
    );

    res.status(200).json({
      success: true,
      message: "Medicine updated successfully",
      medicine: medicines[0]
    });
  } catch (error) {
    console.error("Update medicine error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to update medicine"
    });
  }
};

// ==========================================
// DELETE MEDICINE
// ==========================================

const deleteMedicine = async (req, res) => {
  try {
    const { id } = req.params;

    const [result] = await db.query(
      "DELETE FROM medicines WHERE id = ?",
      [id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: "Medicine not found"
      });
    }

    res.status(200).json({
      success: true,
      message: "Medicine deleted successfully"
    });
  } catch (error) {
    console.error("Delete medicine error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to delete medicine"
    });
  }
};

// ==========================================
// GET LOW STOCK MEDICINES
// ==========================================

const getLowStockMedicines = async (req, res) => {
  try {
    const threshold = Number(req.query.threshold ?? 10);

    if (!Number.isInteger(threshold) || threshold < 0) {
      return res.status(400).json({
        success: false,
        message: "Threshold must be a non-negative integer"
      });
    }

    const [medicines] = await db.query(
      `SELECT *
       FROM medicines
       WHERE stock_quantity <= ?
       ORDER BY stock_quantity ASC`,
      [threshold]
    );

    res.status(200).json({
      success: true,
      threshold,
      count: medicines.length,
      medicines
    });
  } catch (error) {
    console.error("Low stock medicines error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch low stock medicines"
    });
  }
};

// ==========================================
// EXPORT CONTROLLERS
// ==========================================

module.exports = {
  getAllMedicines,
  getMedicineById,
  addMedicine,
  updateMedicine,
  deleteMedicine,
  getLowStockMedicines
};
