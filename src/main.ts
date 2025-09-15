/* eslint-disable @typescript-eslint/no-misused-promises */
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import * as dotenv from 'dotenv';

dotenv.config();

// 🚨 DEBUG: Log environment variables
console.log('=== ENV DEBUG ===');
console.log('TELEGRAM_BOT_TOKEN:', process.env.TELEGRAM_BOT_TOKEN);
console.log('MODERATION_CHAT_ID:', process.env.MODERATION_CHAT_ID);
console.log('PUBLIC_CHANNEL_ID:', process.env.PUBLIC_CHANNEL_ID);
console.log('==================');

const requiredEnvVars = [
  'TELEGRAM_BOT_TOKEN',
  'MODERATION_CHAT_ID',
  'PUBLIC_CHANNEL_ID',
];

for (const envVar of requiredEnvVars) {
  if (!process.env[envVar]) {
    throw new Error(`❌ Environment variable ${envVar} is not set.`);
  }
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  process.once('SIGINT', () => app.close());
  process.once('SIGTERM', () => app.close());

  await app.listen(3000);
  console.log(`🚀 Application is running on: http://localhost:3000`);
}
bootstrap();
