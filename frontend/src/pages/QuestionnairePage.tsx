import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, MessageSquareHeart, RotateCcw, Star } from "lucide-react";
import api from "../api/client";
import { AcademicBanner } from "../components/AcademicBanner";

interface QuestionnaireResponse {
  id: string;
  submittedAt: string;
  respondentName: string;
  overallRating: number;
  easeOfUse: string;
  favoriteFeature: string;
  designSatisfaction: number;
  wouldRecommend: string;
  comments: string;
}

const STORAGE_KEY = "spendify-questionnaire-responses";

const RATING_LABELS: Record<number, string> = {
  1: "Poor",
  2: "Fair",
  3: "Good",
  4: "Very Good",
  5: "Excellent",
};

const DESIGN_LABELS: Record<number, string> = {
  1: "Very Unsatisfied",
  2: "Unsatisfied",
  3: "Neutral",
  4: "Satisfied",
  5: "Very Satisfied",
};

const EASE_OPTIONS = [
  "Very easy",
  "Easy",
  "Neutral",
  "Somewhat difficult",
  "Difficult",
];

const FEATURE_OPTIONS = [
  "Dashboard & Analytics",
  "Expense & Income Tracking",
  "Monthly Budgets",
  "Savings Goals",
  "Recurring Bills",
];

const RECOMMEND_OPTIONS = [
  "Yes, definitely",
  "Maybe",
  "Not right now",
];

