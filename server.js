require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const multer = require('multer');
const jwt = require('jsonwebtoken');
const fs = require('fs');
const validator = require('validator');
const rateLimit = require('express-rate-limit');

const app = express();

// ============ ENVIRONMENT VARIABLES ============
const JWT_SECRET = process.env.JWT_SECRET || 'change-me-in-production-with-strong-secret';
const NODE_ENV = process.env.NODE_ENV || 'development';
const PORT = process.env.PORT || 5000;
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
const ALLOWED_FILE_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/jpg'];

// ============ MIDDLEWARE ============
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));
app.use(express.static('.'));
app.use('/uploads', express.static('uploads'));

// ============ RATE LIMITING ============
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100,
    message: 'Too many requests, please try again later.'
});

const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 5,
    skipSuccessfulRequests: true
});

app.use('/api/', limiter);
app.use('/api/hospital-login', loginLimiter);
app.use('/api/hospital-register', loginLimiter);
app.use('/api/patient-access-login', loginLimiter);

// ============ CREATE FOLDERS ============
if (!fs.existsSync('uploads')) fs.mkdirSync('uploads');
if (!fs.existsSync('data')) fs.mkdirSync('data');

// ============ FILE UPLOAD CONFIGURATION ============
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'uploads/');
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        const ext = path.extname(file.originalname);
        const name = path.basename(file.originalname, ext);
        cb(null, `${name}-${uniqueSuffix}${ext}`);
    }
});

const fileFilter = (req, file, cb) => {
    if (!ALLOWED_FILE_TYPES.includes(file.mimetype)) {
        cb(new Error('Invalid file type. Only PDF and images are allowed.'));
        return;
    }
    cb(null, true);
};

const upload = multer({
    storage,
    limits: { fileSize: MAX_FILE_SIZE },
    fileFilter
});

// ============ MULTER ERROR HANDLING ============
const handleMulterError = (err, req, res, next) => {
    if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
            return res.status(400).json({ success: false, message: 'File size exceeds 10MB limit' });
        }
        return res.status(400).json({ success: false, message: `Upload error: ${err.message}` });
    } else if (err) {
        return res.status(400).json({ success: false, message: err.message });
    }
    next();
};

// ============ JSON STORAGE ============
const PATIENTS_FILE = 'data/patients.json';
const HOSPITALS_FILE = 'data/hospitals.json';
const ADMISSIONS_FILE = 'data/admissions.json';

// ============ VALIDATION HELPERS ============
function validateEmail(email) {
    return validator.isEmail(email);
}

function validatePhoneNumber(phone) {
    return /^[\d\s\-\+\(\)]{10,}$/.test(phone);
}

function sanitizeInput(input) {
    return validator.escape(String(input || ''));
}

