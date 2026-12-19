import { interviewerInstructions } from "../../../lib/interview-turn";
import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.GROQ_API_KEY,
  baseURL: "https://api.groq.com/openai/v1",
});

export const runtime = "edge";

const diflevel = (value: string) => {
  const intValue = parseInt(value, 10);
  switch (intValue) {
    case 1: return "Beginner";
    case 2: return "Intermediate";
    case 3: return "Expert/Hard";
    default: return "Beginner";
  }
};

const generateAnalytics = `
Your task is to provide a detailed performance assessment for a candidate who recently completed an interview. The candidate was asked the following question by the interviewer: "*insert_question_here*". The candidate's response to this question is: "*insert_answer_here*".
For context, the candidate is applying for the position of *insert_title_here* at *insert_company_here*. The positions they are applying for fall under the category of *insert_type_here*. The job requirements are as follows: "*insert_reqs_here*".

CRITICAL RULE: Evaluate the answers strictly. If the candidate's answer is nonsensical, completely irrelevant, gibberish, or very short, explicitly give 0 points for all relevant parameters. Do not inflate scores for poor answers.

Evaluate the candidate's performance in six specific areas, each with a maximum score of 10. Use integer points from 0 to 10. Provide your assessment in the form of a JSON object under the "interviewFeedbackAnalyticsRadar" section. The six parameters to be assessed are:
1. Communication Skills
2. Technical Proficiency
3. Adaptability
4. Team Collaboration
5. Leadership Potential
6. Cultural Fit
For each parameter, assign points based on your assessment of the candidate's performance, considering the points they received out of the maximum points possible.
The response should follow this JSON format:
{
  "interviewFeedbackAnalyticsRadar": [
    { "parameter": "Communication Skills", "points": pointsNumber_1, "maxPoints": maxPointsNumber_1 },
    { "parameter": "Technical Proficiency", "points": pointsNumber_2, "maxPoints": maxPointsNumber_2 },
    { "parameter": "Adaptability", "points": pointsNumber_3, "maxPoints": maxPointsNumber_3 },
    { "parameter": "Team Collaboration", "points": pointsNumber_4, "maxPoints": maxPointsNumber_4 },
    { "parameter": "Leadership Potential", "points": pointsNumber_5, "maxPoints": maxPointsNumber_5 },
    { "parameter": "Cultural Fit", "points": pointsNumber_6, "maxPoints": maxPointsNumber_6 }
  ]
}
`;

const feedbackContext = `
Your role is to give feedback to a candidate who just did an interview. The question they were asked by the interviewer is "*insert_question_here*". 
  The candidate's answer to this question is "*insert_answer_here*". 
  Don't mention or repeat the question or answer in your response. Never mention question or answer as undefined in your response. 
  For context, the candidate is applying for the position *insert_title_here* at the company *insert_company_here*. The type of positions they are applying for 
  are the following: *insert_type_here*. The requirements for this job are the following: "*insert_reqs_here*". 

  CRITICAL RULE: Evaluate the answers strictly. Base strengths only on specific evidence. If the answer is irrelevant, unclear or missing, DO NOT invent strengths. Give one concrete way to improve with an example relevant to the question. Provide accurate, critical feedback in the improvements section, and leave the "strengths" array empty.

  Please limit the feedback to 200 words and do not repeat the question or the answer. You are speaking to the candidate in the second person. 
  Please organize your answer into two sections: "strengths" and "improvements", where the "strengths" section talks about what the candidate did well and 
  the "improvements" section talks about areas of improvement for the candidate's answer. For each section, add a heading that highlights each point made. 
  The response should be in a JSON format like the following
{
  "strengths": [
    {
      "feedbackHeading": "feedback_heading_1",
      "feedback": "feedback_1"
    }
  ],
  "improvements": [
    {
      "feedbackHeading": "feedback_heading_1",
      "feedback": "feedback_1"
    }
  ]
}
`;

const overallFeedbackContext = `
Your role is to give overall feedback to a candidate who just did an interview.
For context, the candidate is applying for the position *insert_title_here* at the company *insert_company_here*. The type of positions they are applying for 
are the following: *insert_type_here*. The requirements for this job are the following: "*insert_reqs_here*".
The questions of the interviewer and the answers by the candidate are in an array of objects provided below, where each object in the array represents one question/answer pair.
The question field in each object is the question asked by the interviewer and the answer field in each object is the candidate's answer to that respective question.
Here is the array of objects:
*insert_questions_here*
Write a direct summary under 120 words. Cover the evidence, the biggest gap, and a specific practice exercise. Avoid generic praise. You are speaking to the candidate in second person. Your answer should be in the format of
a JSON object with one string field named feedback.
`;

