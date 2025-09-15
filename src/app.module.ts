import { Module } from '@nestjs/common';
import { BotModule } from './bot/bot.module';
import { ConfigModule } from '@nestjs/config';
import { RateLimiterService } from './rate-limiter/rate-limiter.service';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    BotModule,
  ],
  controllers: [],
  providers: [RateLimiterService],
})
export class AppModule {}
