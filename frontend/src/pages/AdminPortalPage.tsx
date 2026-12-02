import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Download,
  ExternalLink,
  Eye,
  MessageSquareText,
  RefreshCw,
  Search,
  ShieldCheck,
  Star,
  ThumbsUp,
  Users,
} from "lucide-react";
import api from "../api/client";
import { Dialog } from "../components/ui/dialog";
import type {
  AdminOverview,
  AdminUser,
  AdminUserDetail,
  QuestionnaireSubmission,
} from "../types";

type AdminTab = "users" | "responses";

function formatDate(iso: string) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function formatDateTime(iso: string) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function AdminPortalPage() {
  const [tab, setTab] = useState<AdminTab>("users");
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [responses, setResponses] = useState<QuestionnaireSubmission[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null);
  const [userDetail, setUserDetail] = useState<AdminUserDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [selectedResponse, setSelectedResponse] =
    useState<QuestionnaireSubmission | null>(null);
  const [exporting, setExporting] = useState(false);

  async function handleExportExcel() {
    setExporting(true);
    try {
      const res = await api.get("/admin/responses/export", {
        responseType: "blob",
      });
      const blob = new Blob([res.data], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "spendify_questionnaire_responses.xlsx";
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      setError("Could not export Excel sheet. Please try again.");
    } finally {
      setExporting(false);
    }
  }

  async function openUserDetail(u: AdminUser) {
    setSelectedUser(u);
    setUserDetail(null);
    setDetailError("");
    setDetailLoading(true);
    try {
      const res = await api.get<AdminUserDetail>(`/admin/users/${u.id}`);
      setUserDetail(res.data);
    } catch {
      setDetailError("Could not load details for this user.");
    } finally {
      setDetailLoading(false);
    }
  }

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [ovRes, usersRes, respRes] = await Promise.all([
        api.get<AdminOverview>("/admin/overview"),
        api.get<AdminUser[]>("/admin/users"),
        api.get<QuestionnaireSubmission[]>("/admin/responses"),
      ]);
      setOverview(ovRes.data);
      setUsers(Array.isArray(usersRes.data) ? usersRes.data : []);
      setResponses(Array.isArray(respRes.data) ? respRes.data : []);
    } catch {
      setError("Could not load Super Admin portal data. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q),
    );
  }, [users, search]);

  const filteredResponses = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return responses;
    return responses.filter(
      (r) =>
        (r.respondentName || "anonymous").toLowerCase().includes(q) ||
        r.easeOfUse.toLowerCase().includes(q) ||
        r.favoriteFeature.toLowerCase().includes(q) ||
        r.wouldRecommend.toLowerCase().includes(q) ||
        (r.comments || "").toLowerCase().includes(q),
    );
  }, [responses, search]);

  return (
    <div className="space-y-6">
      <div className="page-heading">
        <div>
          <p className="eyebrow">SUPER ADMIN PORTAL</p>
          <h1>
            Platform Administration<span className="title-dot">.</span>
          </h1>
          <p>
            Monitor all registered Spendify users and review public 5-question
            user feedback responses.
          </p>
        </div>
        <div className="heading-actions">
          <Link
            to="/questionnaire"
            className="button secondary"
            target="_blank"
            rel="noreferrer"
          >
            <ExternalLink size={15} />
            <span>Open Questionnaire</span>
          </Link>
          <button
            type="button"
            className="button primary"
            onClick={() => void loadData()}
            disabled={loading}
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
        >
          {error}
        </div>
      )}

      {/* KPI Summary Grid */}
      <section className="kpi-grid" aria-label="Platform summary metrics">
        <div className="kpi-card">
          <div className="kpi-label">
            <span>Registered Users</span>
            <Users size={16} />
          </div>
          <strong>{overview ? overview.totalUsers : "—"}</strong>
          <div className="kpi-bottom">
            <span className="delta">
              {overview ? `${overview.totalSuperAdmins} super admin` : "—"}
            </span>
            <small>Total accounts</small>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>Questionnaire Responses</span>
            <MessageSquareText size={16} />
          </div>
          <strong>{overview ? overview.totalResponses : "—"}</strong>
          <div className="kpi-bottom">
            <small>Top feature: {overview?.topFeature || "—"}</small>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>Avg App Rating</span>
            <Star size={16} />
          </div>
          <strong>
            {overview && overview.totalResponses > 0
              ? `${overview.averageOverall} / 5`
              : "—"}
          </strong>
          <div className="kpi-bottom">
            <small>
              Speed & design:{" "}
              {overview && overview.totalResponses > 0
                ? `${overview.averageDesign} / 5`
                : "—"}
            </small>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>Recommend Rate</span>
            <ThumbsUp size={16} />
          </div>
          <strong>
            {overview && overview.totalResponses > 0
              ? `${overview.recommendRate}%`
              : "—"}
          </strong>
          <div className="kpi-bottom">
            <small>
              {overview ? `${overview.totalTransactions} platform txns` : "—"}
            </small>
          </div>
        </div>
      </section>

      {/* Main Data Panel */}
      <section className="panel overflow-hidden">
        <div className="filter-bar">
          <div className="filter-top flex-wrap">
            <div className="segmented" role="tablist" aria-label="Admin views">
              <button
                type="button"
                role="tab"
                aria-selected={tab === "users"}
                className={tab === "users" ? "selected" : ""}
                onClick={() => {
                  setTab("users");
                  setSearch("");
                }}
              >
                Registered Users ({users.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === "responses"}
                className={tab === "responses" ? "selected" : ""}
                onClick={() => {
                  setTab("responses");
                  setSearch("");
                }}
              >
                User Responses ({responses.length})
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {tab === "responses" && (
                <button
                  type="button"
                  className="button secondary"
                  onClick={() => void handleExportExcel()}
                  disabled={exporting || responses.length === 0}
                >
                  <Download size={14} />
                  <span>{exporting ? "Exporting…" : "Export Excel"}</span>
                </button>
              )}
              <label className="search-field">
                <Search size={15} />
                <input
                  aria-label={
                    tab === "users" ? "Search users" : "Search responses"
                  }
                  placeholder={
                    tab === "users"
                      ? "Search by name, email, or role…"
                      : "Search by name, feature, ease, or comment…"
                  }
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </label>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Loading Super Admin data…
          </div>
        ) : tab === "users" ? (
          <div className="overflow-x-auto">
            {filteredUsers.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No registered users match your search.
              </div>
            ) : (
              <table className="w-full border-collapse text-left text-sm">
                <thead className="table-head">
                  <tr>
                    <th>User</th>
                    <th>Role</th>
                    <th>Currency</th>
                    <th>Transactions</th>
                    <th>Accounts</th>
                    <th>Goals</th>
                    <th>Registered</th>
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.map((u) => {
                    const isAdmin = u.role === "super_admin";
                    return (
                      <tr key={u.id} className="table-row">
                        <td>
                          <div className="flex items-center gap-3">
                            <span className="avatar">
                              {u.fullName?.slice(0, 1).toUpperCase() || "U"}
                            </span>
                            <div>
                              <div className="font-semibold">{u.fullName}</div>
                              <small>{u.email}</small>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
                              isAdmin
                                ? "bg-indigo-100 text-indigo-700"
                                : "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {isAdmin && <ShieldCheck size={13} />}
                            {isAdmin ? "Super Admin" : "User"}
                          </span>
                        </td>
                        <td>{u.currency || "INR"}</td>
                        <td>{u.transactionCount}</td>
                        <td>{u.accountCount}</td>
                        <td>{u.goalCount}</td>
                        <td>{formatDate(u.createdAt)}</td>
                        <td>
                          <button
                            type="button"
                            className="button secondary"
                            onClick={() => void openUserDetail(u)}
                          >
                            <Eye size={14} />
                            <span>View details</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            {filteredResponses.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No questionnaire responses submitted yet.
              </div>
            ) : (
              <table className="w-full border-collapse text-left text-sm">
                <thead className="table-head">
                  <tr>
                    <th>Submitted By</th>
                    <th>Overall</th>
                    <th>Ease of Use</th>
                    <th>Most Useful Feature</th>
                    <th>Speed & Design</th>
                    <th>Recommend</th>
                    <th>Comments</th>
                    <th>Submitted</th>
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredResponses.map((r) => {
                    const recLower = r.wouldRecommend.toLowerCase();
                    const recStyle = recLower.startsWith("yes")
                      ? "bg-emerald-100 text-emerald-700"
                      : recLower.startsWith("maybe")
                        ? "bg-amber-100 text-amber-700"
                        : "bg-rose-100 text-rose-700";
                    const displayName = r.respondentName || "Anonymous";
                    return (
                      <tr key={r.id} className="table-row">
                        <td className="font-medium">
                          <span
                            className="block max-w-[140px] truncate"
                            title={displayName}
                          >
                            {displayName}
                          </span>
                        </td>
                        <td>
                          <span className="inline-flex items-center gap-1 font-semibold">
                            <Star
                              size={14}
                              className="fill-amber-400 text-amber-400"
                            />
                            {r.overallRating} / 5
                          </span>
                        </td>
                        <td className="whitespace-nowrap">{r.easeOfUse}</td>
                        <td>
                          <span
                            className="block max-w-[160px] truncate"
                            title={r.favoriteFeature}
                          >
                            {r.favoriteFeature}
                          </span>
                        </td>
                        <td className="whitespace-nowrap">
                          {r.designSatisfaction} / 5
                        </td>
                        <td>
                          <span
                            className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${recStyle}`}
                          >
                            {r.wouldRecommend}
                          </span>
                        </td>
                        <td>
                          {r.comments ? (
                            <span
                              className="block max-w-[200px] truncate text-xs"
                              title={r.comments}
                            >
                              {r.comments}
                            </span>
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </td>
                        <td className="whitespace-nowrap text-xs">
                          {formatDateTime(r.createdAt)}
                        </td>
                        <td>
                          <button
                            type="button"
                            className="icon-button"
                            aria-label={`View response details from ${displayName}`}
                            title="View full response details"
                            onClick={() => setSelectedResponse(r)}
                          >
                            <Eye size={16} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}
      </section>

      <Dialog
        open={Boolean(selectedUser)}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedUser(null);
            setUserDetail(null);
          }
        }}
        title={selectedUser ? `${selectedUser.fullName} — User Details` : "User Details"}
        description={selectedUser?.email}
      >
        <div className="max-h-[70vh] space-y-5 overflow-y-auto pr-1 text-sm">
          {detailLoading ? (
            <p className="py-6 text-center text-slate-500">
              Loading user details…
            </p>
          ) : detailError ? (
            <p role="alert" className="text-rose-600">
              {detailError}
            </p>
          ) : userDetail ? (
            <>
              {/* Profile Metadata */}
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 p-4 text-xs sm:grid-cols-3">
                <div>
                  <span className="block text-slate-400">Role</span>
                  <strong className="mt-0.5 block">
                    {userDetail.user.role === "super_admin"
                      ? "Super Admin"
                      : "User"}
                  </strong>
                </div>
                <div>
                  <span className="block text-slate-400">Currency</span>
                  <strong className="mt-0.5 block">
                    {userDetail.user.currency || "INR"}
                  </strong>
                </div>
                <div>
                  <span className="block text-slate-400">Phone</span>
                  <strong className="mt-0.5 block">
                    {userDetail.user.phone || "—"}
                  </strong>
                </div>
                <div>
                  <span className="block text-slate-400">Monthly Income Goal</span>
                  <strong className="mt-0.5 block">
                    {userDetail.user.monthlyIncomeGoal ?? 0}
                  </strong>
                </div>
                <div>
                  <span className="block text-slate-400">Fiscal Start Day</span>
                  <strong className="mt-0.5 block">
                    Day {userDetail.user.fiscalStartDay ?? 1}
                  </strong>
                </div>
                <div>
                  <span className="block text-slate-400">Alert Threshold</span>
                  <strong className="mt-0.5 block">
                    {userDetail.user.alertThresholdPct ?? 80}%
                  </strong>
                </div>
                <div className="col-span-2 sm:col-span-3">
                  <span className="block text-slate-400">Bio</span>
                  <span className="mt-0.5 block">
                    {userDetail.user.bio || "No bio provided"}
                  </span>
                </div>
              </div>

              {/* Financial Snapshot */}
              <div className="grid grid-cols-3 gap-3 text-xs">
                <div className="rounded-xl border border-slate-200 p-3">
                  <span className="block text-slate-400">Total Income</span>
                  <strong className="income mt-1 block text-base">
                    {userDetail.summary.totalIncome}
                  </strong>
                </div>
                <div className="rounded-xl border border-slate-200 p-3">
                  <span className="block text-slate-400">Total Expense</span>
                  <strong className="expense mt-1 block text-base">
                    {userDetail.summary.totalExpense}
                  </strong>
                </div>
                <div className="rounded-xl border border-slate-200 p-3">
                  <span className="block text-slate-400">Net Balance</span>
                  <strong className="mt-1 block text-base">
                    {userDetail.summary.netBalance}
                  </strong>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 text-xs">
                <span className="pill">
                  {userDetail.summary.transactionCount} Transactions
                </span>
                <span className="pill">
                  {userDetail.summary.budgetCount} Budgets
                </span>
                <span className="pill">
                  {userDetail.summary.recurringCount} Recurring Bills
                </span>
                <span className="pill">
                  {userDetail.accounts.length} Accounts
                </span>
                <span className="pill">
                  {userDetail.goals.length} Savings Goals
                </span>
              </div>

              {/* Accounts */}
              <div>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Accounts & Wallets ({userDetail.accounts.length})
                </h3>
                {userDetail.accounts.length === 0 ? (
                  <p className="text-xs text-slate-500">No accounts created.</p>
                ) : (
                  <div className="space-y-1.5">
                    {userDetail.accounts.map((a) => (
                      <div
                        key={a.id}
                        className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs"
                      >
                        <div>
                          <strong>{a.name}</strong>{" "}
                          <span className="text-slate-400">({a.accountType})</span>
                        </div>
                        <strong>
                          {a.currency} {a.balance}
                        </strong>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Savings Goals */}
              <div>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Savings Goals ({userDetail.goals.length})
                </h3>
                {userDetail.goals.length === 0 ? (
                  <p className="text-xs text-slate-500">No savings goals set.</p>
                ) : (
                  <div className="space-y-1.5">
                    {userDetail.goals.map((g) => (
                      <div
                        key={g.id}
                        className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs"
                      >
                        <div>
                          <strong>{g.title}</strong>{" "}
                          <span className="text-slate-400">({g.status})</span>
                        </div>
                        <strong>
                          {g.currentAmount} / {g.targetAmount}
                        </strong>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Recent Transactions */}
              <div>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Recent Transactions ({userDetail.recentTransactions.length})
                </h3>
                {userDetail.recentTransactions.length === 0 ? (
                  <p className="text-xs text-slate-500">No transactions yet.</p>
                ) : (
                  <div className="space-y-1.5">
                    {userDetail.recentTransactions.map((t) => (
                      <div
                        key={t.id}
                        className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs"
                      >
                        <div className="min-w-0 pr-3">
                          <strong className="block truncate">
                            {t.description || t.categoryName || "Transaction"}
                          </strong>
                          <span className="text-slate-400">
                            {t.categoryName || "Uncategorized"} ·{" "}
                            {formatDate(t.txnDate)}
                          </span>
                        </div>
                        <strong
                          className={
                            t.categoryType === "income" ? "income" : "expense"
                          }
                        >
                          {t.categoryType === "income" ? "+" : "-"}
                          {t.amount}
                        </strong>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Audit Logs */}
              <div>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Recent Activity Logs ({userDetail.auditLogs.length})
                </h3>
                {userDetail.auditLogs.length === 0 ? (
                  <p className="text-xs text-slate-500">No activity logs.</p>
                ) : (
                  <div className="space-y-1.5">
                    {userDetail.auditLogs.map((log) => (
                      <div
                        key={log.id}
                        className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs"
                      >
                        <span>
                          <strong>{log.action}</strong>{" "}
                          <span className="text-slate-400">({log.ipAddress})</span>
                        </span>
                        <span className="text-slate-400">
                          {formatDateTime(log.createdAt)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : null}
        </div>
      </Dialog>

      {/* Questionnaire Response Details Popup */}
      <Dialog
        open={Boolean(selectedResponse)}
        onOpenChange={(open) => {
          if (!open) setSelectedResponse(null);
        }}
        title={
          selectedResponse
            ? `Response Details — ${selectedResponse.respondentName || "Anonymous"}`
            : "Response Details"
        }
        description={
          selectedResponse
            ? `Submitted on ${formatDateTime(selectedResponse.createdAt)}`
            : undefined
        }
      >
        {selectedResponse && (
          <div className="max-h-[70vh] space-y-4 overflow-y-auto pr-1 text-sm">
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 p-4 text-xs">
              <div>
                <span className="block text-slate-400">Submitted By</span>
                <strong className="mt-0.5 block break-words">
                  {selectedResponse.respondentName || "Anonymous"}
                </strong>
              </div>
              <div>
                <span className="block text-slate-400">Submitted At</span>
                <strong className="mt-0.5 block">
                  {formatDateTime(selectedResponse.createdAt)}
                </strong>
              </div>
            </div>

            <dl className="space-y-3 rounded-xl border border-slate-200 p-4 text-xs">
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-2.5">
                <dt className="text-slate-500">
                  1. Overall, how good is the Spendify app?
                </dt>
                <dd className="inline-flex items-center gap-1 font-semibold">
                  <Star size={14} className="fill-amber-400 text-amber-400" />
                  {selectedResponse.overallRating} / 5
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-2.5">
                <dt className="text-slate-500">
                  2. Ease of navigation & expense tracking
                </dt>
                <dd className="font-semibold">{selectedResponse.easeOfUse}</dd>
              </div>
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-2.5">
                <dt className="text-slate-500">3. Most useful feature</dt>
                <dd className="font-semibold">
                  {selectedResponse.favoriteFeature}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-2.5">
                <dt className="text-slate-500">
                  4. Speed & design satisfaction
                </dt>
                <dd className="font-semibold">
                  {selectedResponse.designSatisfaction} / 5
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-slate-500">
                  5. Would recommend Spendify?
                </dt>
                <dd className="font-semibold">
                  {selectedResponse.wouldRecommend}
                </dd>
              </div>
            </dl>

            <div className="rounded-xl border border-slate-200 p-4">
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Full Comments
              </h3>
              <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
                {selectedResponse.comments || "No additional comments provided."}
              </p>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
