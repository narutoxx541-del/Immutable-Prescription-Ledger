/** @format */

import { describe, it, expect, beforeEach } from "vitest";
import { Cl } from "@stacks/transactions";

interface Prescription {
  patientHash: Buffer;
  drugCode: string;
  dosage: number;
  frequency: number;
  durationDays: number;
  quantity: number;
  refillLimit: number;
  issuedBy: string;
  timestamp: number;
  status: boolean;
}

interface PrescriptionUpdate {
  updateDosage: number;
  updateFrequency: number;
  updateTimestamp: number;
  updater: string;
}

interface Result<T> {
  ok: boolean;
  value: T;
}

class PrescriptionIssuerMock {
  state: {
    nextPrescriptionId: number;
    maxPrescriptions: number;
    authorityContract: string | null;
    prescriptions: Map<number, Prescription>;
    prescriptionsByPatient: Map<string, number>;
    prescriptionUpdates: Map<number, PrescriptionUpdate>;
  } = {
    nextPrescriptionId: 0,
    maxPrescriptions: 1000000,
    authorityContract: null,
    prescriptions: new Map(),
    prescriptionsByPatient: new Map(),
    prescriptionUpdates: new Map(),
  };
  blockHeight: number = 0;
  caller: string = "ST1DOCTOR";
  authorities: Set<string> = new Set(["ST1DOCTOR"]);
  events: Array<{ event: string; id: number; [key: string]: any }> = [];

  reset() {
    this.state = {
      nextPrescriptionId: 0,
      maxPrescriptions: 1000000,
      authorityContract: null,
      prescriptions: new Map(),
      prescriptionsByPatient: new Map(),
      prescriptionUpdates: new Map(),
    };
    this.blockHeight = 0;
    this.caller = "ST1DOCTOR";
    this.authorities = new Set(["ST1DOCTOR"]);
    this.events = [];
  }

  isVerifiedAuthority(principal: string): Result<boolean> {
    return { ok: true, value: this.authorities.has(principal) };
  }

  setAuthorityContract(contractPrincipal: string): Result<boolean> {
    if (contractPrincipal === "SP000000000000000000002Q6VF78") {
      return { ok: false, value: false };
    }
    if (this.state.authorityContract !== null) {
      return { ok: false, value: false };
    }
    this.state.authorityContract = contractPrincipal;
    return { ok: true, value: true };
  }

  setMaxPrescriptions(newMax: number): Result<boolean> {
    if (newMax <= 0) return { ok: false, value: false };
    if (!this.state.authorityContract) return { ok: false, value: false };
    this.state.maxPrescriptions = newMax;
    return { ok: true, value: true };
  }

  issuePrescription(
    patientHash: Buffer,
    drugCode: string,
    dosage: number,
    frequency: number,
    durationDays: number,
    quantity: number,
    refillLimit: number
  ): Result<number> {
    if (this.state.nextPrescriptionId >= this.state.maxPrescriptions)
      return { ok: false, value: 113 };
    if (patientHash.length === 0) return { ok: false, value: 101 };
    if (drugCode.length === 0 || drugCode.length > 50)
      return { ok: false, value: 102 };
    if (dosage <= 0) return { ok: false, value: 103 };
    if (frequency <= 0) return { ok: false, value: 104 };
    if (durationDays <= 0) return { ok: false, value: 105 };
    if (quantity <= 0) return { ok: false, value: 110 };
    if (refillLimit < 0) return { ok: false, value: 111 };
    if (!this.isVerifiedAuthority(this.caller).value)
      return { ok: false, value: 100 };
    if (!this.state.authorityContract) return { ok: false, value: 109 };
    const patientKey = `${patientHash.toString("hex")}:${drugCode}`;
    if (this.state.prescriptionsByPatient.has(patientKey))
      return { ok: false, value: 106 };

    const id = this.state.nextPrescriptionId;
    const prescription: Prescription = {
      patientHash,
      drugCode,
      dosage,
      frequency,
      durationDays,
      quantity,
      refillLimit,
      issuedBy: this.caller,
      timestamp: this.blockHeight,
      status: true,
    };
    this.state.prescriptions.set(id, prescription);
    this.state.prescriptionsByPatient.set(patientKey, id);
    this.state.nextPrescriptionId++;
    this.events.push({
      event: "prescription-issued",
      id,
      patientHash,
      drugCode,
    });
    return { ok: true, value: id };
  }

  getPrescription(id: number): Prescription | null {
    return this.state.prescriptions.get(id) || null;
  }

  getPrescriptionByPatient(
    patientHash: Buffer,
    drugCode: string
  ): number | null {
    return (
      this.state.prescriptionsByPatient.get(
        `${patientHash.toString("hex")}:${drugCode}`
      ) || null
    );
  }

  updatePrescription(
    id: number,
    newDosage: number,
    newFrequency: number
  ): Result<boolean> {
    const prescription = this.state.prescriptions.get(id);
    if (!prescription) return { ok: false, value: false };
    if (prescription.issuedBy !== this.caller)
      return { ok: false, value: false };
    if (newDosage <= 0) return { ok: false, value: false };
    if (newFrequency <= 0) return { ok: false, value: false };

    const updated: Prescription = {
      ...prescription,
      dosage: newDosage,
      frequency: newFrequency,
      timestamp: this.blockHeight,
    };
    this.state.prescriptions.set(id, updated);
    this.state.prescriptionUpdates.set(id, {
      updateDosage: newDosage,
      updateFrequency: newFrequency,
      updateTimestamp: this.blockHeight,
      updater: this.caller,
    });
    this.events.push({ event: "prescription-updated", id });
    return { ok: true, value: true };
  }

