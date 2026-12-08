"use client";

import React, { useMemo, useState } from "react";
import {
  Bookmark,
  Check,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  LogIn,
  LogOut,
  Moon,
  Search,
  Shuffle,
  StickyNote,
  Sun,
  User as UserIcon,
} from "lucide-react";
import type {
  Difficulty,
  LinkValue,
  Problem,
  ProgressMap,
  Step,
  UserSession,
} from "@/lib/types";
import AuthModal from "./AuthModal";
import NoteModal from "./NoteModal";

interface DsaSheetClientProps {
  steps: Step[];
  initialUser: UserSession | null;
  initialProgress: ProgressMap;
}

type StatusFilter = "all" | "solved" | "unsolved" | "bookmarked" | "noted";
type DifficultyFilter = "All" | Difficulty;

function renderGfgLinks(gfgLink: LinkValue) {
  if (!gfgLink) return null;
  if (typeof gfgLink === "string") {
    return (
      <a
        href={gfgLink}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 rounded border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-0.5 text-xs font-medium text-emerald-700 hover:border-emerald-500/50 dark:text-emerald-400"
      >
        GFG
        <ExternalLink className="h-3 w-3 opacity-70" />
      </a>
    );
  }
  return Object.entries(gfgLink).map(([lang, url]) => (
    <a
      key={lang}
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 rounded border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-0.5 text-xs font-medium text-emerald-700 hover:border-emerald-500/50 dark:text-emerald-400"
    >
      GFG ({lang})
      <ExternalLink className="h-3 w-3 opacity-70" />
    </a>
  ));
}

function difficultyClass(diff: Difficulty) {
  switch (diff) {
    case "Easy":
      return "text-emerald-700 bg-emerald-500/10 dark:text-emerald-400";
    case "Medium":
      return "text-amber-700 bg-amber-500/10 dark:text-amber-400";
    case "Hard":
      return "text-red-700 bg-red-500/10 dark:text-red-400";
  }
}

