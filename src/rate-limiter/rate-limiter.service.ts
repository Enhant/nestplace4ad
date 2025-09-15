import { Injectable } from '@nestjs/common';

@Injectable()
export class RateLimiterService {
  private readonly MAX_REQUESTS = 5; // максимум запросов
  private readonly WINDOW_MS = 10 * 1000; // за 10 секунд
  private readonly BLOCK_DURATION_MS = 60 * 1000; // блокировка на 60 сек при превышении

  private userRequests = new Map<number, number[]>();
  private blockedUsers = new Map<number, number>(); // userId -> время разблокировки

  isRateLimited(userId: number): boolean {
    const now = Date.now();

    // Если пользователь заблокирован — проверим, не истекло ли время
    if (this.blockedUsers.has(userId)) {
      const unblockTime = this.blockedUsers.get(userId)!;
      if (now < unblockTime) {
        return true; // ещё заблокирован
      } else {
        this.blockedUsers.delete(userId); // сняли блокировку
      }
    }

    // Получаем историю запросов пользователя
    let requests = this.userRequests.get(userId) || [];

    // Удаляем устаревшие запросы
    requests = requests.filter((timestamp) => now - timestamp < this.WINDOW_MS);

    // Добавляем текущий запрос
    requests.push(now);
    this.userRequests.set(userId, requests);

    // Проверяем, превышен ли лимит
    if (requests.length > this.MAX_REQUESTS) {
      console.warn(
        `[FLOOD] User ${userId} blocked for ${this.BLOCK_DURATION_MS / 1000}s`,
      );
      this.blockedUsers.set(userId, now + this.BLOCK_DURATION_MS);
      this.userRequests.delete(userId);
      return true;
    }

    return false;
  }

  // Опционально: метод для сброса (например, при рестарте или вручную)
  reset() {
    this.userRequests.clear();
    this.blockedUsers.clear();
  }
}
