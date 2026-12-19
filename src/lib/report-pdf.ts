import PDFDocument from "pdfkit";
import path from "node:path";
import type { Report } from "./report";
import { score } from "./score";

export function renderReport(report: Report, hosted: boolean) {
  const doc = new PDFDocument({
    size: "A4",
    margins: { top: 80, bottom: 62, left: 46, right: 46 },
    bufferPages: true,
    autoFirstPage: false,
    font: path.join(
      process.cwd(),
      "node_modules/dejavu-fonts-ttf/ttf/DejaVuSans.ttf",
    ),
  });
  const chunks: Buffer[] = [];
  const result = new Promise<Buffer>((resolve, reject) => {
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });
  doc.registerFont(
    "body",
    path.join(
      process.cwd(),
      "node_modules/dejavu-fonts-ttf/ttf/DejaVuSans.ttf",
    ),
  );
  doc.registerFont(
    "bold",
    path.join(
      process.cwd(),
      "node_modules/dejavu-fonts-ttf/ttf/DejaVuSans-Bold.ttf",
    ),
  );
  const ink = "#15213B",
    accent = "#493ED6";
  const room = (height: number) => {
    if (doc.y + height > 778) doc.addPage();
  };
  function line(value: string, size = 10, color = ink, bold = false, keep = 0) {
    const style = () =>
      doc
        .font(bold ? "bold" : "body")
        .fontSize(size)
        .fillColor(color);
    const opts = { width: 502, lineGap: 3 };
    style();
    room(Math.min(240, doc.heightOfString(value, opts)) + keep);
    style().text(value, 46, doc.y, opts);
    doc.y += 7;
  }
  doc.addPage();
  line(hosted ? "HOSTED INTERVIEW" : "PRACTICE INTERVIEW", 10, accent, true);
  line(report.jobProfile, 21, ink, true);
  line(
    [
      report.companyName,
      report.jobtype,
      new Date(report.createdAt).toLocaleDateString("en-IN", {
        timeZone: "Asia/Kolkata",
        dateStyle: "medium",
      }),
    ].join("   •   "),
  );
  line(report.name, 11, ink, true);
  doc.y += 7;
  line(
    "Overall score   " + (score(report.analytics) ?? "—") + " / 10",
    16,
    accent,
    true,
    42,
  );
  for (const a of report.analytics) {
    room(28);
    const y = doc.y;
    doc.roundedRect(265, y + 4, 210, 6, 3).fill("#E4E7F3");
    const w = Math.min(210, (210 * a.points) / (a.maxPoints || 1));
    if (w > 0) doc.rect(265, y + 4, w, 6).fill(accent);
    doc
      .font("bold")
      .fontSize(10)
      .fillColor(ink)
      .text(a.points + " / " + a.maxPoints, 490, y, { lineBreak: false });
    doc.font("body").text(a.parameter, 46, y, { width: 205 });
    doc.y += 10;
  }
  line("Interview summary", 14, ink, true, 46);
  line(report.overview);
  for (const [i, q] of Array.from(report.questions.entries())) {
    doc.y += 14;
    room(270);
    line(
      "QUESTION " + (i + 1) + " OF " + report.questions.length,
      10,
      accent,
      true,
      75,
    );
    line(q.question, 14, ink, true, 46);
    line("Candidate answer", 10, "#475569", true, 27);
    line(q.answer);
    for (const [title, items, color] of [
      ["Strengths", q.strengths, "#047857"],
      ["What to improve", q.improvements, "#A04B0C"],
    ] as const) {
      line(title, 12, color, true, 52);
      if (!items.length) line("None recorded for this answer.");
      for (const item of items) {
        line(item.feedbackHeading, 10, ink, true, 30);
        line(item.feedback);
      }
    }
  }
  const total = doc.bufferedPageRange().count;
  for (let i = 0; i < total; i++) {
    doc.switchToPage(i);
    doc.rect(0, 0, 596, 5).fill(accent);
    doc
      .font("bold")
      .fontSize(14)
      .fillColor(accent)
      .text("Selectify.AI", 46, 31, { lineBreak: false });
    doc
      .font("body")
      .fontSize(9)
      .fillColor("#475569")
      .text("INTERVIEW REPORT     /     " + (i + 1) + " of " + total, 399, 35, {
        lineBreak: false,
      });
    doc.text("Private   •   AI-generated feedback", 46, 803, {
      lineBreak: false,
    });
  }
  doc.end();
  return result;
}
