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


## Author

**Bhavya **

B.Tech Computer Science Engineering  
Full Stack Development  
K.R. Mangalam University

