
CREATE DATABASE IF NOT EXISTS hospital_management
    CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE hospital_management;

-- =========================================
-- 1. ROLES
-- =========================================
CREATE TABLE IF NOT EXISTS roles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    role_name VARCHAR(30) NOT NULL UNIQUE,
    description VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =========================================
-- 2. USERS
-- =========================================
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    role_id INT NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    phone VARCHAR(20) UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    email_verified BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_users_roles
        FOREIGN KEY (role_id) REFERENCES roles(id)
        ON DELETE RESTRICT
);

-- =========================================
-- 3. DEPARTMENTS
-- =========================================
CREATE TABLE IF NOT EXISTS departments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    department_name VARCHAR(100) NOT NULL UNIQUE,
    description TEXT,
    location VARCHAR(150),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =========================================
-- 4. DOCTORS
-- =========================================
CREATE TABLE IF NOT EXISTS doctors (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL UNIQUE,
    department_id INT NOT NULL,
    license_number VARCHAR(100) NOT NULL UNIQUE,
    specialization VARCHAR(100),
    qualification VARCHAR(150),
    experience_years INT DEFAULT 0,
    consultation_fee DECIMAL(10,2) DEFAULT 0,
    bio TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_doctors_users
        FOREIGN KEY (user_id) REFERENCES users(id)
        ON DELETE RESTRICT,

    CONSTRAINT fk_doctors_departments
        FOREIGN KEY (department_id) REFERENCES departments(id)
        ON DELETE RESTRICT,

    CONSTRAINT chk_doctor_experience
        CHECK (experience_years >= 0),

    CONSTRAINT chk_doctor_fee
        CHECK (consultation_fee >= 0)
);

-- =========================================
-- 5. DOCTOR SCHEDULES
-- =========================================
CREATE TABLE IF NOT EXISTS doctor_schedules (
    id INT AUTO_INCREMENT PRIMARY KEY,
    doctor_id INT NOT NULL,
    day_of_week TINYINT NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    is_available BOOLEAN DEFAULT TRUE,

    CONSTRAINT fk_schedule_doctors
        FOREIGN KEY (doctor_id) REFERENCES doctors(id)
        ON DELETE CASCADE,

    CONSTRAINT chk_schedule_day
        CHECK (day_of_week BETWEEN 1 AND 7),

    CONSTRAINT chk_schedule_time
        CHECK (end_time > start_time),

    INDEX idx_doctor_schedule (doctor_id, day_of_week)
);

-- =========================================
-- 6. PATIENTS
-- =========================================
CREATE TABLE IF NOT EXISTS patients (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL UNIQUE,
    date_of_birth DATE,
    gender ENUM('male','female','other'),
    blood_group VARCHAR(5),
    address TEXT,
    emergency_contact VARCHAR(20),
    allergies TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_patients_users
        FOREIGN KEY (user_id) REFERENCES users(id)
        ON DELETE RESTRICT
);

-- =========================================
-- 7. APPOINTMENTS
-- =========================================
CREATE TABLE IF NOT EXISTS appointments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    patient_id INT NOT NULL,
    doctor_id INT NOT NULL,
    appointment_date DATE NOT NULL,
    appointment_time TIME NOT NULL,
    reason TEXT,
    status ENUM(
        'pending',
        'confirmed',
        'completed',
        'cancelled'
    ) DEFAULT 'pending',
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_appointments_patients
        FOREIGN KEY (patient_id) REFERENCES patients(id)
        ON DELETE RESTRICT,

    CONSTRAINT fk_appointments_doctors
        FOREIGN KEY (doctor_id) REFERENCES doctors(id)
        ON DELETE RESTRICT,

    INDEX idx_appointment_date (appointment_date),
    INDEX idx_appointment_doctor (doctor_id, appointment_date),
    INDEX idx_appointment_patient (patient_id, appointment_date)
);

-- =========================================
-- 8. MEDICAL RECORDS
-- =========================================
CREATE TABLE IF NOT EXISTS medical_records (
    id INT AUTO_INCREMENT PRIMARY KEY,
    patient_id INT NOT NULL,
    doctor_id INT NOT NULL,
    appointment_id INT UNIQUE,
    diagnosis TEXT NOT NULL,
    symptoms TEXT,
    treatment TEXT,
    notes TEXT,
    record_date DATETIME DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_records_patients
        FOREIGN KEY (patient_id) REFERENCES patients(id)
        ON DELETE RESTRICT,

    CONSTRAINT fk_records_doctors
        FOREIGN KEY (doctor_id) REFERENCES doctors(id)
        ON DELETE RESTRICT,

    CONSTRAINT fk_records_appointments
        FOREIGN KEY (appointment_id) REFERENCES appointments(id)
        ON DELETE SET NULL,

    INDEX idx_records_patient (patient_id, record_date)
);

