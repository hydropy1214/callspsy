import { Injectable, ExecutionContext } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

/**
 * Per-user throttle guard.
 * Uses the authenticated user ID as the throttle key so different users
 * get independent rate limit buckets. Falls back to IP for unauthenticated routes.
 */
@Injectable()
export class UserThrottlerGuard extends ThrottlerGuard {
  protected async getTracker(req: Record<string, any>): Promise<string> {
    const userId = req.user?.id;
    return userId ?? req.ip;
  }
}
