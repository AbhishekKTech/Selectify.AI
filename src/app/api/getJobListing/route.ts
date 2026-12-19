import { NextResponse } from "next/server";

export const revalidate = 21600;

type Job = {
  id: number; title: string; company_name: string; url: string;
  tags?: string[]; category: string; job_type: string;
  candidate_required_location: string; description: string;
};

export async function GET() {
  try {
    const response = await fetch("https://remotive.com/api/remote-jobs?limit=30", {
      next: { revalidate: 21600 }, signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw new Error("Feed unavailable");
    const { jobs }: { jobs: Job[] } = await response.json();
    return NextResponse.json(jobs.filter(j => j.url.startsWith("https://remotive.com/")).map(j => ({
      id: String(j.id), title: j.title, company: j.company_name,
      technologies: j.tags?.length ? j.tags : [j.category], main_technology: j.category,
      job_type: j.job_type?.replace(/_/g, " ") || "Remote",
      location_iso: j.candidate_required_location, apply_url: j.url,
      description: j.description.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 1000),
    })));
  } catch {
    return NextResponse.json({ error: "Feed unavailable" }, { status: 502 });
  }
}