// ============ INITIALIZE DEFAULT DATA ============
function initializeDefaultData() {
    if (!fs.existsSync(HOSPITALS_FILE)) {
        const hospitals = {
            'AIIMS_DEL': {
                hospitalCode: 'AIIMS_DEL',
                hospitalName: 'AIIMS Delhi',
                adminEmail: 'admin@aiims-delhi.in',
                address: 'Ansari Nagar, New Delhi',
                phone: '+91-11-26588500',
                state: 'Delhi',
                city: 'New Delhi',
                registeredAt: new Date().toISOString(),
                totalPatients: 5,
                totalAdmissions: 8
            },
            'MAX_MUM': {
                hospitalCode: 'MAX_MUM',
                hospitalName: 'Max Healthcare Mumbai',
                adminEmail: 'admin@maxhealth-mumbai.in',
                address: 'Bandra, Mumbai',
                phone: '+91-22-66529999',
                state: 'Maharashtra',
                city: 'Mumbai',
                registeredAt: new Date().toISOString(),
                totalPatients: 4,
                totalAdmissions: 6
            },
            'FORTIS_BLR': {
                hospitalCode: 'FORTIS_BLR',
                hospitalName: 'Fortis Hospital Bangalore',
                adminEmail: 'admin@fortis-bangalore.in',
                address: 'Koramangala, Bangalore',
                phone: '+91-80-66801234',
                state: 'Karnataka',
                city: 'Bangalore',
                registeredAt: new Date().toISOString(),
                totalPatients: 3,
                totalAdmissions: 5
            },
            'APOLLO_CHN': {
                hospitalCode: 'APOLLO_CHN',
                hospitalName: 'Apollo Hospital Chennai',
                adminEmail: 'admin@apollo-chennai.in',
                address: 'Greams Road, Chennai',
                phone: '+91-44-28298888',
                state: 'Tamil Nadu',
                city: 'Chennai',
                registeredAt: new Date().toISOString(),
                totalPatients: 6,
                totalAdmissions: 9
            }
        };
        fs.writeFileSync(HOSPITALS_FILE, JSON.stringify(hospitals, null, 2));
    }

    if (!fs.existsSync(PATIENTS_FILE)) {
        const patients = {
            'fingerprint_001': {
                fingerprintCode: 'fingerprint_001',
                name: 'Rajesh Kumar',
                age: 45,
                phone: '+91-9876543210',
                bloodGroup: 'O+',
                allergies: ['Penicillin', 'Aspirin'],
                medicalConditions: ['Hypertension', 'Diabetes'],
                medications: ['Metformin', 'Lisinopril'],
                medicalDocuments: [
                    {
                        filename: 'diabetes-report-2025.pdf',
                        uploadDate: '2025-02-14T10:30:00.000Z',
                        fileUrl: '/uploads/diabetes-report-2025.pdf'
                    },
                    {
                        filename: 'ecg-report-2025.pdf',
                        uploadDate: '2025-02-14T10:30:00.000Z',
                        fileUrl: '/uploads/ecg-report-2025.pdf'
                    },
                    {
                        filename: 'blood-test-results.pdf',
                        uploadDate: '2025-02-14T10:30:00.000Z',
                        fileUrl: '/uploads/blood-test-results.pdf'
                    }
                ],
                createdAt: '2024-12-14T10:30:00.000Z',
                admissionHistory: [
                    {
                        hospitalCode: 'AIIMS_DEL',
                        reasonForVisit: 'Routine Checkup',
                        admissionDate: '2024-12-24T10:30:00.000Z'
                    },
                    {
                        hospitalCode: 'MAX_MUM',
                        reasonForVisit: 'Blood Pressure Management',
                        admissionDate: '2025-01-13T10:30:00.000Z'
                    },
                    {
                        hospitalCode: 'FORTIS_BLR',
                        reasonForVisit: 'Diabetes Management Follow-up',
                        admissionDate: '2025-02-10T10:30:00.000Z'
                    }
                ]
            },
            'fingerprint_002': {
                fingerprintCode: 'fingerprint_002',
                name: 'Priya Singh',
                age: 32,
                phone: '+91-9876543211',
                bloodGroup: 'A+',
                allergies: ['Latex', 'Sulfa'],
                medicalConditions: ['Asthma'],
                medications: ['Salbutamol', 'Fluticasone'],
                medicalDocuments: [
                    {
                        filename: 'chest-xray-2025.pdf',
                        uploadDate: '2025-01-28T10:30:00.000Z',
                        fileUrl: '/uploads/chest-xray-2025.pdf'
                    },
                    {
                        filename: 'spirometry-test.pdf',
                        uploadDate: '2025-01-28T10:30:00.000Z',
                        fileUrl: '/uploads/spirometry-test.pdf'
                    }
                ],
                createdAt: '2024-10-14T10:30:00.000Z',
                admissionHistory: [
                    {
                        hospitalCode: 'FORTIS_BLR',
                        reasonForVisit: 'Asthma Management',
                        admissionDate: '2025-01-28T10:30:00.000Z'
                    }
                ]
            },
            'fingerprint_003': {
                fingerprintCode: 'fingerprint_003',
                name: 'Amit Patel',
                age: 28,
                phone: '+91-9876543212',
                bloodGroup: 'B+',
                allergies: [],
                medicalConditions: [],
                medications: [],
                medicalDocuments: [
                    {
                        filename: 'ct-scan-head.pdf',
                        uploadDate: '2025-02-23T10:30:00.000Z',
                        fileUrl: '/uploads/ct-scan-head.pdf'
                    },
                    {
                        filename: 'mri-brain.pdf',
                        uploadDate: '2025-02-24T10:30:00.000Z',
                        fileUrl: '/uploads/mri-brain.pdf'
                    }
                ],
                createdAt: '2025-01-28T10:30:00.000Z',
                admissionHistory: [
                    {
                        hospitalCode: 'APOLLO_CHN',
                        reasonForVisit: 'Accident - Head Injury',
                        admissionDate: '2025-02-23T10:30:00.000Z'
                    }
                ]
            },
            'fingerprint_004': {
                fingerprintCode: 'fingerprint_004',
                name: 'Deepika Sharma',
                age: 55,
                phone: '+91-9876543213',
                bloodGroup: 'AB+',
                allergies: ['Ibuprofen'],
                medicalConditions: ['Arthritis', 'Thyroid'],
                medications: ['Levothyroxine', 'Diclofenac'],
                medicalDocuments: [
                    {
                        filename: 'thyroid-ultrasound.pdf',
                        uploadDate: '2025-02-27T10:30:00.000Z',
                        fileUrl: '/uploads/thyroid-ultrasound.pdf'
                    },
                    {
                        filename: 'joint-xray.pdf',
                        uploadDate: '2025-02-27T10:30:00.000Z',
                        fileUrl: '/uploads/joint-xray.pdf'
                    },
                    {
                        filename: 'tsh-test.pdf',
                        uploadDate: '2025-02-27T10:30:00.000Z',
                        fileUrl: '/uploads/tsh-test.pdf'
                    }
                ],
                createdAt: '2024-08-14T10:30:00.000Z',
                admissionHistory: [
                    {
                        hospitalCode: 'AIIMS_DEL',
                        reasonForVisit: 'Joint Pain Management',
                        admissionDate: '2026-02-27T10:30:00.000Z'
                    },
                    {
                        hospitalCode: 'MAX_MUM',
                        reasonForVisit: 'Thyroid Checkup',
                        admissionDate: '2025-12-14T10:30:00.000Z'
                    }
                ]
            },
            'fingerprint_005': {
                fingerprintCode: 'fingerprint_005',
                name: 'Vikram Reddy',
                age: 38,
                phone: '+91-9876543214',
                bloodGroup: 'O-',
                allergies: ['Egg'],
                medicalConditions: ['High Cholesterol'],
                medications: ['Atorvastatin'],
                medicalDocuments: [
                    {
                        filename: 'lipid-profile-2025.pdf',
                        uploadDate: '2026-03-04T10:30:00.000Z',
                        fileUrl: '/uploads/lipid-profile-2025.pdf'
                    },
                    {
                        filename: 'ecg-cardiac.pdf',
                        uploadDate: '2026-03-04T10:30:00.000Z',
                        fileUrl: '/uploads/ecg-cardiac.pdf'
                    }
                ],
                createdAt: '2024-09-14T10:30:00.000Z',
                admissionHistory: [
                    {
                        hospitalCode: 'FORTIS_BLR',
                        reasonForVisit: 'Cardiac Checkup',
                        admissionDate: '2026-03-04T10:30:00.000Z'
                    }
                ]
            }
        };
        fs.writeFileSync(PATIENTS_FILE, JSON.stringify(patients, null, 2));
    }

    if (!fs.existsSync(ADMISSIONS_FILE)) {
        const admissions = [
            {
                admissionId: 'ADM-20250224001',
                fingerprintCode: 'fingerprint_001',
                patientName: 'Rajesh Kumar',
                hospitalCode: 'AIIMS_DEL',
                admissionDate: '2024-12-24T10:30:00.000Z',
                reasonForVisit: 'Routine Checkup',
                admissionNotes: 'BP: 145/92, Blood glucose: 156 mg/dL. Patient reports feeling well. Vitals stable.',
                medicalDocuments: [
                    {
                        filename: 'diabetes-report-2025.pdf',
                        type: 'medical',
                        fileUrl: '/uploads/diabetes-report-2025.pdf'
                    }
                ],
                prescriptions: [
                    {
                        filename: 'prescription-diabetes.pdf',
                        type: 'prescription',
                        fileUrl: '/uploads/prescription-diabetes.pdf'
                    }
                ],
                status: 'discharged',
                dischargeDate: '2024-12-26T14:30:00.000Z',
                dischargeNotes: 'Patient stable. Continue current medications. Follow-up in 1 month. Advised to maintain diet and exercise.',
                updateHistory: [
                    {
                        timestamp: '2024-12-24T12:00:00.000Z',
                        notes: 'Initial vitals recorded. Patient counseled on diabetes management.'
                    },
                    {
                        timestamp: '2024-12-25T09:00:00.000Z',
                        notes: 'Blood test completed. Results normal. Ready for discharge.'
                    }
                ]
            },
            {
                admissionId: 'ADM-20250113001',
                fingerprintCode: 'fingerprint_001',
                patientName: 'Rajesh Kumar',
                hospitalCode: 'MAX_MUM',
                admissionDate: '2025-01-13T10:30:00.000Z',
                reasonForVisit: 'Blood Pressure Management',
                admissionNotes: 'BP elevated to 162/98. Patient complains of mild headache. Medication adjusted.',
                medicalDocuments: [
                    {
                        filename: 'ecg-report-2025.pdf',
                        type: 'medical',
                        fileUrl: '/uploads/ecg-report-2025.pdf'
                    }
                ],
                prescriptions: [
                    {
                        filename: 'prescription-bp.pdf',
                        type: 'prescription',
                        fileUrl: '/uploads/prescription-bp.pdf'
                    }
                ],
                status: 'discharged',
                dischargeDate: '2025-01-15T15:00:00.000Z',
                dischargeNotes: 'BP normalized to 138/88. New antihypertensive prescribed. Follow-up with cardiologist in 2 weeks.',
                updateHistory: [
                    {
                        timestamp: '2025-01-13T14:00:00.000Z',
                        notes: 'ECG done - normal. Medication increased.'
                    },
                    {
                        timestamp: '2025-01-14T10:00:00.000Z',
                        notes: 'BP improved to 142/90. Patient feels better.'
                    }
                ]
            },
            {
                admissionId: 'ADM-20250210001',
                fingerprintCode: 'fingerprint_001',
                patientName: 'Rajesh Kumar',
                hospitalCode: 'FORTIS_BLR',
                admissionDate: '2025-02-10T10:30:00.000Z',
                reasonForVisit: 'Diabetes Management Follow-up',
                admissionNotes: 'HbA1c: 7.2%. Good glycemic control. Patient reports compliance with diet and medication.',
                medicalDocuments: [
                    {
                        filename: 'blood-test-results.pdf',
                        type: 'medical',
                        fileUrl: '/uploads/blood-test-results.pdf'
                    }
                ],
                prescriptions: [],
                status: 'discharged',
                dischargeDate: '2025-02-12T16:00:00.000Z',
                dischargeNotes: 'Diabetes well controlled. Continue current regimen. Next checkup in 3 months.',
                updateHistory: [
                    {
                        timestamp: '2025-02-10T11:00:00.000Z',
                        notes: 'Lab tests collected for diabetes panel.'
                    },
                    {
                        timestamp: '2025-02-11T09:00:00.000Z',
                        notes: 'Results reviewed. HbA1c within target range.'
                    }
                ]
            },
            {
                admissionId: 'ADM-20250128001',
                fingerprintCode: 'fingerprint_002',
                patientName: 'Priya Singh',
                hospitalCode: 'FORTIS_BLR',
                admissionDate: '2025-01-28T10:30:00.000Z',
                reasonForVisit: 'Asthma Management',
                admissionNotes: 'Acute asthma exacerbation. SpO2: 92%. Nebulization given. Patient in mild respiratory distress.',
                medicalDocuments: [
                    {
                        filename: 'chest-xray-2025.pdf',
                        type: 'medical',
                        fileUrl: '/uploads/chest-xray-2025.pdf'
                    },
                    {
                        filename: 'spirometry-test.pdf',
                        type: 'medical',
                        fileUrl: '/uploads/spirometry-test.pdf'
                    }
                ],
                prescriptions: [
                    {
                        filename: 'prescription-asthma.pdf',
                        type: 'prescription',
                        fileUrl: '/uploads/prescription-asthma.pdf'
                    }
                ],
                status: 'discharged',
                dischargeDate: '2025-01-30T14:00:00.000Z',
                dischargeNotes: 'Asthma attack controlled. SpO2 normalized to 98%. Prescribed inhalers and steroid course. Advised to avoid triggers.',
                updateHistory: [
                    {
                        timestamp: '2025-01-28T12:00:00.000Z',
                        notes: 'Multiple nebulization sessions done. Patient improving.'
                    },
                    {
                        timestamp: '2025-01-29T08:00:00.000Z',
                        notes: 'Chest X-ray normal. Spirometry shows improvement.'
                    }
                ]
            },
            {
                admissionId: 'ADM-20250223001',
                fingerprintCode: 'fingerprint_003',
                patientName: 'Amit Patel',
                hospitalCode: 'APOLLO_CHN',
                admissionDate: '2025-02-23T10:30:00.000Z',
                reasonForVisit: 'Accident - Head Injury',
                admissionNotes: 'Motor accident victim. GCS: 14/15. CT scan shows mild cerebral edema. Admitted to ICU for observation.',
                medicalDocuments: [
                    {
                        filename: 'ct-scan-head.pdf',
                        type: 'medical',
                        fileUrl: '/uploads/ct-scan-head.pdf'
                    },
                    {
                        filename: 'mri-brain.pdf',
                        type: 'medical',
                        fileUrl: '/uploads/mri-brain.pdf'
                    }
                ],
                prescriptions: [
                    {
                        filename: 'prescription-trauma.pdf',
                        type: 'prescription',
                        fileUrl: '/uploads/prescription-trauma.pdf'
                    }
                ],
                status: 'active',
                updateHistory: [
                    {
                        timestamp: '2025-02-23T15:00:00.000Z',
                        notes: 'Patient stable. ICU admission completed. Neuro checks every 2 hours.'
                    },
                    {
                        timestamp: '2025-02-24T09:00:00.000Z',
                        notes: 'MRI brain done - confirms mild edema. No surgery needed. Conservative management.'
                    },
                    {
                        timestamp: '2025-02-25T08:00:00.000Z',
                        notes: 'Patient recovering well. GCS improved to 15/15. Ready for ICU discharge soon.'
                    }
                ]
            },
            {
                admissionId: 'ADM-20250227001',
                fingerprintCode: 'fingerprint_004',
                patientName: 'Deepika Sharma',
                hospitalCode: 'AIIMS_DEL',
                admissionDate: '2026-02-27T10:30:00.000Z',
                reasonForVisit: 'Joint Pain Management',
                admissionNotes: 'Severe knee pain. X-ray shows osteoarthritis grade 3. Patient on pain management. Physiotherapy started.',
                medicalDocuments: [
                    {
                        filename: 'joint-xray.pdf',
                        type: 'medical',
                        fileUrl: '/uploads/joint-xray.pdf'
                    }
                ],
                prescriptions: [
                    {
                        filename: 'prescription-arthritis.pdf',
                        type: 'prescription',
                        fileUrl: '/uploads/prescription-arthritis.pdf'
                    }
                ],
                status: 'discharged',
                dischargeDate: '2026-03-02T14:00:00.000Z',
                dischargeNotes: 'Pain reduced significantly. Prescribed pain management and physiotherapy plan. Advised weight management.',
                updateHistory: [
                    {
                        timestamp: '2026-02-27T12:00:00.000Z',
                        notes: 'Physiotherapy session 1 completed.'
                    },
                    {
                        timestamp: '2026-02-28T10:00:00.000Z',
                        notes: 'Patient improving. Range of motion increased.'
                    }
                ]
            },
            {
                admissionId: 'ADM-20251214001',
                fingerprintCode: 'fingerprint_004',
                patientName: 'Deepika Sharma',
                hospitalCode: 'MAX_MUM',
                admissionDate: '2025-12-14T10:30:00.000Z',
                reasonForVisit: 'Thyroid Checkup',
                admissionNotes: 'Routine thyroid checkup. TSH: 2.1 mIU/L (normal). Patient reports well.',
                medicalDocuments: [
                    {
                        filename: 'thyroid-ultrasound.pdf',
                        type: 'medical',
                        fileUrl: '/uploads/thyroid-ultrasound.pdf'
                    },
                    {
                        filename: 'tsh-test.pdf',
                        type: 'medical',
                        fileUrl: '/uploads/tsh-test.pdf'
                    }
                ],
                prescriptions: [],
                status: 'discharged',
                dischargeDate: '2025-12-15T15:00:00.000Z',
                dischargeNotes: 'Thyroid function normal. Continue current levothyroxine dose. Next follow-up in 6 months.',
                updateHistory: [
                    {
                        timestamp: '2025-12-14T11:00:00.000Z',
                        notes: 'Thyroid ultrasound: normal with no nodules.'
                    }
                ]
            },
            {
                admissionId: 'ADM-20260304001',
                fingerprintCode: 'fingerprint_005',
                patientName: 'Vikram Reddy',
                hospitalCode: 'FORTIS_BLR',
                admissionDate: '2026-03-04T10:30:00.000Z',
                reasonForVisit: 'Cardiac Checkup',
                admissionNotes: 'Annual cardiac screening. ECG normal. Lipid profile: Total cholesterol 198 mg/dL, LDL 118 mg/dL.',
                medicalDocuments: [
                    {
                        filename: 'lipid-profile-2025.pdf',
                        type: 'medical',
                        fileUrl: '/uploads/lipid-profile-2025.pdf'
                    },
                    {
                        filename: 'ecg-cardiac.pdf',
                        type: 'medical',
                        fileUrl: '/uploads/ecg-cardiac.pdf'
                    }
                ],
                prescriptions: [
                    {
                        filename: 'prescription-cholesterol.pdf',
                        type: 'prescription',
                        fileUrl: '/uploads/prescription-cholesterol.pdf'
                    }
                ],
                status: 'active',
                updateHistory: [
                    {
                        timestamp: '2026-03-04T11:00:00.000Z',
                        notes: 'ECG completed - normal sinus rhythm. Cholesterol well controlled.'
                    },
                    {
                        timestamp: '2026-03-04T14:00:00.000Z',
                        notes: 'Treadmill stress test scheduled. Continue current atorvastatin.'
                    }
                ]
            }
        ];
        fs.writeFileSync(ADMISSIONS_FILE, JSON.stringify(admissions, null, 2));
    }
}

