import { auth } from "@clerk/nextjs";
import { notFound } from "next/navigation";
import { getReport } from "@/lib/report";
import FeedbackDisplay from "@/components/FeedbackDisplay";

export default async function Feedback({
  searchParams,
}: {
  searchParams: { id: string };
}) {
  const { userId } = auth();
  if (!userId) notFound();
  const hosted = false;
  const report = await getReport(searchParams.id, hosted, userId);
  if (!report) notFound();
  return (
    <FeedbackDisplay
      report={report}
      hosted={hosted}
      owner={report.userId === userId}
    />
  );
}
