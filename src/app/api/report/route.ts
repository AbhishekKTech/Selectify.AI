import { auth } from "@clerk/nextjs";
import { z } from "zod";
import nodemailer from "nodemailer";
import prisma from "@/lib/db";
import { getReport } from "@/lib/report";
import { renderReport } from "@/lib/report-pdf";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const filename = "Selectify-interview-report.pdf";
const fail = (error: string, status: number) =>
  Response.json({ error }, { status });

export async function GET(req: Request) {
  const { userId } = auth();
  if (!userId) return fail("Sign in required.", 401);
  const params = new URL(req.url).searchParams;
  const hosted = params.get("hosted") === "true";
  const report = await getReport(params.get("id") || "", hosted, userId);
  if (!report) return fail("Report unavailable.", 404);
  const pdf = await renderReport(report, hosted);
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'attachment; filename="' + filename + '"',
      "Cache-Control": "private, no-store",
    },
  });
}

const requestSchema = z.object({
  id: z.string().regex(/^[0-9a-f]{24}$/i),
  hosted: z.boolean(),
  email: z
    .string()
    .trim()
    .email()
    .max(254)
    .regex(/^[^,;<>\s]+$/),
});

export async function POST(req: Request) {
  const { userId } = auth();
  if (!userId) return fail("Sign in required.", 401);
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    return fail("Expected JSON.", 415);
  const input = requestSchema.safeParse(await req.json().catch(() => null));
  if (!input.success) return fail("Enter one valid email address.", 400);
  const { id, hosted, email } = input.data;
  const report = await getReport(id, hosted, userId);
  if (!report || report.userId !== userId)
    return fail("Report unavailable.", 404);

  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS?.replace(/\s/g, "");
  if (!user || !pass)
    return fail(
      "Email delivery is not configured yet. You can download the PDF.",
      503,
    );

  // Atomic per-account limit across serverless instances.
  const hour = Math.floor(Date.now() / 3600000);
  try {
    await prisma.reportQuota.upsert({
      where: { id: userId },
      create: { id: userId, hour, count: 0 },
      update: {},
    });
    await prisma.reportQuota.updateMany({
      where: { id: userId, hour: { lt: hour } },
      data: { hour, count: 0 },
    });
    const slot = await prisma.reportQuota.updateMany({
      where: { id: userId, hour, count: { lt: 5 } },
      data: { count: { increment: 1 } },
    });
    if (!slot.count)
      return fail(
        "Hourly email limit reached. Download the PDF or try again later.",
        429,
      );
    const transport = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: { user, pass },
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 15000,
      disableFileAccess: true,
      disableUrlAccess: true,
    });
    const info = await transport.sendMail({
      from: { name: "Selectify.AI", address: user },
      to: { name: "", address: email },
      subject: "Your Selectify.AI interview report",
      text: "Your interview report is attached. It includes the skill scores, summary, answers and feedback for each question. Please keep this private.",
      attachments: [
        {
          filename,
          content: await renderReport(report, hosted),
          contentType: "application/pdf",
        },
      ],
    });
    if (!info.accepted.length) throw Error("Recipient rejected");
    return Response.json({ sent: true });
  } catch {
    return fail(
      "Email could not be sent. Please download the PDF or try again later.",
      502,
    );
  }
}