initializeDefaultData();

// ============ FILE OPERATIONS ============
function loadPatients() {
    try {
        if (fs.existsSync(PATIENTS_FILE)) {
            return JSON.parse(fs.readFileSync(PATIENTS_FILE, 'utf8'));
        }
    } catch (err) {
        console.error('Error loading patients:', err.message);
    }
    return {};
}

function savePatients(data) {
    try {
        fs.writeFileSync(PATIENTS_FILE, JSON.stringify(data, null, 2));
    } catch (err) {
        console.error('Error saving patients:', err.message);
        throw new Error('Failed to save patient data');
    }
}

function loadHospitals() {
    try {
        if (fs.existsSync(HOSPITALS_FILE)) {
            return JSON.parse(fs.readFileSync(HOSPITALS_FILE, 'utf8'));
        }
    } catch (err) {
        console.error('Error loading hospitals:', err.message);
    }
    return {};
}

function saveHospitals(data) {
    try {
        fs.writeFileSync(HOSPITALS_FILE, JSON.stringify(data, null, 2));
    } catch (err) {
        console.error('Error saving hospitals:', err.message);
        throw new Error('Failed to save hospital data');
    }
}

function loadAdmissions() {
    try {
        if (fs.existsSync(ADMISSIONS_FILE)) {
            return JSON.parse(fs.readFileSync(ADMISSIONS_FILE, 'utf8'));
        }
    } catch (err) {
        console.error('Error loading admissions:', err.message);
    }
    return [];
}

