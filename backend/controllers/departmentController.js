
const { pool } = require("../config/db");

// GET all departments
const getAllDepartments = async (req, res) => {
  try {
    const [departments] = await pool.query(
      "SELECT * FROM departments ORDER BY id ASC"
    );

    res.status(200).json({
      success: true,
      count: departments.length,
      departments
    });
  } catch (error) {
    console.error("Get Departments Error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch departments"
    });
  }
};

// GET department by ID
const getDepartmentById = async (req, res) => {
  try {
    const [departments] = await pool.query(
      "SELECT * FROM departments WHERE id = ?",
      [req.params.id]
    );

    if (departments.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Department not found"
      });
    }

    res.status(200).json({
      success: true,
      department: departments[0]
    });
  } catch (error) {
    console.error("Get Department Error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch department"
    });
  }
};

// ADD department
const createDepartment = async (req, res) => {
  try {
    const { department_name, description, location } = req.body;

    if (!department_name || !department_name.trim()) {
      return res.status(400).json({
        success: false,
        message: "Department name is required"
      });
    }

    const [existing] = await pool.query(
      "SELECT id FROM departments WHERE department_name = ?",
      [department_name.trim()]
    );

    if (existing.length > 0) {
      return res.status(409).json({
        success: false,
        message: "Department already exists"
      });
    }

    const [result] = await pool.query(
      `INSERT INTO departments
       (department_name, description, location)
       VALUES (?, ?, ?)`,
      [
        department_name.trim(),
        description || null,
        location || null
      ]
    );

    res.status(201).json({
      success: true,
      message: "Department created successfully",
      departmentId: result.insertId
    });
  } catch (error) {
    console.error("Create Department Error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to create department"
    });
  }
};

// UPDATE department
const updateDepartment = async (req, res) => {
  try {
    const { department_name, description, location } = req.body;

    const [existing] = await pool.query(
      "SELECT id FROM departments WHERE id = ?",
      [req.params.id]
    );

    if (existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Department not found"
      });
    }

    if (department_name !== undefined && !department_name.trim()) {
      return res.status(400).json({
        success: false,
        message: "Department name cannot be empty"
      });
    }

    if (department_name !== undefined) {
      const [duplicate] = await pool.query(
        `SELECT id FROM departments
         WHERE department_name = ? AND id != ?`,
        [department_name.trim(), req.params.id]
      );

      if (duplicate.length > 0) {
        return res.status(409).json({
          success: false,
          message: "Department name already exists"
        });
      }
    }

    await pool.query(
      `UPDATE departments
       SET department_name = COALESCE(?, department_name),
           description = COALESCE(?, description),
           location = COALESCE(?, location)
       WHERE id = ?`,
      [
        department_name === undefined ? null : department_name.trim(),
        description === undefined ? null : description,
        location === undefined ? null : location,
        req.params.id
      ]
    );

    res.status(200).json({
      success: true,
      message: "Department updated successfully"
    });
  } catch (error) {
    console.error("Update Department Error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update department"
    });
  }
};

// DELETE department
const deleteDepartment = async (req, res) => {
  try {
    const [existing] = await pool.query(
      "SELECT id FROM departments WHERE id = ?",
      [req.params.id]
    );

    if (existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Department not found"
      });
    }

    await pool.query(
      "DELETE FROM departments WHERE id = ?",
      [req.params.id]
    );

    res.status(200).json({
      success: true,
      message: "Department deleted successfully"
    });
  } catch (error) {
    console.error("Delete Department Error:", error);

    res.status(409).json({
      success: false,
      message: "Department cannot be deleted. It may be linked to doctors."
    });
  }
};

module.exports = {
  getAllDepartments,
  getDepartmentById,
  createDepartment,
  updateDepartment,
  deleteDepartment
};
