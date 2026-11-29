Hospital Management System
A full-stack Hospital Management System developed as an academic
project. It provides an Admin portal for managing hospital workflows
using a React frontend, Node.js/Express backend, and MySQL database.
Project Overview
Project type: Academic full-stack application
Frontend: React + Vite
Backend: Node.js + Express
Database: MySQL
Backend local URL: http://localhost:5000\
Frontend local URL: Vite displays the frontend URL when started
(currently configured for port 5174).
Modules
- Authentication
- Admin Dashboard
- Patient Management
- Department Management
- Doctor Management
- Appointment Management
- Medical Records Management
- Prescription Management
- Billing Management
- Room & Admission Management
- Pharmacy / Medicine Management
Technology Stack
Frontend
- React
- Vite
- React Router
- CSS
Backend
- Node.js
- Express.js
- MySQL (mysql2)
- dotenv
- cors
- helmet
- express-rate-limit
- express-validator
Check the frontend and backend package.json files for the exact
dependency versions used in your copy.
Database
Database name: hospital_management

The database uses relational tables, primary keys, foreign keys, SQL
queries, indexes, and billing/reporting objects.

Known database objects: - View: vw_patient_billing_summary - Stored
procedure: sp_get_patient_billing - Function: fn_get_bill_balance -
Trigger: trg_update_bill_status_after_payment
Requirements
- Node.js and npm
- MySQL Server 8.x
- Git
DBMS Concepts Applied
1. Data modeling: Relational tables and primary/foreign key
   relationships.
2. SQL queries: CRUD operations and data retrieval used by
   application modules.
3. Procedural database logic: Stored procedure, function, and
   trigger for billing-related operations.
4. Optimization and reporting: Indexes and a billing summary view.
Security
- Do not commit .env files or credentials.
- Keep database passwords and JWT secrets private.
- Use .env.example to document required variables without real
  secret values.
- Change any password that has been exposed.
- Set production CORS origins and credentials securely.
Project type	Size
Complete project with node_modules	122.16 MB
Source code without dependencies	0.48 MB
Project Structure
Hospital-Management-System/
├── frontend/
│   ├── src/
│   ├── public/
│   ├── package.json
│   └── .gitignore
├── backend/
│   ├── controllers/
│   ├── routes/
│   ├── server.js
│   ├── package.json
│   └── .gitignore
└── README.md
The exact directory structure may differ slightly by project version.
Author
Bhavya 
B.Tech Computer Science Engineering --- Full Stack Development
K.R. Mangalam University
License
Developed for academic and learning purposes. Add a LICENSE file if
distributing under a specific open-source license