function saveAdmissions(data) {
    try {
        fs.writeFileSync(ADMISSIONS_FILE, JSON.stringify(data, null, 2));
    } catch (err) {
        console.error('Error saving admissions:', err.message);
        throw new Error('Failed to save admission data');
    }
}

// ============ JWT TOKEN GENERATION ============
function generateToken(payload, expiresIn = '365d') {
    try {
        return jwt.sign(payload, JWT_SECRET, { expiresIn });
    } catch (err) {
        console.error('Token generation error:', err.message);
        throw new Error('Failed to generate token');
    }
}

// ============ MIDDLEWARE: VERIFY TOKEN ============
function verifyToken(req, res, next) {
    const token = req.headers.authorization?.split(' ')[1];

    if (!token) {
        return res.status(401).json({ success: false, message: 'No token provided' });
    }

    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        req.user = decoded;
        next();
    } catch (err) {
        return res.status(403).json({ success: false, message: 'Invalid or expired token' });
    }
}

// ============ HOSPITAL REGISTRATION ============
app.post('/api/hospital-register', (req, res) => {
    try {
        const { hospitalName, hospitalCode, adminEmail, address, phone, state, city } = req.body;

        if (!hospitalName || !hospitalCode || !adminEmail || !address || !phone || !state || !city) {
            return res.status(400).json({ success: false, message: 'All fields are required' });
        }

        if (!validateEmail(adminEmail)) {
            return res.status(400).json({ success: false, message: 'Invalid email format' });
        }

        if (!validatePhoneNumber(phone)) {
            return res.status(400).json({ success: false, message: 'Invalid phone number' });
        }

        const hospitals = loadHospitals();

        if (hospitals[hospitalCode]) {
            return res.status(400).json({ success: false, message: 'Hospital Code already exists!' });
        }

        const token = generateToken({ hospitalCode, email: adminEmail }, '365d');

        const newHospital = {
            hospitalCode: sanitizeInput(hospitalCode),
            hospitalName: sanitizeInput(hospitalName),
            adminEmail: sanitizeInput(adminEmail),
            address: sanitizeInput(address),
            phone: sanitizeInput(phone),
            state: sanitizeInput(state),
            city: sanitizeInput(city),
            sessionToken: token,
            registeredAt: new Date().toISOString(),
            totalPatients: 0,
            totalAdmissions: 0
        };

        hospitals[hospitalCode] = newHospital;
        saveHospitals(hospitals);

        res.status(201).json({
            success: true,
            message: 'Hospital registered successfully',
            sessionToken: token,
            hospital: {
                hospitalCode: newHospital.hospitalCode,
                hospitalName: newHospital.hospitalName,
                state: newHospital.state,
                city: newHospital.city
            }
        });
    } catch (err) {
        console.error('Registration error:', err.message);
        res.status(500).json({ success: false, message: 'Registration failed: ' + err.message });
    }
});

