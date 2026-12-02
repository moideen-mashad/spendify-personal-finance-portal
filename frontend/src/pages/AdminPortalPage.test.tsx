// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import api from "../api/client";
import AdminPortalPage from "./AdminPortalPage";

vi.mock("../api/client", () => ({
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("AdminPortalPage", () => {
  it("renders registered users, opens user details modal, and switches to questionnaire responses", async () => {
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === "/admin/overview") {
        return {
          data: {
            totalUsers: 2,
            totalSuperAdmins: 1,
            totalTransactions: 14,
            totalResponses: 1,
            averageOverall: 5,
            averageDesign: 4.5,
            recommendRate: 100,
            topFeature: "Dashboard & Analytics",
          },
        };
      }
      if (url === "/admin/users") {
        return {
          data: [
            {
              id: 1,
              fullName: "Super Admin",
              email: "admin@spendify.app",
              role: "super_admin",
              currency: "INR",
              transactionCount: 0,
              accountCount: 0,
              goalCount: 0,
              createdAt: "2026-12-01T10:00:00Z",
            },
            {
              id: 2,
              fullName: "Demo User",
              email: "demo@example.com",
              role: "user",
              currency: "INR",
              transactionCount: 14,
              accountCount: 2,
              goalCount: 1,
              createdAt: "2026-12-01T11:00:00Z",
            },
          ],
        };
      }
      if (url === "/admin/responses") {
        return {
          data: [
            {
              id: 1,
              respondentName: "Ayesha Khan",
              overallRating: 5,
              easeOfUse: "Very easy",
              favoriteFeature: "Dashboard & Analytics",
              designSatisfaction: 5,
              wouldRecommend: "Yes, definitely",
              comments: "Great finance tracker!",
              createdAt: "2026-12-02T09:00:00Z",
            },
          ],
        };
      }
      if (url === "/admin/users/2") {
        return {
          data: {
            user: {
              id: 2,
              fullName: "Demo User",
              email: "demo@example.com",
              role: "user",
              currency: "INR",
              phone: "+91 9876543210",
              bio: "Tracking monthly expenses",
              monthlyIncomeGoal: 75000,
              fiscalStartDay: 1,
              alertThresholdPct: 80,
            },
            summary: {
              totalIncome: 75000,
              totalExpense: 25000,
              netBalance: 50000,
              transactionCount: 14,
              budgetCount: 5,
              recurringCount: 2,
            },
            accounts: [
              {
                id: 10,
                name: "HDFC Savings",
                accountType: "bank",
                balance: 50000,
                currency: "INR",
                isArchived: false,
              },
            ],
            goals: [
              {
                id: 20,
                title: "Emergency Fund",
                targetAmount: 100000,
                currentAmount: 40000,
                deadline: "2027-06-01",
                icon: "target",
                color: "#6366F1",
                status: "active",
              },
            ],
            recentTransactions: [
              {
                id: 30,
                categoryName: "Salary",
                categoryType: "income",
                amount: 65000,
                description: "Monthly salary",
                txnDate: "2026-12-01T00:00:00Z",
              },
            ],
            auditLogs: [
              {
                id: 40,
                action: "LOGIN",
                ipAddress: "127.0.0.1",
                userAgent: "Vitest",
                createdAt: "2026-12-02T08:00:00Z",
              },
            ],
          },
        };
      }
      return { data: [] };
    });

    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <AdminPortalPage />
      </MemoryRouter>,
    );

    expect(await screen.findByText("admin@spendify.app")).toBeTruthy();
    expect(screen.getByText("demo@example.com")).toBeTruthy();

    // Open Demo User details
    const detailButtons = screen.getAllByRole("button", {
      name: /View details/i,
    });
    await user.click(detailButtons[1]);

    expect(await screen.findByText("HDFC Savings")).toBeTruthy();
    expect(screen.getByText("Emergency Fund")).toBeTruthy();
    expect(screen.getByText("Monthly salary")).toBeTruthy();
    expect(screen.getByText("+91 9876543210")).toBeTruthy();

    // Close dialog and switch to User Responses tab
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("tab", { name: /User Responses/i }));

    expect(await screen.findByText("Great finance tracker!")).toBeTruthy();
    expect(screen.getByText("Ayesha Khan")).toBeTruthy();
    expect(screen.getByText("Yes, definitely")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: /Export Excel/i }),
    ).toBeTruthy();

    // Open response details popup via icon button
    await user.click(
      screen.getByRole("button", {
        name: /View response details from Ayesha Khan/i,
      }),
    );
    expect(
      await screen.findByText("Response Details — Ayesha Khan"),
    ).toBeTruthy();
    expect(screen.getByText("Full Comments")).toBeTruthy();
  });
});
