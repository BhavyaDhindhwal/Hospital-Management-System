
const mysql = require("mysql2/promise");
require("dotenv").config();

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

  // Return DATE columns as 'YYYY-MM-DD' strings instead of JS Date objects.
  // Otherwise JSON serialisation converts them to UTC and dates can shift by a day.
  dateStrings: ["DATE"]
});

async function testDatabaseConnection() {
  let connection;

  try {
    connection = await pool.getConnection();

    const [rows] = await connection.query(
      "SELECT DATABASE() AS databaseName, NOW() AS serverTime"
    );

    console.log("MySQL Connected Successfully!");
    console.log("Database:", rows[0].databaseName);
    console.log("Server Time:", rows[0].serverTime);

    return true;
  } catch (error) {
    console.error("MySQL Connection Failed:", error.message);
    throw error;
  } finally {
    if (connection) connection.release();
  }
}

module.exports = {
  pool,
  testDatabaseConnection
};