// ============ HOSPITAL LOGIN ============
app.post('/api/hospital-login', (req, res) => {
    try {
        const { hospitalCode, adminEmail } = req.body;

        if (!hospitalCode || !adminEmail) {
            return res.status(400).json({ success: false, message: 'Hospital Code and Email are required' });
        }

        if (!validateEmail(adminEmail)) {
            return res.status(400).json({ success: false, message: 'Invalid email format' });
        }

        const hospitals = loadHospitals();
        const hospital = hospitals[hospitalCode];

        if (!hospital) {
            return res.status(404).json({ success: false, message: 'Hospital not found!' });
        }

        if (hospital.adminEmail !== adminEmail) {
            return res.status(401).json({ success: false, message: 'Invalid email!' });
        }

        const token = generateToken({ hospitalCode, email: adminEmail }, '24h');

        hospital.sessionToken = token;
        hospital.lastLogin = new Date().toISOString();
        saveHospitals(hospitals);

        res.json({
            success: true,
            message: 'Welcome to hospital',
            sessionToken: token,
            hospital: {
                hospitalCode: hospital.hospitalCode,
                hospitalName: hospital.hospitalName,
                state: hospital.state,
                city: hospital.city
            }
        });
    } catch (err) {
        console.error('Login error:', err.message);
        res.status(500).json({ success: false, message: 'Login failed: ' + err.message });
    }
});

