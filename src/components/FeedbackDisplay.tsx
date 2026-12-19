"use client";

import { useState, type FormEvent } from "react";
import { useUser } from "@clerk/nextjs";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  Download,
  Mail,
  Target,
} from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "./ui/dialog";
import type { Report } from "@/lib/report";
import { score } from "@/lib/score";

function ReportActions({
  id,
  hosted,
  owner,
}: {
  id: string;
  hosted: boolean;
  owner: boolean;
}) {
  const { user } = useUser();
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState("");
  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("email")).trim();
    setPending(true);
    setStatus("");
    try {
      const res = await fetch("/api/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, hosted, email }),
      });
      const data = await res.json();
      setStatus(
        res.ok && data.sent
          ? "Report sent to " + email
          : data.error || "Could not send. Please retry.",
      );
    } catch {
      setStatus(
        "Could not confirm delivery. Check your inbox before retrying.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" asChild>
        <a href={"/api/report?id=" + id + "&hosted=" + hosted}>
          <Download size={16} className="mr-2" />
          Download PDF
        </a>
      </Button>
      {owner && (
        <Dialog onOpenChange={() => setStatus("")}>
          <DialogTrigger asChild>
            <Button className="bg-indigo-600 text-white hover:bg-indigo-700">
              <Mail size={16} className="mr-2" />
              Email report
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Email your interview report</DialogTitle>
              <DialogDescription>
                The attached PDF includes your scores, full answers and
                feedback. Check the address before sending.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={send} className="space-y-3">
              <label htmlFor="recipient" className="text-sm font-medium">
                Recipient email
              </label>
              <Input
                id="recipient"
                name="email"
                type="email"
                required
                maxLength={254}
                defaultValue={user?.primaryEmailAddress?.emailAddress}
                disabled={pending}
                onChange={() => setStatus("")}
              />
              <p role="status" className="break-words text-sm">
                {status}
              </p>
              <Button
                disabled={pending}
                className="w-full bg-indigo-600 text-white hover:bg-indigo-700"
              >
                {pending ? "Sending…" : "Send PDF report"}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

const panel = "rounded-2xl border bg-card shadow-sm";
export default function FeedbackDisplay({
  report,
  hosted,
  owner,
}: {
  report: Report;
  hosted: boolean;
  owner: boolean;
}) {
  const average = score(report.analytics);
  const date = new Date(report.createdAt).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 [overflow-wrap:anywhere] sm:px-8">
      <Link
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        href={owner ? "/dashboard" : "/rankedAssessments"}
      >
        <ArrowLeft size={16} />
        Back to {owner ? "dashboard" : "rankings"}
      </Link>
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-indigo-600 dark:text-indigo-300">
            {hosted ? "Hosted" : "Practice"} interview report
          </p>
          <h1 className="text-3xl font-bold tracking-tight">
            {report.jobProfile}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {report.companyName} · {report.jobtype} · {date}
          </p>
        </div>
        <ReportActions id={report.id} hosted={hosted} owner={owner} />
      </header>
      <section className="grid gap-4 md:grid-cols-[1fr_2.4fr]">
        <div className="flex flex-col justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-indigo-950 p-7 text-white">
          <h2 className="font-medium text-indigo-100">Overall score</h2>
          <p className="my-4 text-5xl font-bold tabular-nums">
            {average ?? "—"}
            <span className="text-xl font-normal text-indigo-200"> / 10</span>
          </p>
          <p className="text-sm text-indigo-100">
            {average
              ? "Average across " + report.analytics.length + " skills"
              : "No scores available"}
          </p>
        </div>
        <div className={panel + " p-6"}>
          <h2 className="mb-4 text-lg font-semibold">Skill breakdown</h2>
          <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
            {report.analytics.map((a) => (
              <div key={a.id}>
                <div className="mb-2 flex justify-between gap-2 text-sm">
                  <span>{a.parameter}</span>
                  <strong>
                    {a.points}/{a.maxPoints}
                  </strong>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-indigo-500"
                    style={{
                      width:
                        Math.min(100, (100 * a.points) / (a.maxPoints || 1)) +
                        "%",
                    }}
                  />
                </div>
              </div>
            ))}
            {!report.analytics.length && <p>No skill scores recorded.</p>}
          </div>
        </div>
      </section>
      <section className={panel + " p-6"}>
        <h2 className="mb-3 text-lg font-semibold">Interview summary</h2>
        <p className="whitespace-pre-line text-sm leading-7 text-slate-700 dark:text-slate-200">
          {report.overview}
        </p>
      </section>
      <h2 className="pt-2 text-xl font-semibold">
        Question review{" "}
        <span className="text-sm font-normal text-muted-foreground">
          ({report.questions.length})
        </span>
      </h2>
      {report.questions.map((q, i) => (
        <details key={q.id} open={i === 0} className={panel + " group"}>
          <summary className="flex cursor-pointer list-none items-center gap-4 p-5">
            <span className="rounded-lg bg-indigo-50 px-3 py-2 text-sm font-semibold text-indigo-700">
              Q{i + 1}
            </span>
            <span className="flex-1 font-semibold">{q.question}</span>
            <ChevronDown className="shrink-0 group-open:rotate-180" size={18} />
          </summary>
          <div className="space-y-5 border-t p-5">
            <div>
              <h3 className="mb-2 text-sm font-semibold text-muted-foreground">
                {owner ? "Your answer" : "Candidate answer"}
              </h3>
              <p className="whitespace-pre-wrap text-sm leading-6">
                {q.answer}
              </p>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {[true, false].map((positive) => {
                const items = positive ? q.strengths : q.improvements;
                return (
                  <section
                    key={String(positive)}
                    className={
                      positive
                        ? "rounded-xl bg-emerald-500/10 p-5"
                        : "rounded-xl bg-amber-500/10 p-5"
                    }
                  >
                    <h3 className="flex items-center gap-2 font-semibold">
                      {positive ? (
                        <>
                          <CheckCircle2
                            size={18}
                            className="text-emerald-600"
                          />
                          Strengths
                        </>
                      ) : (
                        <>
                          <Target size={18} className="text-amber-600" />
                          What to improve
                        </>
                      )}
                    </h3>
                    {items.map((item) => (
                      <div key={item.id} className="mt-4 text-sm leading-6">
                        <strong>{item.feedbackHeading}</strong>
                        <p>{item.feedback}</p>
                      </div>
                    ))}
                    {!items.length && (
                      <p className="mt-3 text-sm">
                        {positive
                          ? "This answer didn’t show a specific strength."
                          : "No improvements were recorded for this answer."}
                      </p>
                    )}
                  </section>
                );
              })}
            </div>
          </div>
        </details>
      ))}
      <div className="flex flex-wrap items-center justify-between gap-4 border-t py-5">
        <p className="text-sm text-muted-foreground">
          AI-generated feedback · Selectify.AI
        </p>
        <ReportActions id={report.id} hosted={hosted} owner={owner} />
      </div>
    </main>
  );
}
