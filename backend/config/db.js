
const mysql = require("mysql2/promise");
require("dotenv").config();

// MySQL Connection Pool
const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,

  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,

  enableKeepAlive: true,

  // Keep DATE values as YYYY-MM-DD strings
  dateStrings: ["DATE"],

  // Connection timeout
  connectTimeout: 10000
});

// Test MySQL Database Connection
async function testDatabaseConnection() {
  let connection;

  try {
    // Check required environment variables
    const requiredVariables = [
      "DB_HOST",
      "DB_USER",
      "DB_PASSWORD",
      "DB_NAME"
    ];

    const missingVariables = requiredVariables.filter(
      (variable) => !process.env[variable]
    );

    if (missingVariables.length > 0) {
      throw new Error(
        `Missing environment variables: ${missingVariables.join(", ")}`
      );
    }

    // Get connection from pool
    connection = await pool.getConnection();

    // Verify database connection
    const [rows] = await connection.query(
      "SELECT DATABASE() AS databaseName, NOW() AS serverTime"
    );

    console.log("MySQL Connected Successfully!");
    console.log("Database:", rows[0].databaseName);
    console.log("Server Time:", rows[0].serverTime);

    return true;

  } catch (error) {
    console.error("MySQL Connection Failed:", error.message);

    // Display useful MySQL error details
    if (error.code) {
      console.error("Error Code:", error.code);
    }

    if (error.errno) {
      console.error("Error Number:", error.errno);
    }

    throw error;

  } finally {
    // Release connection back to pool
    if (connection) {
      connection.release();
    }
  }
}

// Export pool and connection test
module.exports = {
  pool,
  testDatabaseConnection
};