// ============ PATIENT ACCESS LOGIN ============
app.post('/api/patient-access-login', (req, res) => {
    try {
        const { fingerprintCode } = req.body;

        if (!fingerprintCode) {
            return res.status(400).json({ success: false, message: 'Fingerprint code is required' });
        }

        const patients = loadPatients();
        const patient = patients[fingerprintCode];

        if (!patient) {
            return res.status(404).json({ success: false, message: 'Patient biometric not found in system!' });
        }

        const token = generateToken({ fingerprintCode }, '8h');

        res.json({
            success: true,
            message: 'Welcome, ' + patient.name,
            sessionToken: token,
            patient: {
                fingerprintCode: patient.fingerprintCode,
                name: patient.name
            }
        });
    } catch (err) {
        console.error('Patient login error:', err.message);
        res.status(500).json({ success: false, message: 'Access denied: ' + err.message });
    }
});

// ============ ADMIT NEW PATIENT ============
app.post('/api/admit-patient', upload.fields([
    { name: 'medicalDocuments', maxCount: 5 },
    { name: 'prescriptions', maxCount: 5 }
]), handleMulterError, (req, res) => {
    try {
        const {
            fingerprintCode,
            name,
            age,
            phone,
            bloodGroup,
            allergies,
            medicalConditions,
            medications,
            reasonForVisit,
            hospitalCode,
            admissionNotes
        } = req.body;

        if (!fingerprintCode || !name || !age || !bloodGroup || !reasonForVisit || !hospitalCode || !admissionNotes) {
            return res.status(400).json({ success: false, message: 'Required fields missing' });
        }

        if (!validatePhoneNumber(phone)) {
            return res.status(400).json({ success: false, message: 'Invalid phone number' });
        }

        if (isNaN(age) || age < 0 || age > 150) {
            return res.status(400).json({ success: false, message: 'Invalid age' });
        }

        const patients = loadPatients();
        const admissions = loadAdmissions();

        let patient = patients[fingerprintCode];

        if (!patient) {
            const medicalDocs = req.files?.medicalDocuments ? req.files.medicalDocuments.map(f => ({
                filename: f.filename,
                uploadDate: new Date().toISOString(),
                fileUrl: '/uploads/' + f.filename
            })) : [];

            patient = {
                fingerprintCode: sanitizeInput(fingerprintCode),
                name: sanitizeInput(name),
                age: parseInt(age),
                phone: sanitizeInput(phone),
                bloodGroup: sanitizeInput(bloodGroup),
                allergies: allergies ? allergies.split(',').map(a => sanitizeInput(a.trim())) : [],
                medicalConditions: medicalConditions ? medicalConditions.split(',').map(c => sanitizeInput(c.trim())) : [],
                medications: medications ? medications.split(',').map(m => sanitizeInput(m.trim())) : [],
                medicalDocuments: medicalDocs,
                createdAt: new Date().toISOString(),
                admissionHistory: []
            };

            patients[fingerprintCode] = patient;
        } else {
            if (allergies) patient.allergies = allergies.split(',').map(a => sanitizeInput(a.trim()));
            if (medicalConditions) patient.medicalConditions = medicalConditions.split(',').map(c => sanitizeInput(c.trim()));
            if (medications) patient.medications = medications.split(',').map(m => sanitizeInput(m.trim()));
        }

        const admissionId = 'ADM-' + Date.now() + '-' + Math.random().toString(36).substring(2, 9);

        const admission = {
            admissionId,
            fingerprintCode: sanitizeInput(fingerprintCode),
            patientName: sanitizeInput(name),
            hospitalCode: sanitizeInput(hospitalCode),
            admissionDate: new Date().toISOString(),
            reasonForVisit: sanitizeInput(reasonForVisit),
            admissionNotes: sanitizeInput(admissionNotes),
            medicalDocuments: req.files?.medicalDocuments ? req.files.medicalDocuments.map(f => ({
                filename: f.filename,
                type: 'medical',
                fileUrl: '/uploads/' + f.filename
            })) : [],
            prescriptions: req.files?.prescriptions ? req.files.prescriptions.map(f => ({
                filename: f.filename,
                type: 'prescription',
                fileUrl: '/uploads/' + f.filename
            })) : [],
            status: 'active',
            updateHistory: []
        };

        patient.admissionHistory.push({
            hospitalCode: sanitizeInput(hospitalCode),
            reasonForVisit: sanitizeInput(reasonForVisit),
            admissionDate: new Date().toISOString()
        });

        savePatients(patients);
        admissions.push(admission);
        saveAdmissions(admissions);

        res.status(201).json({
            success: true,
            message: 'Patient admitted successfully',
            admissionId: admission.admissionId,
            patient: {
                fingerprintCode: patient.fingerprintCode,
                name: patient.name,
                bloodGroup: patient.bloodGroup
            }
        });
    } catch (err) {
        console.error('Admission error:', err.message);
        res.status(500).json({ success: false, message: 'Admission failed: ' + err.message });
    }
});

