# CarePoint – Hospital Management System

Node.js + Express + MySQL backend, React (Vite) frontend. Three portals share one login page:

| Portal | What it does |
| --- | --- |
| **Admin** | Dashboard, patients, doctors, departments, appointments, medical records, prescriptions, billing & payments, admissions & rooms, pharmacy inventory |
| **Doctor** | Own appointments (confirm / complete / cancel), write medical records, write prescriptions |
| **Patient** | Self-registration, book / reschedule / cancel appointments (live slot availability), records, prescriptions, bills, admissions, profile |

## Setup

### 1. Database
```bash
mysql -u root -p < backend/database/schema.sql
```

### 2. Backend
```bash
cd backend
cp .env.example .env        # then fill in DB_PASSWORD and a long random JWT_SECRET
npm install
npm run seed                # creates the admin account + demo data
npm start                   # http://localhost:5000
```
`npm run seed -- --admin` creates only the admin account (no demo data).

### 3. Frontend
```bash
cd frontend
npm install
npm run dev                 # http://localhost:5174
```
`CLIENT_ORIGIN` in `backend/.env` must contain the frontend URL (`http://localhost:5174`).

## Demo logins (created by `npm run seed`) — change after first login

| Role | Email | Password |
| --- | --- | --- |
| Admin | admin@carepoint.com | Admin@12345 |
| Doctor | dr.sharma@carepoint.com | Doctor@12345 |
| Patient | rahul@example.com | Patient@12345 |

Other doctors: `dr.mehta@`, `dr.verma@`, `dr.rao@carepoint.com` · other patients: `anjali@`, `mohit@example.com`.

## Testing the API
With the database seeded and the server running:
```bash
cd backend && npm run smoke
```
Runs ~64 checks across all three roles (auth, access control, CRUD, billing maths, admissions, bookings…).

## Backend additions made while completing the project
- `POST /api/prescriptions` (doctor) and `GET /api/prescriptions` (admin) — prescriptions could previously only be read.
- `POST /api/admissions/rooms`, `PUT /api/admissions/rooms/:id` (admin) — rooms could not be created.
- `GET /api/patients/me`, `PUT /api/patients/me` (patient) — self-service profile.
- `GET /api/appointments/booked-slots?doctor_id=&date=` — lets the UI grey out taken slots.
- `DATE` columns now return `YYYY-MM-DD` strings (previously a timezone shift could show the wrong day).
- Auth middleware rejects tokens of deactivated users; rate limits are configurable (`RATE_LIMIT_MAX`, `AUTH_RATE_LIMIT_MAX`) with a stricter limit on login/register.
- Dashboard counts only active doctors/patients.
- `scripts/seed.js`, `scripts/smokeTest.js`.

## Notes
- Online payment is not part of the backend: payments are recorded by admin at the billing desk; patients can view bills and print them.
- Doctors' working hours/schedules (`doctor_schedules` table) have no API yet; booking slots are 09:00–17:00, every 30 minutes.


Project type	Size
Complete project with node_modules	122.16 MB
Source code without dependencies	0.48 MB