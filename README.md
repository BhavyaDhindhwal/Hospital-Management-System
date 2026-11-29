# Hospital Management System

A full-stack Hospital Management System developed as an academic project. It provides an Admin portal for managing hospital workflows using a React frontend, Node.js/Express backend, and MySQL database.

## Project Overview

| Details | Description |
|---|---|
| Project Type | Academic Full-Stack Application |
| Frontend | React + Vite |
| Backend | Node.js + Express |
| Database | MySQL |
| Backend Deploy URL | https://hospital-management-system-rgj2.onrender.com|
| Frontend Deploy URL | https://hospital-management-system-gfffgybal.vercel.app/login |

## Features & Modules

The Hospital Management System includes the following modules:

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

## Technology Stack

### Frontend

- React
- Vite
- React Router
- CSS

### Backend

- Node.js
- Express.js
- MySQL (`mysql2`)
- dotenv
- cors
- helmet
- express-rate-limit
- express-validator

Check the `frontend/package.json` and `backend/package.json` files for the exact dependency versions used in the project.

## Database

**Database Name:** `hospital_management`

The database uses relational tables, primary keys, foreign keys, SQL queries, indexes, and billing/reporting objects.

### Database Objects

| Object Type | Name |
|---|---|
| View | `vw_patient_billing_summary` |
| Stored Procedure | `sp_get_patient_billing` |
| Function | `fn_get_bill_balance` |
| Trigger | `trg_update_bill_status_after_payment` |

## Requirements

Before running the project, make sure the following are installed:

- Node.js and npm
- MySQL Server 8.x
- Git

## DBMS Concepts Applied

The project integrates DBMS concepts through its database design and application workflows.

### Lab 1 – Data Modeling

- Relational database design
- Tables and relationships
- Primary keys and foreign keys

### Lab 2 – SQL Queries

- CRUD operations
- SQL data retrieval
- JOIN queries
- Data manipulation

### Lab 3 – Procedural Database Logic

- Stored procedures
- Functions
- Triggers
- Billing-related database logic

### Lab 4 – Optimization & Reporting

- Database indexes
- Billing summary view
- Reporting and data retrieval optimization

## Security

- Do not commit `.env` files or credentials.
- Keep database passwords and JWT secrets private.
- Use `.env.example` to document required environment variables without real secret values.
- Change any password that has been exposed.
- Configure production CORS origins and credentials securely.

## Project Size

| Project Type | Size |
|---|---:|
| Complete Project (including `node_modules`) | 122.16 MB |
| Source Code (without dependencies) | 0.48 MB |

## Project Structure

```text
Hospital-Management-System/
│
├── frontend/
│   ├── src/
│   ├── public/
│   ├── package.json
│   └── .gitignore
│
├── backend/
│   ├── controllers/
│   ├── routes/
│   ├── server.js
│   ├── package.json
│   └── .gitignore
│
└── README.md
```

The exact directory structure may differ slightly depending on the project version.

API TESTING :
![alt text](<Add Medicine API.png>) ![alt text](<Fetching Medicine Details by ID.png>) ![alt text](<Pharmacy Management API.png>) ![alt text](<Test Discharge API.png>) ![alt text](<Verify room status.png>) ![alt text](<Admit Patient ID.png>) ![alt text](<Admit a Patient.png>) ![alt text](<Test Room by ID.png>) ![alt text](<Record Payment.png>) ![alt text](<Create Bill API.png>) ![alt text](<Bill Details.png>) ![alt text](<Billing API.png>) ![alt text](<Prescription by ID.png>) ![alt text](<Prescription Controller.png>) ![alt text](<Delete Medical Record.png>) ![alt text](<Update Medical Record.png>) ![alt text](<Get My Medical Records.png>) ![alt text](<Medical Record By ID.png>) ![alt text](<Medical Records API.png>) ![alt text](<Reschedule Appointment.png>) ![alt text](<Cancel Appointment.png>) ![alt text](<Update Appointment Status.png>) ![alt text](<Doctor's Appointments.png>) ![alt text](<My Appointments.png>) ![alt text](<Appointment By ID.png>) ![alt text](<Test Appointment API.png>) ![alt text](<Doctor Search.png>) ![alt text](<Deactivate Doctor API.png>) ![alt text](<Update Doctor API.png>) ![alt text](<Verify Login.png>) ![alt text](<Add New Doctor.png>) ![alt text](<Doctor by ID.png>) ![alt text](<Department by ID.png>) ![alt text](<Department POST API.png>) ![alt text](<Department API test.png>) ![alt text](<Home API test.png>) ![alt text](<Database API test.png>) ![alt text](<Admin Authorization Test.png>) ![alt text](<Admin Login test.png>) ![alt text](<Profile API test.png>)![alt text](<Medicine Delete API .png>) ![alt text](<Update Medicine API.png>) ![alt text](<Test Rooms API.png>) ![alt text](<Verify Payment History.png>) ![alt text](<Medical Record test.png>) ![alt text](<Medical Records Test.png>) ![alt text](<Appointment Booking API test.png>) ![alt text](<Patient Login API.png>) ![alt text](<Doctor API test.png>) ![alt text](<Update Department API.png>)![alt text](<Low Stock Alert.png>)

## Author

**Bhavya **

B.Tech Computer Science Engineering  
Full Stack Development  
K.R. Mangalam University