// ============ SEARCH PATIENT BY BIOMETRIC ============
app.post('/api/search-patient', (req, res) => {
    try {
        const { fingerprintCode } = req.body;

        if (!fingerprintCode) {
            return res.status(400).json({ success: false, message: 'Fingerprint code is required' });
        }

        const patients = loadPatients();
        const patient = patients[fingerprintCode];

        if (!patient) {
            return res.status(404).json({ success: false, message: 'No patient found with this biometric!' });
        }

        const admissions = loadAdmissions()
            .filter(a => a.fingerprintCode === fingerprintCode)
            .sort((a, b) => new Date(b.admissionDate) - new Date(a.admissionDate));

        res.json({
            success: true,
            message: 'Patient record found',
            patient: {
                fingerprintCode: patient.fingerprintCode,
                name: patient.name,
                age: patient.age,
                phone: patient.phone,
                bloodGroup: patient.bloodGroup,
                allergies: patient.allergies,
                medicalConditions: patient.medicalConditions,
                medications: patient.medications,
                medicalDocuments: patient.medicalDocuments,
                createdAt: patient.createdAt,
                admissionHistory: patient.admissionHistory
            },
            recentAdmissions: admissions.slice(0, 10)
        });
    } catch (err) {
        console.error('Search error:', err.message);
        res.status(500).json({ success: false, message: 'Search failed: ' + err.message });
    }
});

// ============ GET ALL HOSPITALS ============
app.get('/api/all-hospitals', (req, res) => {
    try {
        const hospitals = loadHospitals();
        const hospitalList = Object.values(hospitals).map(h => ({
            hospitalCode: h.hospitalCode,
            hospitalName: h.hospitalName,
            state: h.state,
            city: h.city,
            phone: h.phone,
            address: h.address
        }));

        res.json({ success: true, hospitals: hospitalList });
    } catch (err) {
        console.error('Error fetching hospitals:', err.message);
        res.status(500).json({ success: false, message: 'Error: ' + err.message });
    }
});

