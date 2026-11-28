import { describe, it, expect } from "vitest";
import {
  formatMoneyDigits,
  parsePastedMoney,
  caretForDigits,
  digitCount,
  spliceMoneyDigits,
} from "./currency-input";
describe("Entrada de CLP sin decimales", () => {
  it.each([
    ["", ""],
    ["0", "$0"],
    ["30000", "$30.000"],
    ["00030000", "$30.000"],
    ["1000000000000", "$1.000.000.000.000"],
  ])("formatea %s como %s", (raw, formatted) =>
    expect(formatMoneyDigits(raw)).toBe(formatted),
  );
  it.each([
    "30000",
    "$30.000",
    "CLP 30.000",
    "$ 30.000 CLP",
    "30 000",
    "30\u00a0000",
    "30,000",
    "30.000,00",
    "30,000.00",
    "30000.00",
  ])("admite pegar %s sin alterar el entero", (raw) =>
    expect(parsePastedMoney(raw)).toBe("30000"),
  );
  it.each([
    "30,50",
    "30.50",
    "30.000,25",
    "-30000",
    "3e4",
    "texto",
    "30.00.0",
    "Infinity",
  ])("rechaza fracciones y valores no válidos: %s", (raw) =>
    expect(parsePastedMoney(raw)).toBeNull(),
  );
  it("conserva la posición lógica entre dígitos al agrupar", () => {
    const formatted = "$1.234.567";
    for (let n = 0; n <= 7; n++)
      expect(digitCount(formatted.slice(0, caretForDigits(formatted, n)))).toBe(
        n,
      );
    expect(caretForDigits("", 0)).toBe(0);
  });
  it("inserta, sustituye y borra rangos manteniendo el cursor", () => {
    expect(spliceMoneyDigits("30000", 2, 2, "5")).toEqual({
      digits: "305000",
      caret: 3,
    });
    expect(spliceMoneyDigits("30000", 1, 3, "8")).toEqual({
      digits: "3800",
      caret: 2,
    });
    expect(spliceMoneyDigits("30000", 1, 2, "")).toEqual({
      digits: "3000",
      caret: 1,
    });
    expect(spliceMoneyDigits("0", 1, 1, "3")).toEqual({
      digits: "3",
      caret: 1,
    });
  });
});
