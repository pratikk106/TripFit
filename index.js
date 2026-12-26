import OpenAI from "openai";
import "dotenv/config";

const client = new OpenAI({
  baseURL: "https://openrouter.ai/api/v1",
  apiKey: process.env.OPENROUTER_API_KEY,
});

const response = await client.chat.completions.create({
  model: "nvidia/nemotron-3.5-lightning:free",
  messages: [
    {
      role: "user",
      content: "Explain polymorphism in Java."
    }
  ],
  provider: {
    only: ["nvidia"],
    allow_fallbacks: false
  }
});

console.log(response.choices[0].message.content);