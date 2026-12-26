// Kept apart from account.tsx, with no app imports, so a live update of the files account.tsx
// uses can't create a second context that the provider and the pages don't share.
import { createContext } from "react";

export interface AccountState {
  /** undefined while the saved sign-in is being read, null when signed out */
  userId: string | null | undefined;
}

export const AccountContext = createContext<AccountState | null>(null);