// ============ GET HOSPITAL STATS ============
app.post('/api/hospital-stats', (req, res) => {
    try {
        const { hospitalCode } = req.body;

        if (!hospitalCode) {
            return res.status(400).json({ success: false, message: 'Hospital code is required' });
        }

        const admissions = loadAdmissions();
        const hospitalAdmissions = admissions.filter(a => a.hospitalCode === hospitalCode);
        const uniquePatients = new Set(hospitalAdmissions.map(a => a.fingerprintCode)).size;

        res.json({
            success: true,
            message: 'Statistics loaded',
            stats: {
                totalAdmissions: hospitalAdmissions.length,
                uniquePatients,
                activeAdmissions: hospitalAdmissions.filter(a => a.status === 'active').length,
                recentAdmissions: hospitalAdmissions
                    .sort((a, b) => new Date(b.admissionDate) - new Date(a.admissionDate))
                    .slice(0, 10)
            }
        });
    } catch (err) {
        console.error('Stats error:', err.message);
        res.status(500).json({ success: false, message: 'Error: ' + err.message });
    }
});

// ============ DISCHARGE PATIENT ============
app.post('/api/discharge-patient', (req, res) => {
    try {
        const { fingerprintCode, hospitalCode, dischargeNotes } = req.body;

        if (!fingerprintCode || !hospitalCode || !dischargeNotes) {
            return res.status(400).json({ success: false, message: 'Required fields missing' });
        }

        const admissions = loadAdmissions();
        const admission = admissions.find(a =>
            a.fingerprintCode === fingerprintCode &&
            a.hospitalCode === hospitalCode &&
            a.status === 'active'
        );

        if (!admission) {
            return res.status(404).json({ success: false, message: 'Active admission not found!' });
        }

        admission.status = 'discharged';
        admission.dischargeDate = new Date().toISOString();
        admission.dischargeNotes = sanitizeInput(dischargeNotes);

        saveAdmissions(admissions);

        res.json({ success: true, message: 'Patient discharged successfully!' });
    } catch (err) {
        console.error('Discharge error:', err.message);
        res.status(500).json({ success: false, message: 'Discharge failed: ' + err.message });
    }
});

// ============ UPDATE PATIENT NOTES ============
app.post('/api/update-notes', (req, res) => {
    try {
        const { fingerprintCode, hospitalCode, notes } = req.body;

        if (!fingerprintCode || !hospitalCode || !notes) {
            return res.status(400).json({ success: false, message: 'Required fields missing' });
        }

        const admissions = loadAdmissions();
        const admission = admissions.find(a =>
            a.fingerprintCode === fingerprintCode &&
            a.hospitalCode === hospitalCode &&
            a.status === 'active'
        );

        if (!admission) {
            return res.status(404).json({ success: false, message: 'Active admission not found!' });
        }

        if (!admission.updateHistory) admission.updateHistory = [];

        admission.updateHistory.push({
            timestamp: new Date().toISOString(),
            notes: sanitizeInput(notes)
        });

        saveAdmissions(admissions);

        res.json({ success: true, message: 'Notes updated successfully!' });
    } catch (err) {
        console.error('Update notes error:', err.message);
        res.status(500).json({ success: false, message: 'Update failed: ' + err.message });
    }
});

// ============ GET PATIENT INFO (for patient access) ============
app.post('/api/patient-info', (req, res) => {
    try {
        const { fingerprintCode } = req.body;

        if (!fingerprintCode) {
            return res.status(400).json({ success: false, message: 'Fingerprint code is required' });
        }

        const patients = loadPatients();
        const patient = patients[fingerprintCode];

        if (!patient) {
            return res.status(404).json({ success: false, message: 'Patient record not found!' });
        }

        const admissions = loadAdmissions()
            .filter(a => a.fingerprintCode === fingerprintCode)
            .sort((a, b) => new Date(b.admissionDate) - new Date(a.admissionDate));

        res.json({
            success: true,
            message: 'Your medical information loaded',
            patient: {
                fingerprintCode: patient.fingerprintCode,
                name: patient.name,
                age: patient.age,
                phone: patient.phone,
                bloodGroup: patient.bloodGroup,
                allergies: patient.allergies,
                medicalConditions: patient.medicalConditions,
                medications: patient.medications,
                createdAt: patient.createdAt
            },
            recentAdmissions: admissions.slice(0, 5)
        });
    } catch (err) {
        console.error('Patient info error:', err.message);
        res.status(500).json({ success: false, message: 'Error: ' + err.message });
    }
});

// ============ ERROR HANDLING MIDDLEWARE ============
app.use((err, req, res, next) => {
    console.error('Unhandled error:', err);

    if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
        return res.status(400).json({ success: false, message: 'Invalid JSON' });
    }

    res.status(500).json({
        success: false,
        message: NODE_ENV === 'production' ? 'Internal server error' : err.message
    });
});

// ============ 404 HANDLER ============
app.use((req, res) => {
    res.status(404).json({ success: false, message: 'Endpoint not found' });
});

// ============ START SERVER ============
app.listen(PORT, () => {
    console.log(`\n🏥 National Hospital Medical Network - Server running on port ${PORT}`);
    console.log(`📝 Environment: ${NODE_ENV}`);
    console.log(`\n📌 Test Credentials:\n`);
    console.log('Hospital: AIIMS_DEL | Email: admin@aiims-delhi.in');
    console.log('Patient Fingerprint: fingerprint_001 (Rajesh Kumar)');
    console.log('Patient Fingerprint: fingerprint_002 (Priya Singh)\n');
});

module.exports = app;