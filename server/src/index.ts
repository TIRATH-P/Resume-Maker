import mongoose from 'mongoose';
import { askFromEnv } from './ai.ts';
import { createApp } from './app.ts';

const { MONGODB_URI, JWT_SECRET = '', PORT = '4000', NODE_ENV } = process.env;
if (!MONGODB_URI) throw new Error('MONGODB_URI is not set. Run "npm run setup" first.');
if (JWT_SECRET.length < 32 || JWT_SECRET.startsWith('replace-')) throw new Error('JWT_SECRET must be at least 32 random characters.');

const ask = askFromEnv(process.env);
await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
const app = createApp({ jwtSecret: JWT_SECRET, secureCookies: NODE_ENV === 'production', ask });
app.listen(Number(PORT), '127.0.0.1', () => console.log(`API on http://127.0.0.1:${PORT}. AI is ${ask ? 'on' : 'off: no key in .env'}.`));