export default function DsaSheetClient({
  steps,
  initialUser,
  initialProgress,
}: DsaSheetClientProps) {
  const [user, setUser] = useState<UserSession | null>(initialUser);
  const [progress, setProgress] = useState<ProgressMap>(initialProgress);
  const [search, setSearch] = useState("");
  const [diffFilter, setDiffFilter] = useState<DifficultyFilter>("All");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [openSteps, setOpenSteps] = useState<Record<number, boolean>>({ 1: true });
  const [openSubSteps, setOpenSubSteps] = useState<Record<string, boolean>>({
    "1-1": true,
  });
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [authReason, setAuthReason] = useState<string | null>(null);
  const [noteProblem, setNoteProblem] = useState<Problem | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const stats = useMemo(() => {
    let total = 0;
    let solved = 0;
    let bookmarked = 0;
    const byDiff = {
      Easy: { total: 0, solved: 0 },
      Medium: { total: 0, solved: 0 },
      Hard: { total: 0, solved: 0 },
    };

    for (const step of steps) {
      for (const sub of step.subSteps) {
        for (const p of sub.problems) {
          total++;
          byDiff[p.difficulty].total++;
          const entry = progress[p.id];
          if (entry?.solved) {
            solved++;
            byDiff[p.difficulty].solved++;
          }
          if (entry?.bookmarked) bookmarked++;
        }
      }
    }

    return { total, solved, bookmarked, byDiff };
  }, [steps, progress]);

  const filteredSteps = useMemo(() => {
    const q = search.trim().toLowerCase();
    return steps
      .map((step) => {
        const subSteps = step.subSteps
          .map((sub) => {
            const problems = sub.problems.filter((p) => {
              if (q && !p.title.toLowerCase().includes(q)) return false;
              if (diffFilter !== "All" && p.difficulty !== diffFilter)
                return false;
              const entry = progress[p.id];
              if (statusFilter === "solved" && !entry?.solved) return false;
              if (statusFilter === "unsolved" && entry?.solved) return false;
              if (statusFilter === "bookmarked" && !entry?.bookmarked)
                return false;
              if (statusFilter === "noted" && !entry?.note?.trim()) return false;
              return true;
            });
            return { ...sub, problems };
          })
          .filter((sub) => sub.problems.length > 0);

        return { ...step, subSteps };
      })
      .filter((step) => step.subSteps.length > 0);
  }, [steps, search, diffFilter, statusFilter, progress]);

  function toggleTheme() {
    const isDark = document.documentElement.classList.toggle("dark");
    try {
      localStorage.setItem("a2z_theme", isDark ? "dark" : "light");
    } catch {
      // ignore storage errors
    }
  }

  function requireAuth(reason: string): boolean {
    if (user) return true;
    setAuthReason(reason);
    setAuthOpen(true);
    return false;
  }

  async function handleAuthSuccess(loggedInUser: UserSession) {
    setUser(loggedInUser);
    setAuthReason(null);
    setErrorBanner(null);
    try {
      const res = await fetch("/api/progress");
      if (res.ok) {
        const data = await res.json();
        setProgress(data.progress || {});
      }
    } catch {
      setErrorBanner("Signed in, but failed to load saved progress.");
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setProgress({});
  }

  async function patchProgress(
    problemId: string,
    patch: Partial<{ solved: boolean; bookmarked: boolean; note: string }>
  ) {
    setErrorBanner(null);
    const prev = progress[problemId] || {
      solved: false,
      bookmarked: false,
      note: "",
    };
    const next = { ...prev, ...patch };

    setProgress((curr) => ({ ...curr, [problemId]: next }));

    try {
      const res = await fetch("/api/progress", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ problemId, ...patch }),
      });

      if (!res.ok) {
        if (res.status === 401) {
          setUser(null);
          setAuthReason("Your session expired. Please sign in again.");
          setAuthOpen(true);
        } else {
          setErrorBanner("Could not save changes to database.");
        }
        setProgress((curr) => ({ ...curr, [problemId]: prev }));
      }
    } catch {
      setErrorBanner("Network error while saving.");
      setProgress((curr) => ({ ...curr, [problemId]: prev }));
    }
  }

  function handleToggleSolved(problemId: string) {
    if (!requireAuth("Sign in to track your solved problems.")) return;
    const current = Boolean(progress[problemId]?.solved);
    patchProgress(problemId, { solved: !current });
  }

  function handleToggleBookmark(problemId: string) {
    if (!requireAuth("Sign in to bookmark problems for revision.")) return;
    const current = Boolean(progress[problemId]?.bookmarked);
    patchProgress(problemId, { bookmarked: !current });
  }

  function handleOpenNote(problem: Problem) {
    if (!requireAuth("Sign in to write and save personal notes.")) return;
    setNoteProblem(problem);
  }

  function handlePickRandom() {
    const candidates: Array<{ stepNo: number; subStepNo: number; id: string }> =
      [];
    for (const step of filteredSteps) {
      for (const sub of step.subSteps) {
        for (const p of sub.problems) {
          if (!progress[p.id]?.solved) {
            candidates.push({
              stepNo: step.stepNo,
              subStepNo: sub.subStepNo,
              id: p.id,
            });
          }
        }
      }
    }
    if (candidates.length === 0) return;
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    setOpenSteps((s) => ({ ...s, [pick.stepNo]: true }));
    setOpenSubSteps((s) => ({
      ...s,
      [`${pick.stepNo}-${pick.subStepNo}`]: true,
    }));
    setHighlightedId(pick.id);

    setTimeout(() => {
      const el = document.getElementById(`problem-${pick.id}`);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 60);
    setTimeout(() => setHighlightedId(null), 2500);
  }

  const allExpanded =
    filteredSteps.length > 0 &&
    filteredSteps.every((s) => Boolean(openSteps[s.stepNo]));

  function toggleAllSteps() {
    if (allExpanded) {
      setOpenSteps({});
      setOpenSubSteps({});
    } else {
      const nextSteps: Record<number, boolean> = {};
      const nextSubs: Record<string, boolean> = {};
      for (const s of filteredSteps) {
        nextSteps[s.stepNo] = true;
        for (const sub of s.subSteps) {
          nextSubs[`${s.stepNo}-${sub.subStepNo}`] = true;
        }
      }
      setOpenSteps(nextSteps);
      setOpenSubSteps(nextSubs);
    }
  }

  const pct =
    stats.total > 0 ? Math.round((stats.solved / stats.total) * 100) : 0;

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--surface)]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-block h-2.5 w-2.5 rounded-sm bg-[var(--accent)]" />
            <h1 className="text-base font-bold tracking-tight sm:text-lg">
              Striver&apos;s A2Z DSA Sheet
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-md border border-[var(--border)] p-2 text-[var(--text-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)]"
              aria-label="Toggle theme"
              title="Toggle light/dark theme"
            >
              <Sun className="hidden h-4 w-4 dark:block" />
              <Moon className="block h-4 w-4 dark:hidden" />
            </button>

            {user ? (
              <div className="flex items-center gap-2">
                <span className="hidden items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-1.5 text-xs font-medium sm:inline-flex">
                  <UserIcon className="h-3.5 w-3.5 text-[var(--accent)]" />
                  {user.name}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--surface-muted)]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setAuthReason(null);
                  setAuthOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-md bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-white hover:bg-[var(--accent-hover)]"
              >
                <LogIn className="h-3.5 w-3.5" />
                Sign In
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
        {errorBanner && (
          <div className="mb-4 flex items-center justify-between rounded-md border border-red-500/30 bg-red-500/10 px-4 py-2 text-xs text-red-700 dark:text-red-300">
            <span>{errorBanner}</span>
            <button
              type="button"
              onClick={() => setErrorBanner(null)}
              className="underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Progress Overview */}
        <section className="mb-6 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-[220px] flex-1">
              <div className="mb-1.5 flex items-baseline justify-between">
                <span className="text-sm font-semibold">Total Progress</span>
                <span className="tabular-nums text-sm font-semibold">
                  {stats.solved} / {stats.total}{" "}
                  <span className="text-xs font-normal text-[var(--text-muted)]">
                    ({pct}%)
                  </span>
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]">
                <div
                  className="h-full rounded-full bg-[var(--accent)] transition-all duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
              <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5">
                <span className="font-medium text-emerald-700 dark:text-emerald-400">
                  Easy:
                </span>{" "}
                {stats.byDiff.Easy.solved}/{stats.byDiff.Easy.total}
              </div>
              <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5">
                <span className="font-medium text-amber-700 dark:text-amber-400">
                  Medium:
                </span>{" "}
                {stats.byDiff.Medium.solved}/{stats.byDiff.Medium.total}
              </div>
              <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5">
                <span className="font-medium text-red-700 dark:text-red-400">
                  Hard:
                </span>{" "}
                {stats.byDiff.Hard.solved}/{stats.byDiff.Hard.total}
              </div>
              <button
                type="button"
                onClick={() =>
                  setStatusFilter((s) =>
                    s === "bookmarked" ? "all" : "bookmarked"
                  )
                }
                className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 font-medium transition ${
                  statusFilter === "bookmarked"
                    ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                    : "border-[var(--border)] bg-[var(--bg)] hover:bg-[var(--surface-muted)]"
                }`}
              >
                <Bookmark className="h-3.5 w-3.5" />
                Bookmarked: {stats.bookmarked}
              </button>
            </div>
          </div>
        </section>

        {/* Filter Bar */}
        <section className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search problems..."
                className="w-full rounded-md border border-[var(--border)] bg-[var(--surface)] py-1.5 pl-9 pr-3 text-sm outline-none focus:border-[var(--accent)]"
              />
            </div>

            <select
              value={diffFilter}
              onChange={(e) =>
                setDiffFilter(e.target.value as DifficultyFilter)
              }
              aria-label="Filter by difficulty"
              className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-sm outline-none focus:border-[var(--accent)]"
            >
              <option value="All">All Difficulties</option>
              <option value="Easy">Easy</option>
              <option value="Medium">Medium</option>
              <option value="Hard">Hard</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              aria-label="Filter by status"
              className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-sm outline-none focus:border-[var(--accent)]"
            >
              <option value="all">All Status</option>
              <option value="unsolved">Unsolved</option>
              <option value="solved">Solved</option>
              <option value="bookmarked">Bookmarked</option>
              <option value="noted">Has Notes</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePickRandom}
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--surface-muted)]"
            >
              <Shuffle className="h-3.5 w-3.5" />
              Pick Random
            </button>
            <button
              type="button"
              onClick={toggleAllSteps}
              className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--surface-muted)]"
            >
              {allExpanded ? "Collapse All" : "Expand All"}
            </button>
          </div>
        </section>

        {/* Steps Accordion */}
        <section className="space-y-3">
          {filteredSteps.length === 0 ? (
            <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--text-muted)]">
              No problems match your current filters.
            </div>
          ) : (
            filteredSteps.map((step) => {
              let stepTotal = 0;
              let stepSolved = 0;
              for (const sub of step.subSteps) {
                for (const p of sub.problems) {
                  stepTotal++;
                  if (progress[p.id]?.solved) stepSolved++;
                }
              }
              const stepPct =
                stepTotal > 0 ? Math.round((stepSolved / stepTotal) * 100) : 0;
              const isStepOpen = Boolean(openSteps[step.stepNo]) || Boolean(search.trim());

              return (
                <div
                  key={step.stepNo}
                  className="overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface)]"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setOpenSteps((s) => ({
                        ...s,
                        [step.stepNo]: !isStepOpen,
                      }))
                    }
                    className="flex w-full items-center justify-between gap-4 px-4 py-3 text-left hover:bg-[var(--surface-muted)]/60"
                  >
                    <div className="flex items-center gap-2.5">
                      {isStepOpen ? (
                        <ChevronDown className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                      ) : (
                        <ChevronRight className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                      )}
                      <span className="text-sm font-semibold sm:text-base">
                        Step {step.stepNo}: {step.stepTitle}
                      </span>
                    </div>

                    <div className="flex shrink-0 items-center gap-3">
                      <div className="hidden h-2 w-24 overflow-hidden rounded-full bg-[var(--surface-muted)] sm:block">
                        <div
                          className="h-full rounded-full bg-[var(--accent)] transition-all"
                          style={{ width: `${stepPct}%` }}
                        />
                      </div>
                      <span className="tabular-nums text-xs font-medium text-[var(--text-muted)]">
                        {stepSolved} / {stepTotal}
                      </span>
                    </div>
                  </button>

                  {isStepOpen && (
                    <div className="border-t border-[var(--border)] bg-[var(--bg)]/40 p-3 space-y-2.5">
                      {step.subSteps.map((sub) => {
                        const subKey = `${step.stepNo}-${sub.subStepNo}`;
                        const subTotal = sub.problems.length;
                        const subSolved = sub.problems.filter(
                          (p) => progress[p.id]?.solved
                        ).length;
                        const isSubOpen =
                          Boolean(openSubSteps[subKey]) ||
                          Boolean(search.trim());

                        return (
                          <div
                            key={subKey}
                            className="overflow-hidden rounded-md border border-[var(--border)] bg-[var(--surface)]"
                          >
                            <button
                              type="button"
                              onClick={() =>
                                setOpenSubSteps((s) => ({
                                  ...s,
                                  [subKey]: !isSubOpen,
                                }))
                              }
                              className="flex w-full items-center justify-between gap-4 px-3.5 py-2.5 text-left hover:bg-[var(--surface-muted)]/50"
                            >
                              <div className="flex items-center gap-2">
                                {isSubOpen ? (
                                  <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                                ) : (
                                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                                )}
                                <span className="text-sm font-medium">
                                  {sub.subStepTitle}
                                </span>
                              </div>
                              <span className="tabular-nums text-xs text-[var(--text-muted)]">
                                {subSolved} / {subTotal}
                              </span>
                            </button>

                            {isSubOpen && (
                              <div className="overflow-x-auto border-t border-[var(--border)]">
                                <table className="w-full border-collapse text-left text-sm">
                                  <thead>
                                    <tr className="border-b border-[var(--border)] bg-[var(--surface-muted)]/60 text-xs font-medium text-[var(--text-muted)]">
                                      <th className="w-12 px-3 py-2 text-center">
                                        Status
                                      </th>
                                      <th className="px-3 py-2">Problem</th>
                                      <th className="px-3 py-2">Practice</th>
                                      <th className="w-24 px-3 py-2">
                                        Difficulty
                                      </th>
                                      <th className="w-16 px-3 py-2 text-center">
                                        Note
                                      </th>
                                      <th className="w-16 px-3 py-2 text-center">
                                        Revision
                                      </th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-[var(--border)]">
                                    {sub.problems.map((p) => {
                                      const entry = progress[p.id];
                                      const isSolved = Boolean(entry?.solved);
                                      const isBookmarked = Boolean(
                                        entry?.bookmarked
                                      );
                                      const hasNote = Boolean(
                                        entry?.note?.trim()
                                      );
                                      const isHighlighted =
                                        highlightedId === p.id;

                                      return (
                                        <tr
                                          key={p.id}
                                          id={`problem-${p.id}`}
                                          className={`transition-colors ${
                                            isHighlighted
                                              ? "bg-orange-500/15"
                                              : isSolved
                                                ? "bg-emerald-500/[0.04]"
                                                : "hover:bg-[var(--surface-muted)]/40"
                                          }`}
                                        >
                                          <td className="px-3 py-2.5 text-center">
                                            <button
                                              type="button"
                                              onClick={() =>
                                                handleToggleSolved(p.id)
                                              }
                                              aria-label={`Mark ${p.title} as ${
                                                isSolved ? "unsolved" : "solved"
                                              }`}
                                              className={`inline-flex h-5 w-5 items-center justify-center rounded border transition ${
                                                isSolved
                                                  ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                                                  : "border-[var(--border)] bg-[var(--bg)] hover:border-[var(--accent)]"
                                              }`}
                                            >
                                              {isSolved && (
                                                <Check className="h-3.5 w-3.5 stroke-[3]" />
                                              )}
                                            </button>
                                          </td>

                                          <td className="px-3 py-2.5 font-medium">
                                            <span
                                              className={
                                                isSolved
                                                  ? "text-[var(--text-muted)] line-through decoration-[var(--border)]"
                                                  : ""
                                              }
                                            >
                                              {p.title}
                                            </span>
                                          </td>

                                          <td className="px-3 py-2.5">
                                            <div className="flex flex-wrap items-center gap-1.5">
                                              {p.lcLink && (
                                                <a
                                                  href={p.lcLink}
                                                  target="_blank"
                                                  rel="noopener noreferrer"
                                                  className="inline-flex items-center gap-1 rounded border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-0.5 text-xs font-medium text-amber-700 hover:border-amber-500/50 dark:text-amber-400"
                                                >
                                                  LC
                                                  <ExternalLink className="h-3 w-3 opacity-70" />
                                                </a>
                                              )}
                                              {renderGfgLinks(p.gfgLink)}
                                              {p.cnLink && (
                                                <a
                                                  href={p.cnLink}
                                                  target="_blank"
                                                  rel="noopener noreferrer"
                                                  className="inline-flex items-center gap-1 rounded border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-0.5 text-xs font-medium text-sky-700 hover:border-sky-500/50 dark:text-sky-400"
                                                >
                                                  Code360
                                                  <ExternalLink className="h-3 w-3 opacity-70" />
                                                </a>
                                              )}
                                              {!p.lcLink &&
                                                !p.gfgLink &&
                                                !p.cnLink && (
                                                  <span className="text-xs text-[var(--text-muted)]">
                                                    —
                                                  </span>
                                                )}
                                            </div>
                                          </td>

                                          <td className="px-3 py-2.5">
                                            <span
                                              className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${difficultyClass(
                                                p.difficulty
                                              )}`}
                                            >
                                              {p.difficulty}
                                            </span>
                                          </td>

                                          <td className="px-3 py-2.5 text-center">
                                            <button
                                              type="button"
                                              onClick={() => handleOpenNote(p)}
                                              title={
                                                hasNote
                                                  ? "Edit note"
                                                  : "Add note"
                                              }
                                              aria-label={`Note for ${p.title}`}
                                              className={`inline-flex rounded p-1.5 transition ${
                                                hasNote
                                                  ? "text-amber-600 bg-amber-500/10 hover:bg-amber-500/20 dark:text-amber-400"
                                                  : "text-[var(--text-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)]"
                                              }`}
                                            >
                                              <StickyNote className="h-4 w-4" />
                                            </button>
                                          </td>

                                          <td className="px-3 py-2.5 text-center">
                                            <button
                                              type="button"
                                              onClick={() =>
                                                handleToggleBookmark(p.id)
                                              }
                                              title={
                                                isBookmarked
                                                  ? "Remove bookmark"
                                                  : "Bookmark for revision"
                                              }
                                              aria-label={`Bookmark ${p.title}`}
                                              className={`inline-flex rounded p-1.5 transition ${
                                                isBookmarked
                                                  ? "text-[var(--accent)] bg-orange-500/10 hover:bg-orange-500/20"
                                                  : "text-[var(--text-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)]"
                                              }`}
                                            >
                                              <Bookmark
                                                className={`h-4 w-4 ${
                                                  isBookmarked
                                                    ? "fill-current"
                                                    : ""
                                                }`}
                                              />
                                            </button>
                                          </td>
                                        </tr>
                                      );
                                    })}
                                  </tbody>
                                </table>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </section>
      </main>

      <AuthModal
        open={authOpen}
        reason={authReason}
        onClose={() => setAuthOpen(false)}
        onSuccess={handleAuthSuccess}
      />

      <NoteModal
        key={noteProblem?.id ?? "closed"}
        problem={noteProblem}
        initialNote={noteProblem ? progress[noteProblem.id]?.note || "" : ""}
        onClose={() => setNoteProblem(null)}
        onSave={async (problemId, note) => {
          await patchProgress(problemId, { note });
        }}
      />
    </div>
  );
}
