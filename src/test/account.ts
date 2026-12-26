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

export function signInTestAccount(persist: () => Promise<void> = async () => {}) {
  setAccount({ userId: "test-user", records: blank(), persist, reload: async () => blank() });
}
