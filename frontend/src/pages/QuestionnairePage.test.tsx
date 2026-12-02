// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import api from "../api/client";
import QuestionnairePage from "./QuestionnairePage";

vi.mock("../api/client", () => ({
  default: { post: vi.fn().mockResolvedValue({ data: { id: 1 } }) },
}));

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.clearAllMocks();
});

describe("QuestionnairePage", () => {
  it("validates all 5 questions and displays submitted summary", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <QuestionnairePage />
      </MemoryRouter>,
    );

    // Submitting before answering shows validation error
    await user.click(
      screen.getByRole("button", { name: "Submit Questionnaire" }),
    );
    expect(screen.getByRole("alert").textContent).toContain(
      "Please answer all 5 questions",
    );

    // Optionally enter respondent name
    await user.type(
      screen.getByLabelText(/Your Name/i),
      "Ayesha Khan",
    );

    // Answer all 5 questions
    await user.click(screen.getByRole("radio", { name: /5\s*Excellent/i }));
    await user.click(screen.getByRole("radio", { name: "Very easy" }));
    await user.click(
      screen.getByRole("radio", { name: "Dashboard & Analytics" }),
    );
    await user.click(
      screen.getByRole("radio", { name: /4\s*Satisfied/i }),
    );
    await user.click(screen.getByRole("radio", { name: "Yes, definitely" }));

    expect(screen.getByText("5 of 5 answered")).toBeTruthy();

    await user.click(
      screen.getByRole("button", { name: "Submit Questionnaire" }),
    );

    expect(await screen.findByText("Thank you for your feedback!")).toBeTruthy();
    expect(api.post).toHaveBeenCalledWith(
      "/questionnaire",
      expect.objectContaining({
        respondentName: "Ayesha Khan",
        overallRating: 5,
        easeOfUse: "Very easy",
        favoriteFeature: "Dashboard & Analytics",
        designSatisfaction: 4,
        wouldRecommend: "Yes, definitely",
      }),
    );
    expect(screen.getByText("5 / 5 (Excellent)")).toBeTruthy();
    expect(screen.getByText("Very easy")).toBeTruthy();
    expect(screen.getByText("Dashboard & Analytics")).toBeTruthy();
    expect(screen.getByText("4 / 5 (Satisfied)")).toBeTruthy();
    expect(screen.getByText("Yes, definitely")).toBeTruthy();
  });
});
