import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { Telegraf, Markup, Context } from 'telegraf';
import { ConfigService } from '@nestjs/config';
import { RateLimiterService } from '../rate-limiter/rate-limiter.service';

@Injectable()
export class BotService implements OnModuleInit, OnModuleDestroy {
  private bot: Telegraf<Context>;
  private readonly BOT_TOKEN = process.env.TEGRAM_BOT_TOKEN;
  private readonly MODERATION_CHAT_ID = process.env.MODERATION_CHAT_ID;
  private readonly PUBLIC_CHANNEL_ID = process.env.PUBLIC_CHANNEL_ID;

  constructor(
    private configService: ConfigService,
    private rateLimiter: RateLimiterService,
  ) {
    this.BOT_TOKEN = this.configService.get<string>('TELEGRAM_BOT_TOKEN');
    this.MODERATION_CHAT_ID =
      this.configService.get<string>('MODERATION_CHAT_ID');
    this.PUBLIC_CHANNEL_ID =
      this.configService.get<string>('PUBLIC_CHANNEL_ID');

    if (!this.BOT_TOKEN) throw new Error('Не задан TELEGRAM_BOT_TOKEN');
    if (!this.MODERATION_CHAT_ID)
      throw new Error('Не задан MODERATION_CHAT_ID');
    if (!this.PUBLIC_CHANNEL_ID) throw new Error('Не задан PUBLIC_CHANNEL_ID');

    this.bot = new Telegraf(this.BOT_TOKEN);
    this.setupBot();
  }

  private mainMenu() {
    return Markup.keyboard([['📝 Выложить объявление']]).resize();
  }

  private setupBot() {
    const bot = this.bot;

    bot.start((ctx) => {
      ctx.reply(
        'Привет! Нажми кнопку ниже, чтобы выложить объявление.',
        this.mainMenu(),
      );
    });

    bot.hears('📝 Выложить объявление', (ctx) => {
      ctx.reply(
        'Пришлите текст и/или фото для вашего объявления.\n\n' +
          'Можно написать описание, цену, контакт и добавить фото.',
        Markup.removeKeyboard(),
      );
    });

    bot.on('message', async (ctx) => {
      const message = ctx.message;
      const fromId = ctx.from.id;
      const fromUser = ctx.from.username
        ? `@${ctx.from.username}`
        : 'без юзернейма';

      if (this.rateLimiter.isRateLimited(fromId)) {
        await ctx.reply('⏳ Пожалуйста, не флудите. Подождите 60 секунд.');
        return;
      }

      if (
        'text' in message &&
        message.text &&
        ['/start', '/help'].includes(message.text)
      )
        return;

      try {
        const sentMessage = await ctx.forwardMessage(this.MODERATION_CHAT_ID!);

        await ctx.telegram.sendMessage(
          this.MODERATION_CHAT_ID!,
          `Автор: ${fromUser} (ID: ${fromId})\n\nНажмите ✅, чтобы опубликовать, ❌ — отклонить.`,
          {
            reply_parameters: { message_id: sentMessage.message_id }, // ✅ Fixed: use reply_parameters
            reply_markup: {
              inline_keyboard: [
                [
                  {
                    text: '✅ Принять',
                    callback_data: `APPROVE_${fromId}_${sentMessage.message_id}`,
                  },
                  {
                    text: '❌ Отклонить',
                    callback_data: `REJECT_${fromId}_${sentMessage.message_id}`,
                  },
                ],
              ],
            },
          },
        );

        await ctx.reply('✅ Ваше объявление отправлено на модерацию!');
      } catch (err) {
        console.error('Ошибка при отправке на модерацию:', err);
        await ctx.reply('❌ Ошибка при отправке. Попробуйте позже.');
      }
    });

    bot.action(/^APPROVE_\d+_\d+/, async (ctx) => {
      if (!('data' in ctx.callbackQuery)) return;
      const data = ctx.callbackQuery.data;
      const [_, userId, msgId] = data.split('_') as [string, string, string];
      const messageId = parseInt(msgId);

      try {
        await ctx.editMessageReplyMarkup({ inline_keyboard: [] });

        await ctx.telegram.forwardMessage(
          this.PUBLIC_CHANNEL_ID!,
          this.MODERATION_CHAT_ID!,
          messageId,
        );

        await ctx.telegram.sendMessage(
          userId,
          '🎉 Ваше объявление опубликовано!',
        );

        await ctx.reply('✅ Объявление опубликовано.');
      } catch (err) {
        console.error('Ошибка при публикации:', err);
        await ctx.reply(
          '❌ Не удалось опубликовать. Автору уведомление не отправлено.',
        );
        try {
          await ctx.telegram.sendMessage(
            userId,
            '✅ Ваше объявление принято, но пока не опубликовано.',
          );
        } catch (e) {
          console.error('Не удалось уведомить пользователя:', e);
        }
      }
    });

    bot.action(/^REJECT_\d+_\d+/, async (ctx) => {
      if (!('data' in ctx.callbackQuery)) return;
      const data = ctx.callbackQuery.data;
      const [_, userId] = data.split('_');

      try {
        await ctx.editMessageReplyMarkup({ inline_keyboard: [] });
        await ctx.reply('❌ Заявка отклонена.');

        await ctx.telegram.sendMessage(
          userId,
          '❌ К сожалению, ваше объявление не прошло модерацию.',
        );
      } catch (err) {
        await ctx.reply('❌ Не удалось отправить уведомление.', err);
      }
    });
  }

  async onModuleInit() {
    try {
      await this.bot.launch();
      console.log('🚀 Telegram бот запущен!');
    } catch (error) {
      console.error('❌ Ошибка запуска бота:', error);
    }
  }

  async onModuleDestroy() {
    await this.bot.stop('SIGINT');
    console.log('🛑 Telegram бот остановлен.');
  }
}
