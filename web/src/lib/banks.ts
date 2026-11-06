// Standard CBN bank codes for the bank picker. The API has no "list banks"
// endpoint yet, so this is a deliberate stop-gap (public reference data, not
// tenant data). Replace with an API call when one exists.
export const BANKS = [
  { value: "044", label: "Access Bank" },
  { value: "063", label: "Access Bank (Diamond)" },
  { value: "035", label: "Wema Bank" },
  { value: "050", label: "EcoBank" },
  { value: "070", label: "Fidelity Bank" },
  { value: "011", label: "First Bank of Nigeria" },
  { value: "214", label: "First City Monument Bank" },
  { value: "058", label: "Guaranty Trust Bank" },
  { value: "030", label: "Heritage Bank" },
  { value: "301", label: "Jaiz Bank" },
  { value: "082", label: "Keystone Bank" },
  { value: "999992", label: "OPay" },
  { value: "999991", label: "PalmPay" },
  { value: "076", label: "Polaris Bank" },
  { value: "101", label: "Providus Bank" },
  { value: "221", label: "Stanbic IBTC Bank" },
  { value: "068", label: "Standard Chartered Bank" },
  { value: "232", label: "Sterling Bank" },
  { value: "100", label: "Suntrust Bank" },
  { value: "032", label: "Union Bank" },
  { value: "033", label: "United Bank for Africa" },
  { value: "215", label: "Unity Bank" },
  { value: "057", label: "Zenith Bank" },
  { value: "50515", label: "Moniepoint MFB" },
  { value: "50211", label: "Kuda Bank" },
] as const;

export const bankName = (code: string) => BANKS.find((b) => b.value === code)?.label ?? "Bank";