function loadResponses(): QuestionnaireResponse[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function QuestionnairePage() {
  const [respondentName, setRespondentName] = useState<string>("");
  const [overallRating, setOverallRating] = useState<number>(0);
  const [easeOfUse, setEaseOfUse] = useState<string>("");
  const [favoriteFeature, setFavoriteFeature] = useState<string>("");
  const [designSatisfaction, setDesignSatisfaction] = useState<number>(0);
  const [wouldRecommend, setWouldRecommend] = useState<string>("");
  const [comments, setComments] = useState<string>("");
  const [error, setError] = useState<string>("");
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submitted, setSubmitted] = useState<QuestionnaireResponse | null>(null);
  const [allResponses, setAllResponses] = useState<QuestionnaireResponse[]>(() =>
    loadResponses(),
  );

  const answeredCount = [
    overallRating > 0,
    Boolean(easeOfUse),
    Boolean(favoriteFeature),
    designSatisfaction > 0,
    Boolean(wouldRecommend),
  ].filter(Boolean).length;

  const progressPercent = Math.round((answeredCount / 5) * 100);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (answeredCount < 5) {
      setError("Please answer all 5 questions before submitting.");
      return;
    }

    setSubmitting(true);
    setError("");
    const payload = {
      respondentName: respondentName.trim(),
      overallRating,
      easeOfUse,
      favoriteFeature,
      designSatisfaction,
      wouldRecommend,
      comments: comments.trim(),
    };

    let savedId = `${Date.now()}`;
    let submittedAt = new Date().toISOString();
    try {
      const res = await api.post("/questionnaire", payload);
      if (res.data?.id) savedId = String(res.data.id);
      if (res.data?.createdAt) submittedAt = String(res.data.createdAt);
    } catch {
      // Fall back to local recording if backend is temporarily unreachable
    }

    const entry: QuestionnaireResponse = {
      id: savedId,
      submittedAt,
      ...payload,
    };

    const updated = [entry, ...allResponses];
    setAllResponses(updated);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Ignore storage quota errors in private browsing
    }

    setSubmitting(false);
    setSubmitted(entry);
  }

  function handleReset() {
    setRespondentName("");
    setOverallRating(0);
    setEaseOfUse("");
    setFavoriteFeature("");
    setDesignSatisfaction(0);
    setWouldRecommend("");
    setComments("");
    setError("");
    setSubmitted(null);
  }

  const averageOverall =
    allResponses.length > 0
      ? (
          allResponses.reduce((sum, r) => sum + r.overallRating, 0) /
          allResponses.length
        ).toFixed(1)
      : null;

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <AcademicBanner />
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-6 py-4">
          <Link to="/login" className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-indigo-600 text-base font-bold text-white">
              S
            </span>
            <div>
              <span className="block text-sm font-bold text-slate-900">
                Spendify
              </span>
              <span className="block text-xs text-slate-500">
                User Questionnaire
              </span>
            </div>
          </Link>
          <div className="flex items-center gap-3 text-sm">
            <Link
              to="/login"
              className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 font-medium text-slate-700 transition hover:bg-slate-100"
            >
              Log in
            </Link>
            <Link
              to="/register"
              className="rounded-lg bg-indigo-600 px-3.5 py-2 font-medium text-white transition hover:bg-indigo-700"
            >
              Sign up
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-3xl px-6 py-10">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-3 inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3.5 py-1.5 text-xs font-semibold text-indigo-700">
            <MessageSquareHeart size={15} />
            <span>Public Feedback Survey · 5 Quick Questions</span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-950">
            How is your experience with Spendify?
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Tell us what you think about the app. Your answers help us improve
            Spendify for everyone — no login required.
          </p>
        </div>

        {submitted ? (
          <section
            aria-label="Submission confirmation"
            className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm"
          >
            <div className="flex flex-col items-center text-center">
              <span className="mb-4 grid h-14 w-14 place-items-center rounded-full bg-emerald-50 text-emerald-600">
                <CheckCircle2 size={32} />
              </span>
              <h2 className="text-2xl font-bold text-slate-950">
                Thank you for your feedback!
              </h2>
              <p className="mt-2 max-w-md text-sm text-slate-600">
                Your 5-question response has been recorded. We appreciate you
                taking a moment to evaluate Spendify.
              </p>
            </div>

            <div className="mt-8 rounded-xl border border-slate-200 bg-slate-50 p-5">
              <h3 className="mb-4 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Your Submitted Answers
              </h3>
              <dl className="space-y-3 text-sm">
                <div className="flex flex-wrap justify-between gap-2 border-b border-slate-200/70 pb-2.5">
                  <dt className="text-slate-600">Submitted by</dt>
                  <dd className="font-semibold text-slate-900">
                    {submitted.respondentName || "Anonymous"}
                  </dd>
                </div>
                <div className="flex flex-wrap justify-between gap-2 border-b border-slate-200/70 pb-2.5">
                  <dt className="text-slate-600">1. Overall app rating</dt>
                  <dd className="font-semibold text-slate-900">
                    {submitted.overallRating} / 5 (
                    {RATING_LABELS[submitted.overallRating]})
                  </dd>
                </div>
                <div className="flex flex-wrap justify-between gap-2 border-b border-slate-200/70 pb-2.5">
                  <dt className="text-slate-600">2. Ease of use</dt>
                  <dd className="font-semibold text-slate-900">
                    {submitted.easeOfUse}
                  </dd>
                </div>
                <div className="flex flex-wrap justify-between gap-2 border-b border-slate-200/70 pb-2.5">
                  <dt className="text-slate-600">3. Most useful feature</dt>
                  <dd className="font-semibold text-slate-900">
                    {submitted.favoriteFeature}
                  </dd>
                </div>
                <div className="flex flex-wrap justify-between gap-2 border-b border-slate-200/70 pb-2.5">
                  <dt className="text-slate-600">4. Speed & design rating</dt>
                  <dd className="font-semibold text-slate-900">
                    {submitted.designSatisfaction} / 5 (
                    {DESIGN_LABELS[submitted.designSatisfaction]})
                  </dd>
                </div>
                <div className="flex flex-wrap justify-between gap-2">
                  <dt className="text-slate-600">5. Would recommend</dt>
                  <dd className="font-semibold text-slate-900">
                    {submitted.wouldRecommend}
                  </dd>
                </div>
                {submitted.comments && (
                  <div className="border-t border-slate-200/70 pt-2.5">
                    <dt className="text-slate-600">Additional comments</dt>
                    <dd className="mt-1 font-medium text-slate-900">
                      {submitted.comments}
                    </dd>
                  </div>
                )}
              </dl>
            </div>

            {averageOverall && (
              <p className="mt-5 text-center text-xs text-slate-500">
                Responses recorded on this device:{" "}
                <strong className="text-slate-700">
                  {allResponses.length}
                </strong>{" "}
                · Average rating:{" "}
                <strong className="text-slate-700">{averageOverall} / 5</strong>
              </p>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
              >
                <RotateCcw size={15} />
                Submit another response
              </button>
              <Link
                to="/"
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
              >
                Open Spendify App
              </Link>
            </div>
          </section>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
          >
            {/* Progress bar */}
            <div>
              <div className="mb-2 flex items-center justify-between text-xs font-medium text-slate-600">
                <span>Completion progress</span>
                <span>{answeredCount} of 5 answered</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-indigo-600 transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>

            {/* Optional Respondent Name */}
            <div className="border-t border-slate-100 pt-6">
              <label
                htmlFor="questionnaire-name"
                className="mb-2 block text-xs font-semibold text-slate-600"
              >
                Your Name (Optional)
              </label>
              <input
                id="questionnaire-name"
                type="text"
                maxLength={100}
                value={respondentName}
                onChange={(e) => setRespondentName(e.target.value)}
                placeholder="Enter your name (or leave blank to stay anonymous)"
                className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              />
            </div>

            {/* Question 1 */}
            <fieldset className="space-y-3 border-t border-slate-100 pt-6">
              <legend className="text-sm font-semibold text-slate-900">
                1. Overall, how good is the Spendify app?{" "}
                <span className="text-rose-500">*</span>
              </legend>
              <div
                className="grid grid-cols-5 gap-2"
                role="radiogroup"
                aria-label="Overall app rating"
              >
                {[1, 2, 3, 4, 5].map((value) => {
                  const selected = overallRating === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setOverallRating(value)}
                      className={`flex flex-col items-center gap-1.5 rounded-xl border px-2 py-3 text-xs font-medium transition ${
                        selected
                          ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                          : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      <Star
                        size={18}
                        className={
                          value <= overallRating
                            ? "fill-amber-400 text-amber-400"
                            : "text-slate-300"
                        }
                      />
                      <span className="font-semibold">{value}</span>
                      <span className="hidden text-[11px] sm:inline">
                        {RATING_LABELS[value]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {/* Question 2 */}
            <fieldset className="space-y-3 border-t border-slate-100 pt-6">
              <legend className="text-sm font-semibold text-slate-900">
                2. How easy is it to navigate and track your expenses?{" "}
                <span className="text-rose-500">*</span>
              </legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {EASE_OPTIONS.map((option) => {
                  const selected = easeOfUse === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setEaseOfUse(option)}
                      className={`flex items-center justify-between rounded-xl border px-4 py-3 text-left text-sm font-medium transition ${
                        selected
                          ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                          : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      <span>{option}</span>
                      <span
                        className={`h-4 w-4 rounded-full border ${
                          selected
                            ? "border-4 border-indigo-600 bg-white"
                            : "border-slate-300"
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {/* Question 3 */}
            <fieldset className="space-y-3 border-t border-slate-100 pt-6">
              <legend className="text-sm font-semibold text-slate-900">
                3. Which feature do you find most useful?{" "}
                <span className="text-rose-500">*</span>
              </legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {FEATURE_OPTIONS.map((option) => {
                  const selected = favoriteFeature === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setFavoriteFeature(option)}
                      className={`flex items-center justify-between rounded-xl border px-4 py-3 text-left text-sm font-medium transition ${
                        selected
                          ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                          : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      <span>{option}</span>
                      <span
                        className={`h-4 w-4 rounded-full border ${
                          selected
                            ? "border-4 border-indigo-600 bg-white"
                            : "border-slate-300"
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {/* Question 4 */}
            <fieldset className="space-y-3 border-t border-slate-100 pt-6">
              <legend className="text-sm font-semibold text-slate-900">
                4. How satisfied are you with the app&apos;s speed and design?{" "}
                <span className="text-rose-500">*</span>
              </legend>
              <div
                className="grid grid-cols-5 gap-2"
                role="radiogroup"
                aria-label="Speed and design satisfaction"
              >
                {[1, 2, 3, 4, 5].map((value) => {
                  const selected = designSatisfaction === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setDesignSatisfaction(value)}
                      className={`flex flex-col items-center gap-1 rounded-xl border px-2 py-3 text-xs font-medium transition ${
                        selected
                          ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                          : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      <span className="text-base font-bold">{value}</span>
                      <span className="hidden text-center text-[11px] sm:inline">
                        {DESIGN_LABELS[value]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {/* Question 5 */}
            <fieldset className="space-y-3 border-t border-slate-100 pt-6">
              <legend className="text-sm font-semibold text-slate-900">
                5. Would you recommend Spendify to friends or family?{" "}
                <span className="text-rose-500">*</span>
              </legend>
              <div className="grid gap-2 sm:grid-cols-3">
                {RECOMMEND_OPTIONS.map((option) => {
                  const selected = wouldRecommend === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setWouldRecommend(option)}
                      className={`rounded-xl border px-4 py-3 text-center text-sm font-medium transition ${
                        selected
                          ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                          : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      {option}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {/* Optional comments */}
            <div className="border-t border-slate-100 pt-6">
              <label
                htmlFor="questionnaire-comments"
                className="mb-2 block text-xs font-semibold text-slate-600"
              >
                Any additional suggestions? (Optional)
              </label>
              <textarea
                id="questionnaire-comments"
                rows={3}
                value={comments}
                onChange={(e) => setComments(e.target.value)}
                placeholder="Share what you liked or what we could make even better..."
                className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              />
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-lg bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-600"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-indigo-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
            >
              {submitting ? "Submitting..." : "Submit Questionnaire"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
