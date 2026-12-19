import { auth } from "@clerk/nextjs";
import { notFound } from "next/navigation";
import React from 'react'
import prisma from "@/lib/db";
import FeedbackDisplay from '@/components/FeedbackDisplay';

type Props = {}

export default async function Feedback ({searchParams}:{
  searchParams:{
    id: string;
  }
}){
  const {id} = searchParams;
  const { userId } = auth();
  if (!userId || typeof id !== "string" || !/^[a-f0-9]{24}$/i.test(id)) notFound();
  const resultInfo = await prisma.automated_Result.findFirst({
    where: { id, OR: [{ userId }, { interviewerId: userId }] },
    include: {
      questions: {
        include: {
          strengths: true,
          improvements: true,
        },
      },
      analytics: true,
    },
  });
  if (!resultInfo) notFound();
  return (
    <div><FeedbackDisplay resultInfo={resultInfo}/></div>
  )
}