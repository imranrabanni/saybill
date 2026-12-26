// A signed-in account held in memory, with made-up business details, for tests only.
import type { Business } from "@/lib/document";
import { setAccount, type AccountRecords } from "@/lib/storage";

export const TEST_BUSINESS: Business = {
  name: "Test Trading LLC",
  address: "Office 1, Test Building\nDubai, UAE",
  phone: "+971 50 000 0000",
  email: "hello@test.example",
  trn: "100000000000003",
  logo: "",
  bankName: "Test Bank",
  accountTitle: "Test Trading LLC",
  accountNumber: "0000123456789",
  iban: "AE00 0000 0000 0000 0000 000",
  swift: "TESTAEXX",
};

const blank = (): AccountRecords => ({
  business: {},
  data: { counters: { quote: 0, invoice: 0 }, documents: [], creditNotes: [], payments: [], logos: {} },
  links: {},
});

/** Settings hold the test business, so VAT is on. Pass {} for an account with nothing saved. */
export function signInTestAccount(
  persist: () => Promise<void> = async () => {},
  business: Partial<Business> = TEST_BUSINESS,
) {
  const records = () => ({ ...blank(), business });
  setAccount({ userId: "test-user", records: records(), persist, reload: async () => records() });
}