-- =========================================
-- 9. MEDICINES
-- =========================================
CREATE TABLE IF NOT EXISTS medicines (
    id INT AUTO_INCREMENT PRIMARY KEY,
    medicine_name VARCHAR(150) NOT NULL,
    manufacturer VARCHAR(150),
    category VARCHAR(100),
    batch_number VARCHAR(100),
    expiry_date DATE,
    stock_quantity INT DEFAULT 0,
    unit_price DECIMAL(10,2) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT chk_medicine_stock
        CHECK (stock_quantity >= 0),

    CONSTRAINT chk_medicine_price
        CHECK (unit_price >= 0),

    INDEX idx_medicine_name (medicine_name)
);

-- =========================================
-- 10. PRESCRIPTIONS
-- =========================================
CREATE TABLE IF NOT EXISTS prescriptions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    patient_id INT NOT NULL,
    doctor_id INT NOT NULL,
    appointment_id INT,
    prescription_date DATETIME DEFAULT CURRENT_TIMESTAMP,
    instructions TEXT,

    CONSTRAINT fk_prescriptions_patients
        FOREIGN KEY (patient_id) REFERENCES patients(id)
        ON DELETE RESTRICT,

    CONSTRAINT fk_prescriptions_doctors
        FOREIGN KEY (doctor_id) REFERENCES doctors(id)
        ON DELETE RESTRICT,

    CONSTRAINT fk_prescriptions_appointments
        FOREIGN KEY (appointment_id) REFERENCES appointments(id)
        ON DELETE SET NULL
);

-- =========================================
-- 11. PRESCRIPTION ITEMS
-- =========================================
CREATE TABLE IF NOT EXISTS prescription_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    prescription_id INT NOT NULL,
    medicine_id INT NOT NULL,
    dosage VARCHAR(100),
    frequency VARCHAR(100),
    duration VARCHAR(100),
    quantity INT NOT NULL,
    instructions TEXT,

    CONSTRAINT fk_prescription_items_prescriptions
        FOREIGN KEY (prescription_id) REFERENCES prescriptions(id)
        ON DELETE CASCADE,

    CONSTRAINT fk_prescription_items_medicines
        FOREIGN KEY (medicine_id) REFERENCES medicines(id)
        ON DELETE RESTRICT,

    CONSTRAINT chk_prescription_quantity
        CHECK (quantity > 0)
);

-- =========================================
-- 12. BILLS
-- =========================================
CREATE TABLE IF NOT EXISTS bills (
    id INT AUTO_INCREMENT PRIMARY KEY,
    patient_id INT NOT NULL,
    appointment_id INT,
    bill_number VARCHAR(50) NOT NULL UNIQUE,
    bill_date DATETIME DEFAULT CURRENT_TIMESTAMP,
    subtotal DECIMAL(12,2) DEFAULT 0,
    tax_amount DECIMAL(12,2) DEFAULT 0,
    discount_amount DECIMAL(12,2) DEFAULT 0,
    total_amount DECIMAL(12,2) DEFAULT 0,
    status ENUM(
        'pending',
        'partial',
        'paid',
        'cancelled'
    ) DEFAULT 'pending',

    CONSTRAINT fk_bills_patients
        FOREIGN KEY (patient_id) REFERENCES patients(id)
        ON DELETE RESTRICT,

    CONSTRAINT fk_bills_appointments
        FOREIGN KEY (appointment_id) REFERENCES appointments(id)
        ON DELETE SET NULL,

    CONSTRAINT chk_bill_amounts
        CHECK (
            subtotal >= 0 AND
            tax_amount >= 0 AND
            discount_amount >= 0 AND
            total_amount >= 0
        )
);

