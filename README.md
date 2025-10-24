# 📜 Immutable Prescription Ledger

Welcome to a blockchain-powered solution to combat opioid abuse! This Web3 project creates an immutable ledger on the Stacks blockchain to track prescriptions, dispensing, and usage of controlled substances like opioids. By leveraging Clarity smart contracts, it ensures transparency, prevents doctor shopping, over-prescribing, and unauthorized refills, while maintaining patient privacy through hashed data.

This system solves the real-world opioid crisis by providing a tamper-proof record that healthcare providers, pharmacies, and regulators can access securely, reducing abuse through real-time tracking and automated compliance checks.

## ✨ Features

🔒 Immutable recording of prescriptions with timestamps and hashes  
📊 Real-time tracking of dispensing and patient usage  
🚫 Automated checks to prevent duplicate prescriptions or over-limits  
👥 Role-based access for doctors, pharmacies, patients, and regulators  
📈 Audit trails for compliance and investigations  
🛡️ Privacy-preserving design using hashed personal data  
⚠️ Alerts for suspicious patterns (e.g., high-volume prescribing)  
✅ Integration with existing healthcare systems via API hooks  
📝 Usage reporting for patients to monitor their own history  

The project involves 8 smart contracts written in Clarity to handle different aspects of the ledger, ensuring modularity and security.

## 🛠 How It Works

The system uses a network of interconnected Clarity smart contracts on the Stacks blockchain. Each contract handles a specific function, allowing for scalable and secure operations. Here's a breakdown:

### Smart Contracts Overview
1. **UserRegistry.clar**: Registers and verifies users (doctors, pharmacies, patients) with roles and credentials. Uses STX principals for authentication.
2. **PrescriptionIssuer.clar**: Allows authorized doctors to issue prescriptions, storing hashed details (drug, dosage, patient ID) with timestamps.
3. **DispenseTracker.clar**: Pharmacies record dispensing events, linking to prescriptions and updating usage counts.
4. **UsageMonitor.clar**: Tracks patient-reported or device-integrated usage (e.g., via IoT pill dispensers) to log consumption and flag anomalies.
5. **ComplianceChecker.clar**: Automates rules like refill limits, cross-checks against state/federal guidelines, and prevents abuse patterns.
6. **AuditLogger.clar**: Maintains an immutable log of all actions for regulatory audits, with query functions for authorized viewers.
7. **AlertSystem.clar**: Triggers notifications for suspicious activities, such as multiple prescriptions from different doctors.
8. **AccessControl.clar**: Manages permissions and revocations, ensuring only verified roles can interact with specific functions.

### For Doctors
- Register via UserRegistry.clar with your credentials.
- Use PrescriptionIssuer.clar to create a new prescription: Provide hashed patient ID, drug details, dosage, and duration.
- The ComplianceChecker.clar automatically validates against limits (e.g., no more than X opioids per month per patient).
- Boom! The prescription is logged immutably, and an ID is generated for sharing with pharmacies.

### For Pharmacies
- Verify your role in UserRegistry.clar.
- When dispensing, call DispenseTracker.clar with the prescription ID and amount dispensed.
- UsageMonitor.clar updates the patient's ledger to reflect the transaction.
- If limits are exceeded, ComplianceChecker.clar blocks the action and logs it via AuditLogger.clar.

### For Patients
- Register anonymously with a hashed ID in UserRegistry.clar.
- View your prescription history and usage via read-only functions in UsageMonitor.clar and AuditLogger.clar.
- Report usage (e.g., pills taken) to UsageMonitor.clar for accurate tracking, helping prevent overconsumption.

### For Regulators
- Access aggregated, anonymized data through AuditLogger.clar for oversight.
- Use AlertSystem.clar to monitor flagged activities in real-time.
- Query any contract for verification without altering the ledger.