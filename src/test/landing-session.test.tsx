import { render, screen, cleanup } from "@testing-library/react";
import type { ComponentType, ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

const account = vi.hoisted(() => ({ userId: null as string | null | undefined }));
vi.mock("@/components/account", () => ({
  useAccount: () => account,
  AccountGate: ({ children }: { children: ReactNode }) => <div data-testid="account-gate">{children}</div>,
}));
vi.mock("@/components/home", () => ({ Home: () => <div>Existing signed-in Home</div> }));
vi.mock("@/components/landing-page", () => ({ LandingPage: () => <div>Reference landing</div> }));
import { Route } from "@/routes/index";
const IndexPage = Route.options.component as ComponentType;
afterEach(cleanup);
describe("Home session selection", () => {
  it("shows the public landing without an account or private records gate", () => {
    account.userId = null;
    render(<IndexPage />);
    expect(screen.getByText("Reference landing")).toBeInTheDocument();
    expect(screen.queryByTestId("account-gate")).not.toBeInTheDocument();
    expect(screen.queryByText("Existing signed-in Home")).not.toBeInTheDocument();
  });
  it("keeps the existing Home behind the account records gate when signed in", () => {
    account.userId = "signed-in-account";
    render(<IndexPage />);
    expect(screen.getByTestId("account-gate")).toHaveTextContent("Existing signed-in Home");
    expect(screen.queryByText("Reference landing")).not.toBeInTheDocument();
  });
});