-- =========================================
-- 13. BILL ITEMS
-- =========================================
CREATE TABLE IF NOT EXISTS bill_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    bill_id INT NOT NULL,
    item_description VARCHAR(255) NOT NULL,
    item_type ENUM(
        'consultation',
        'medicine',
        'room',
        'procedure',
        'other'
    ) DEFAULT 'other',
    quantity INT DEFAULT 1,
    unit_price DECIMAL(10,2) NOT NULL,
    total_price DECIMAL(12,2) NOT NULL,

    CONSTRAINT fk_bill_items_bills
        FOREIGN KEY (bill_id) REFERENCES bills(id)
        ON DELETE CASCADE,

    CONSTRAINT chk_bill_item_values
        CHECK (
            quantity > 0 AND
            unit_price >= 0 AND
            total_price >= 0
        )
);

-- =========================================
-- 14. PAYMENTS
-- =========================================
CREATE TABLE IF NOT EXISTS payments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    bill_id INT NOT NULL,
    amount DECIMAL(12,2) NOT NULL,
    payment_method ENUM(
        'cash',
        'card',
        'upi',
        'online',
        'insurance'
    ) NOT NULL,
    transaction_reference VARCHAR(150),
    payment_status ENUM(
        'pending',
        'completed',
        'failed',
        'refunded'
    ) DEFAULT 'pending',
    payment_date DATETIME DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_payments_bills
        FOREIGN KEY (bill_id) REFERENCES bills(id)
        ON DELETE RESTRICT,

    CONSTRAINT chk_payment_amount
        CHECK (amount > 0),

    INDEX idx_payment_bill (bill_id)
);

-- =========================================
-- 15. ROOMS
-- =========================================
CREATE TABLE IF NOT EXISTS rooms (
    id INT AUTO_INCREMENT PRIMARY KEY,
    room_number VARCHAR(30) NOT NULL UNIQUE,
    room_type ENUM(
        'general',
        'private',
        'icu',
        'emergency',
        'operation'
    ) NOT NULL,
    floor_number INT,
    daily_charge DECIMAL(10,2) DEFAULT 0,
    status ENUM(
        'available',
        'occupied',
        'maintenance'
    ) DEFAULT 'available',

    CONSTRAINT chk_room_charge
        CHECK (daily_charge >= 0)
);

-- =========================================
-- 16. ADMISSIONS
-- =========================================
CREATE TABLE IF NOT EXISTS admissions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    patient_id INT NOT NULL,
    room_id INT NOT NULL,
    admitted_on DATETIME DEFAULT CURRENT_TIMESTAMP,
    discharged_on DATETIME,
    admission_reason TEXT,
    status ENUM(
        'admitted',
        'discharged',
        'cancelled'
    ) DEFAULT 'admitted',

    CONSTRAINT fk_admissions_patients
        FOREIGN KEY (patient_id) REFERENCES patients(id)
        ON DELETE RESTRICT,

    CONSTRAINT fk_admissions_rooms
        FOREIGN KEY (room_id) REFERENCES rooms(id)
        ON DELETE RESTRICT,

    CONSTRAINT chk_admission_dates
        CHECK (
            discharged_on IS NULL OR
            discharged_on >= admitted_on
        ),

    INDEX idx_admission_patient (patient_id),
    INDEX idx_admission_room (room_id)
);

-- =========================================
-- 17. AUDIT LOGS
-- =========================================
CREATE TABLE IF NOT EXISTS audit_logs (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id INT,
    action VARCHAR(100) NOT NULL,
    entity_name VARCHAR(100),
    entity_id INT,
    description TEXT,
    ip_address VARCHAR(45),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_audit_users
        FOREIGN KEY (user_id) REFERENCES users(id)
        ON DELETE SET NULL,

    INDEX idx_audit_user (user_id),
    INDEX idx_audit_created (created_at)
);

-- =========================================
-- 18. NOTIFICATIONS
-- =========================================
CREATE TABLE IF NOT EXISTS notifications (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    title VARCHAR(150) NOT NULL,
    message TEXT NOT NULL,
    notification_type VARCHAR(50),
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_notifications_users
        FOREIGN KEY (user_id) REFERENCES users(id)
        ON DELETE CASCADE,

    INDEX idx_notifications_user (user_id, is_read)
);

-- =========================================
-- INITIAL ROLE DATA
-- =========================================
INSERT INTO roles (role_name, description)
VALUES
('admin', 'Hospital Administrator'),
('doctor', 'Hospital Doctor'),
('patient', 'Hospital Patient')
ON DUPLICATE KEY UPDATE
description = VALUES(description);

-- =========================================
-- SCHEMA COMPLETE
-- =========================================
