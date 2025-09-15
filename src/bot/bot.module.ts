import { Module } from '@nestjs/common';
import { BotService } from './bot.service';
import { RateLimiterService } from 'src/rate-limiter/rate-limiter.service';

@Module({
  providers: [BotService, RateLimiterService],
  exports: [BotService],
})
export class BotModule {}
