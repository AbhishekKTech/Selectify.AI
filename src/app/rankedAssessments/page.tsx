import { auth, clerkClient } from "@clerk/nextjs";
import { Metadata } from "next";
import React from 'react';
import prisma from "@/lib/db";
import { Medal } from "lucide-react";
import RankedDisplay from "@/components/RankedDisplay";

export const metadata: Metadata = {
  title: 'Selectify.AI  - Ranking Page'
}

type Props = {}

const RankedAssessments = async (props: Props) => {
  const {userId} = auth();
  if (!userId) throw Error("Sign in required");
  const EveryResult = await prisma.automated_Result.findMany({
    where: { interviewerId: userId },
    select: { id: true, userId: true, createdAt: true, jobProfile: true, jobtype: true, analytics: true },
  });
  const ids = Array.from(new Set(EveryResult.map(r => r.userId)));
  const userIdArray = [];
  for (let i = 0; i < ids.length; i += 100) {
    const users = await clerkClient.users.getUserList({ userId: ids.slice(i, i + 100), limit: 100 });
    userIdArray.push(...users.map(({ id, firstName, lastName }) => ({ userId: id, firstName, lastName })));
  }
  return (
    <div className="flex flex-col max-w-6xl mx-auto mt-10 p-4">
      <RankedDisplay EveryResult={EveryResult!} userIdArray={userIdArray}/>
      {EveryResult.length === 0 && (
        <p className="col-span-full text-center text-white text-xl font-semibold">
          No Candidate Has Attended The Automated Interview.
        </p>
      )}
    </div>
  )
}

export default RankedAssessments;
