(define-constant ERR-NOT-AUTHORIZED u100)
(define-constant ERR-INVALID-PATIENT-HASH u101)
(define-constant ERR-INVALID-DRUG-CODE u102)
(define-constant ERR-INVALID-DOSAGE u103)
(define-constant ERR-INVALID-FREQUENCY u104)
(define-constant ERR-INVALID-DURATION u105)
(define-constant ERR-PRESCRIPTION-ALREADY-EXISTS u106)
(define-constant ERR-PRESCRIPTION-NOT-FOUND u107)
(define-constant ERR-INVALID-TIMESTAMP u108)
(define-constant ERR-AUTHORITY-NOT-VERIFIED u109)
(define-constant ERR-INVALID-QUANTITY u110)
(define-constant ERR-INVALID-REFILL-LIMIT u111)
(define-constant ERR-INVALID-STATUS u112)
(define-constant ERR-MAX-PRESCRIPTIONS-EXCEEDED u113)
(define-constant ERR-INVALID-UPDATE-PARAM u114)

(define-data-var next-prescription-id uint u0)
(define-data-var max-prescriptions uint u1000000)
(define-data-var authority-contract (optional principal) none)

(define-map Prescriptions
  { prescription-id: uint }
  {
    patient-hash: (buff 32),
    drug-code: (string-ascii 50),
    dosage: uint,
    frequency: uint,
    duration-days: uint,
    quantity: uint,
    refill-limit: uint,
    issued-by: principal,
    timestamp: uint,
    status: bool
  }
)

(define-map PrescriptionsByPatient
  { patient-hash: (buff 32), drug-code: (string-ascii 50) }
  uint
)

(define-map PrescriptionUpdates
  { prescription-id: uint }
  {
    update-dosage: uint,
    update-frequency: uint,
    update-timestamp: uint,
    updater: principal
  }
)

(define-read-only (get-prescription (id uint))
  (map-get? Prescriptions { prescription-id: id })
)

(define-read-only (get-prescription-by-patient (patient-hash (buff 32)) (drug-code (string-ascii 50)))
  (map-get? PrescriptionsByPatient { patient-hash: patient-hash, drug-code: drug-code })
)

(define-read-only (get-prescription-updates (id uint))
  (map-get? PrescriptionUpdates { prescription-id: id })
)

(define-read-only (is-prescription-registered (patient-hash (buff 32)) (drug-code (string-ascii 50)))
  (is-some (map-get? PrescriptionsByPatient { patient-hash: patient-hash, drug-code: drug-code }))
)

(define-private (validate-patient-hash (hash (buff 32)))
  (if (> (len hash) u0) (ok true) (err ERR-INVALID-PATIENT-HASH))
)

(define-private (validate-drug-code (code (string-ascii 50)))
  (if (and (> (len code) u0) (<= (len code) u50)) (ok true) (err ERR-INVALID-DRUG-CODE))
)

(define-private (validate-dosage (dosage uint))
  (if (> dosage u0) (ok true) (err ERR-INVALID-DOSAGE))
)

(define-private (validate-frequency (freq uint))
  (if (> freq u0) (ok true) (err ERR-INVALID-FREQUENCY))
)

(define-private (validate-duration (duration uint))
  (if (> duration u0) (ok true) (err ERR-INVALID-DURATION))
)

(define-private (validate-quantity (qty uint))
  (if (> qty u0) (ok true) (err ERR-INVALID-QUANTITY))
)

(define-private (validate-refill-limit (limit uint))
  (if (>= limit u0) (ok true) (err ERR-INVALID-REFILL-LIMIT))
)

(define-private (validate-timestamp (ts uint))
  (if (>= ts block-height) (ok true) (err ERR-INVALID-TIMESTAMP))
)

