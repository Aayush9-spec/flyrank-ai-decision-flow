import OpenAI from "openai";

const apiKey = process.env.GROQ_API_KEY;

if (!apiKey) {
  throw new Error("GROQ_API_KEY is missing. Add it to .env.local.");
}

export const aiClient = new OpenAI({
  apiKey,
  baseURL: "https://" + "api.groq.com/openai/v1",
});

export const AI_MODEL =
  process.env.LLM_MODEL || "openai/gpt-oss-120b";
