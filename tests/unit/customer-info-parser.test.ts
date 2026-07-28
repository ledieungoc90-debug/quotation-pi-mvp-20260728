import { describe, expect, it } from "vitest";
import {
  mergeRecognizedCustomerInfo,
  parsePastedCustomerInfo,
} from "@/modules/customers/parse-pasted-info";

describe("parsePastedCustomerInfo", () => {
  const spanishAddress =
    "Spain, (Madrid) Alcobendas CP.28100, avd. de España No17, parking or basement -1, letter A, washing workshop (in the parking lot of the La Gran Manzana Dolce vita Shopping Center)";

  it("parses and deduplicates the confirmed Spanish address", () => {
    const result = parsePastedCustomerInfo(spanishAddress + spanishAddress);

    expect(result.values).toMatchObject({
      country: "Spain",
      destination: "Alcobendas, Madrid",
      address:
        "CP.28100, avd. de España No17, parking or basement -1, letter A, washing workshop (in the parking lot of the La Gran Manzana Dolce vita Shopping Center)",
    });
    expect(result.values.company).toBeUndefined();
    expect(result.values.contact).toBeUndefined();
  });

  it("returns the same result for one or two exact Spanish address blocks", () => {
    expect(parsePastedCustomerInfo(spanishAddress + spanishAddress)).toEqual(
      parsePastedCustomerInfo(spanishAddress),
    );
  });

  it("parses the confirmed Mexico WhatsApp sample without inventing a company", () => {
    const result = parsePastedCustomerInfo(
      "Colonia Murua calle camino viejo al Murua # 400-3 CP: 22455 entre chois y San Blas Tijuana Baja California México (52664)586- 86-72 - José Torres",
    );

    expect(result.values).toMatchObject({
      contact: "José Torres",
      phone: "+52 664 586 8672",
      country: "México",
      destination: "Tijuana, Baja California",
    });
    expect(result.values.address).toContain("CP: 22455");
    expect(result.values.company).toBeUndefined();
  });

  it("parses explicitly labelled chat details", () => {
    const result = parsePastedCustomerInfo(
      "Company: Acme Imports Ltd.\nContact: Ana Ruiz\nEmail: ana@example.com\nPhone: +34 612 345 678\nAddress: Calle Mayor 10, Madrid, Spain",
    );

    expect(result.values).toMatchObject({
      company: "Acme Imports Ltd.",
      contact: "Ana Ruiz",
      email: "ana@example.com",
      phone: "+34 612 345 678",
      address: "Calle Mayor 10, Madrid, Spain",
    });
  });

  it("returns no values for blank or unrelated chat", () => {
    expect(parsePastedCustomerInfo("  ").recognized).toEqual([]);
    expect(parsePastedCustomerInfo("好的，谢谢").recognized).toEqual([]);
  });

  it("merges only recognized fields", () => {
    expect(
      mergeRecognizedCustomerInfo(
        { company: "Existing Buyer", address: "Old address" },
        { values: { phone: "+52 664 586 8672" }, recognized: ["phone"] },
      ),
    ).toEqual({
      company: "Existing Buyer",
      address: "Old address",
      phone: "+52 664 586 8672",
    });
  });
});