(define-private (validate-principal (p principal))
  (if (not (is-eq p 'SP000000000000000000002Q6VF78)) (ok true) (err ERR-NOT-AUTHORIZED))
)

(define-public (set-authority-contract (contract-principal principal))
  (begin
    (try! (validate-principal contract-principal))
    (asserts! (is-none (var-get authority-contract)) (err ERR-AUTHORITY-NOT-VERIFIED))
    (var-set authority-contract (some contract-principal))
    (ok true)
  )
)

(define-public (set-max-prescriptions (new-max uint))
  (begin
    (asserts! (> new-max u0) (err ERR-INVALID-UPDATE-PARAM))
    (asserts! (is-some (var-get authority-contract)) (err ERR-AUTHORITY-NOT-VERIFIED))
    (var-set max-prescriptions new-max)
    (ok true)
  )
)

(define-public (issue-prescription
  (patient-hash (buff 32))
  (drug-code (string-ascii 50))
  (dosage uint)
  (frequency uint)
  (duration-days uint)
  (quantity uint)
  (refill-limit uint)
)
  (let
    (
      (prescription-id (var-get next-prescription-id))
      (current-max (var-get max-prescriptions))
      (authority (var-get authority-contract))
    )
    (asserts! (< prescription-id current-max) (err ERR-MAX-PRESCRIPTIONS-EXCEEDED))
    (try! (validate-patient-hash patient-hash))
    (try! (validate-drug-code drug-code))
    (try! (validate-dosage dosage))
    (try! (validate-frequency frequency))
    (try! (validate-duration duration-days))
    (try! (validate-quantity quantity))
    (try! (validate-refill-limit refill-limit))
    (asserts! (is-none (map-get? PrescriptionsByPatient { patient-hash: patient-hash, drug-code: drug-code })) (err ERR-PRESCRIPTION-ALREADY-EXISTS))
    (asserts! (is-some authority) (err ERR-AUTHORITY-NOT-VERIFIED))
    (map-set Prescriptions
      { prescription-id: prescription-id }
      {
        patient-hash: patient-hash,
        drug-code: drug-code,
        dosage: dosage,
        frequency: frequency,
        duration-days: duration-days,
        quantity: quantity,
        refill-limit: refill-limit,
        issued-by: tx-sender,
        timestamp: block-height,
        status: true
      }
    )
    (map-set PrescriptionsByPatient { patient-hash: patient-hash, drug-code: drug-code } prescription-id)
    (var-set next-prescription-id (+ prescription-id u1))
    (print { event: "prescription-issued", id: prescription-id, patient-hash: patient-hash, drug-code: drug-code })
    (ok prescription-id)
  )
)

(define-public (update-prescription
  (prescription-id uint)
  (new-dosage uint)
  (new-frequency uint)
)
  (let
    (
      (prescription (map-get? Prescriptions { prescription-id: prescription-id }))
    )
    (match prescription
      p
      (begin
        (asserts! (is-eq (get issued-by p) tx-sender) (err ERR-NOT-AUTHORIZED))
        (try! (validate-dosage new-dosage))
        (try! (validate-frequency new-frequency))
        (map-set Prescriptions
          { prescription-id: prescription-id }
          {
            patient-hash: (get patient-hash p),
            drug-code: (get drug-code p),
            dosage: new-dosage,
            frequency: new-frequency,
            duration-days: (get duration-days p),
            quantity: (get quantity p),
            refill-limit: (get refill-limit p),
            issued-by: (get issued-by p),
            timestamp: block-height,
            status: (get status p)
          }
        )
        (map-set PrescriptionUpdates
          { prescription-id: prescription-id }
          {
            update-dosage: new-dosage,
            update-frequency: new-frequency,
            update-timestamp: block-height,
            updater: tx-sender
          }
        )
        (print { event: "prescription-updated", id: prescription-id })
        (ok true)
      )
      (err ERR-PRESCRIPTION-NOT-FOUND)
    )
  )
)

(define-public (deactivate-prescription (prescription-id uint))
  (let
    (
      (prescription (map-get? Prescriptions { prescription-id: prescription-id }))
    )
    (match prescription
      p
      (begin
        (asserts! (is-eq (get issued-by p) tx-sender) (err ERR-NOT-AUTHORIZED))
        (asserts! (get status p) (err ERR-INVALID-STATUS))
        (map-set Prescriptions
          { prescription-id: prescription-id }
          {
            patient-hash: (get patient-hash p),
            drug-code: (get drug-code p),
            dosage: (get dosage p),
            frequency: (get frequency p),
            duration-days: (get duration-days p),
            quantity: (get quantity p),
            refill-limit: (get refill-limit p),
            issued-by: (get issued-by p),
            timestamp: (get timestamp p),
            status: false
          }
        )
        (map-delete PrescriptionsByPatient { patient-hash: (get patient-hash p), drug-code: (get drug-code p) })
        (print { event: "prescription-deactivated", id: prescription-id })
        (ok true)
      )
      (err ERR-PRESCRIPTION-NOT-FOUND)
    )
  )
)

(define-public (get-prescription-count)
  (ok (var-get next-prescription-id))
)