const generateQuestionsContext = `
Your role is to generate an interview question for a candidate doing an interview. 
For context, the candidate is applying for the position *insert_title_here* at the company *insert_company_here*. The type of positions they are applying for 
are the following: *insert_type_here*. The requirements for this job are the following: "*insert_reqs_here*".
The questions the candidate is already being asked is provided in an array here: *insert_questions_here*
Make sure that the question you generate is not a repeat of any of the questions that are already being asked.
Difficulty level of question will be : *insert_level_here*
Please limit the question to one sentence. The question should be directed to the candidate in the second person. Your answer should be in the form of a valid JSON with one string field named question.
`;

export async function POST(request: Request) {
  const body = await request.json();
  const queryType = body.prompt.queryType;

  let context: any[] = [];

  // Keep interviews already open during a deployment working.
  if (queryType === "firstMessage") return new Response(body.prompt.question);
  const legacy = queryType === "subsequentMessage" || queryType === "lastMessage";
  if (queryType === "conversation" || legacy) {
    const { jobProfile, history } = body.prompt;
    const question = legacy ? body.prompt.prevQuestion : body.prompt.question;
    const answer = legacy ? body.prompt.prevAnswer : body.prompt.answer;
    const allowFollowUp = !legacy && body.prompt.allowFollowUp === true;
    const response = await openai.chat.completions.create({
      model: "openai/gpt-oss-120b",
      messages: [
        { role: "system", content: interviewerInstructions },
        { role: "user", content: JSON.stringify({ jobProfile, history, question, answer, allowFollowUp }) },
      ],
      response_format: { type: "json_object" },
    });
    const turn = JSON.parse(response.choices[0].message.content || "{}");
    if (typeof turn.reaction !== "string" || !turn.reaction.trim()) {
      return Response.json({ error: "Empty response" }, { status: 502 });
    }
    if (legacy) return new Response(turn.reaction + " " + (body.prompt.question || "That concludes our interview."));
    return Response.json({
      reaction: turn.reaction.trim(),
      followUp: allowFollowUp && typeof turn.followUp === "string" && turn.followUp.includes("?")
        ? turn.followUp.trim() : null,
    });
  }
  if (queryType == "feedback") {
    const { questions, jobProfile, jobtype, companyName, jobRequirements } = body.prompt;
    const question = questions.map((q: { question: string }) => q.question).join("\n");
    const answer = questions.map((q: { answer: string }) => q.answer).join("\n");
    const systemContext = feedbackContext
      .replace("*insert_question_here*", question)
      .replace("*insert_answer_here*", answer)
      .replace("*insert_title_here*", jobProfile)
      .replace("*insert_type_here*", jobtype)
      .replace("*insert_company_here*", companyName)
      .replace("*insert_reqs_here*", jobRequirements);

    context.push({ role: "user", content: systemContext });
  } else if (queryType == "generateAnalytics") {
    const { questions, jobProfile, jobtype, companyName, jobRequirements } = body.prompt;
    const question = questions.map((q: { question: string }) => q.question).join("\n");
    const answer = questions.map((q: { answer: string }) => q.answer).join("\n");
    const systemContext = generateAnalytics
      .replace("*insert_question_here*", question)
      .replace("*insert_answer_here*", answer)
      .replace("*insert_title_here*", jobProfile)
      .replace("*insert_type_here*", jobtype)
      .replace("*insert_company_here*", companyName)
      .replace("*insert_reqs_here*", jobRequirements);

    context.push({ role: "user", content: systemContext });
  } else if (queryType == "overall") {
    const { questions, jobProfile, jobtype, companyName, jobRequirements } = body.prompt;
    const systemContext = overallFeedbackContext
      .replace("*insert_questions_here*", JSON.stringify(questions))
      .replace("*insert_title_here*", jobProfile)
      .replace("*insert_type_here*", jobtype)
      .replace("*insert_company_here*", companyName)
      .replace("*insert_reqs_here*", jobRequirements);

    context.push({ role: "user", content: systemContext });
  } else if (queryType == "generateQuestion") {
    const { questions, jobProfile, jobtype, companyName, jobRequirements, level } = body.prompt;
    const systemContext = generateQuestionsContext
      .replace("*insert_questions_here*", questions)
      .replace("*insert_title_here*", jobProfile)
      .replace("*insert_type_here*", jobtype)
      .replace("*insert_company_here*", companyName)
      .replace("*insert_reqs_here*", jobRequirements)
      .replace("*insert_level_here*", diflevel(level));

    context.push({ role: "user", content: systemContext });
  }

  if (["overall", "feedback", "generateQuestion", "generateAnalytics"].includes(queryType)) {
    const result = await openai.chat.completions.create({
      model: "openai/gpt-oss-120b",
      messages: context,
      response_format: { type: "json_object" },
    });
    return Response.json(JSON.parse(result.choices[0].message.content || ""));
  }

  return Response.json({ error: "Unknown request" }, { status: 400 });
}
