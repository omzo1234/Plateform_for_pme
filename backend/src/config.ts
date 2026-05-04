import dotenv from 'dotenv';

dotenv.config();

const jwtSecret = process.env.JWT_SECRET;
const databaseUrl = process.env.DATABASE_URL;
const port = Number(process.env.PORT ?? 5001);
const openaiApiKey = process.env.OPENAI_API_KEY;
const openaiModel = process.env.OPENAI_MODEL || 'gpt-5.4-mini';

if (!jwtSecret) {
  throw new Error('Missing environment variable: JWT_SECRET');
}

if (!databaseUrl) {
  throw new Error('Missing environment variable: DATABASE_URL');
}

export const config = {
  jwtSecret,
  databaseUrl,
  port,
  openaiApiKey,
  openaiModel
};
