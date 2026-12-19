import prisma from "./db";

export async function getReport(id: string, hosted: boolean, userId: string) {
  if (typeof id !== "string" || !/^[0-9a-f]{24}$/i.test(id)) return null;
  const include = {
    questions: {
      include: { strengths: true, improvements: true },
      orderBy: { id: "asc" as const },
    },
    analytics: { orderBy: { id: "asc" as const } },
  };
  return hosted
    ? prisma.automated_Result.findFirst({
        where: { id, OR: [{ userId }, { interviewerId: userId }] },
        include,
      })
    : prisma.result.findFirst({ where: { id, userId }, include });
}

export type Report = NonNullable<Awaited<ReturnType<typeof getReport>>>;
