import { auth } from "@clerk/nextjs";
import { notFound } from "next/navigation";
import Interview from "@/components/Interview";
import React from "react";
import prisma from "@/lib/db";

export default async function InterviewPage ({ searchParams }: {
  searchParams: {
    id: string;
  }
}) {
  const { id } = searchParams;

  const { userId } = auth();
  if (!userId || typeof id !== "string" || !/^[a-f0-9]{24}$/i.test(id)) notFound();
  const personal = await prisma.assess.findFirst({ where: { id, userId } });
  if (personal) return <Interview interviewInfo={personal} />;
  const hosted = await prisma.automated_Assess.findUnique({ where: { id } });
  if (!hosted) notFound();
  return <Interview key={id} interviewInfo={hosted} hosted />;
}