  deactivatePrescription(id: number): Result<boolean> {
    const prescription = this.state.prescriptions.get(id);
    if (!prescription) return { ok: false, value: false };
    if (prescription.issuedBy !== this.caller)
      return { ok: false, value: false };
    if (!prescription.status) return { ok: false, value: false };

    const updated: Prescription = { ...prescription, status: false };
    this.state.prescriptions.set(id, updated);
    this.state.prescriptionsByPatient.delete(
      `${prescription.patientHash.toString("hex")}:${prescription.drugCode}`
    );
    this.events.push({ event: "prescription-deactivated", id });
    return { ok: true, value: true };
  }

  getPrescriptionCount(): Result<number> {
    return { ok: true, value: this.state.nextPrescriptionId };
  }
}

describe("PrescriptionIssuer", () => {
  let contract: PrescriptionIssuerMock;

  beforeEach(() => {
    contract = new PrescriptionIssuerMock();
    contract.reset();
  });

  it("issues prescription successfully", () => {
    contract.setAuthorityContract("ST2AUTH");
    const patientHash = Buffer.from("a".repeat(32));
    const result = contract.issuePrescription(
      patientHash,
      "OPIOID123",
      10,
      2,
      30,
      60,
      1
    );
    expect(result.ok).toBe(true);
    expect(result.value).toBe(0);

    const prescription = contract.getPrescription(0);
    expect(prescription?.patientHash).toEqual(patientHash);
    expect(prescription?.drugCode).toBe("OPIOID123");
    expect(prescription?.dosage).toBe(10);
    expect(prescription?.frequency).toBe(2);
    expect(prescription?.durationDays).toBe(30);
    expect(prescription?.quantity).toBe(60);
    expect(prescription?.refillLimit).toBe(1);
    expect(prescription?.issuedBy).toBe("ST1DOCTOR");
    expect(prescription?.status).toBe(true);
    expect(contract.events).toContainEqual({
      event: "prescription-issued",
      id: 0,
      patientHash,
      drugCode: "OPIOID123",
    });
  });

  it("rejects duplicate prescription", () => {
    contract.setAuthorityContract("ST2AUTH");
    const patientHash = Buffer.from("a".repeat(32));
    contract.issuePrescription(patientHash, "OPIOID123", 10, 2, 30, 60, 1);
    const result = contract.issuePrescription(
      patientHash,
      "OPIOID123",
      20,
      3,
      60,
      120,
      2
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(106);
  });

  it("rejects non-authorized caller", () => {
    contract.setAuthorityContract("ST2AUTH");
    contract.caller = "ST2FAKE";
    contract.authorities = new Set();
    const patientHash = Buffer.from("a".repeat(32));
    const result = contract.issuePrescription(
      patientHash,
      "OPIOID123",
      10,
      2,
      30,
      60,
      1
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(100);
  });

  it("rejects invalid patient hash", () => {
    contract.setAuthorityContract("ST2AUTH");
    const patientHash = Buffer.from("");
    const result = contract.issuePrescription(
      patientHash,
      "OPIOID123",
      10,
      2,
      30,
      60,
      1
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(101);
  });

  it("rejects invalid drug code", () => {
    contract.setAuthorityContract("ST2AUTH");
    const patientHash = Buffer.from("a".repeat(32));
    const result = contract.issuePrescription(
      patientHash,
      "",
      10,
      2,
      30,
      60,
      1
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(102);
  });

  it("updates prescription successfully", () => {
    contract.setAuthorityContract("ST2AUTH");
    const patientHash = Buffer.from("a".repeat(32));
    contract.issuePrescription(patientHash, "OPIOID123", 10, 2, 30, 60, 1);
    const result = contract.updatePrescription(0, 15, 3);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const prescription = contract.getPrescription(0);
    expect(prescription?.dosage).toBe(15);
    expect(prescription?.frequency).toBe(3);
    const update = contract.state.prescriptionUpdates.get(0);
    expect(update?.updateDosage).toBe(15);
    expect(update?.updateFrequency).toBe(3);
    expect(update?.updater).toBe("ST1DOCTOR");
    expect(contract.events).toContainEqual({
      event: "prescription-updated",
      id: 0,
    });
  });

  it("deactivates prescription successfully", () => {
    contract.setAuthorityContract("ST2AUTH");
    const patientHash = Buffer.from("a".repeat(32));
    contract.issuePrescription(patientHash, "OPIOID123", 10, 2, 30, 60, 1);
    const result = contract.deactivatePrescription(0);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const prescription = contract.getPrescription(0);
    expect(prescription?.status).toBe(false);
    expect(
      contract.state.prescriptionsByPatient.has(
        `${patientHash.toString("hex")}:OPIOID123`
      )
    ).toBe(false);
    expect(contract.events).toContainEqual({
      event: "prescription-deactivated",
      id: 0,
    });
  });



  it("returns correct prescription count", () => {
    contract.setAuthorityContract("ST2AUTH");
    const patientHash = Buffer.from("a".repeat(32));
    contract.issuePrescription(patientHash, "OPIOID123", 10, 2, 30, 60, 1);
    contract.issuePrescription(
      Buffer.from("b".repeat(32)),
      "OPIOID456",
      20,
      3,
      60,
      120,
      2
    );
    const result = contract.getPrescriptionCount();
    expect(result.ok).toBe(true);
    expect(result.value).toBe(2);
  });
});
