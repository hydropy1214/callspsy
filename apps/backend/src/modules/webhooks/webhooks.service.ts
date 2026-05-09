import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import * as https from 'https';
import * as http from 'http';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateWebhookDto, UpdateWebhookDto } from './dto/webhook.dto';

@Injectable()
export class WebhooksService {
  private readonly logger = new Logger(WebhooksService.name);
  private readonly TIMEOUT_MS: number;

  constructor(
    private prisma: PrismaService,
    private config: ConfigService,
  ) {
    this.TIMEOUT_MS = this.config.get<number>('WEBHOOK_TIMEOUT_MS', 5000);
  }

  // ── CRUD ──────────────────────────────────────────────────────────────────

  async create(userId: string, dto: CreateWebhookDto) {
    const secret = crypto.randomBytes(32).toString('hex');
    return this.prisma.webhook.create({
      data: {
        userId,
        name: dto.name,
        url: dto.url,
        secret,
        events: dto.events,
        active: dto.active ?? true,
      },
      select: {
        id: true, name: true, url: true, events: true, active: true,
        secret: true,   // only exposed on creation
        createdAt: true,
      },
    });
  }

  async findAll(userId: string) {
    return this.prisma.webhook.findMany({
      where: { userId, active: true },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true, name: true, url: true, events: true, active: true,
        failCount: true, lastFiredAt: true, lastError: true, createdAt: true,
        // Never expose secret after initial creation
      },
    });
  }

  async findOne(userId: string, id: string) {
    const wh = await this.prisma.webhook.findFirst({
      where: { id, userId },
      select: {
        id: true, name: true, url: true, events: true, active: true,
        failCount: true, lastFiredAt: true, lastError: true, createdAt: true,
        deliveries: {
          orderBy: { createdAt: 'desc' },
          take: 20,
          select: {
            id: true, event: true, statusCode: true, success: true,
            duration: true, attempt: true, createdAt: true,
          },
        },
      },
    });
    if (!wh) throw new NotFoundException('Webhook not found');
    return wh;
  }

  async update(userId: string, id: string, dto: UpdateWebhookDto) {
    await this.assertOwnership(userId, id);
    return this.prisma.webhook.update({
      where: { id },
      data: { ...dto },
      select: {
        id: true, name: true, url: true, events: true, active: true,
        failCount: true, lastFiredAt: true, updatedAt: true,
      },
    });
  }

  async remove(userId: string, id: string) {
    await this.assertOwnership(userId, id);
    await this.prisma.webhook.update({ where: { id }, data: { active: false } });
    return { success: true };
  }

  async rotateSecret(userId: string, id: string) {
    await this.assertOwnership(userId, id);
    const secret = crypto.randomBytes(32).toString('hex');
    await this.prisma.webhook.update({ where: { id }, data: { secret } });
    return { id, secret };
  }

  /**
   * Manually trigger a test delivery to verify the endpoint is working.
   */
  async testWebhook(userId: string, id: string) {
    const wh = await this.prisma.webhook.findFirst({
      where: { id, userId },
    });
    if (!wh) throw new NotFoundException('Webhook not found');

    const payload = {
      event: 'test',
      timestamp: new Date().toISOString(),
      data: { message: 'This is a test delivery from CallsPsy' },
    };

    const result = await this.deliver(wh, 'test', payload);
    return {
      success: result.success,
      statusCode: result.statusCode,
      duration: result.duration,
      detail: result.success
        ? 'Test delivery successful'
        : `Delivery failed (${result.statusCode ?? 'no response'}): ${result.error ?? ''}`,
    };
  }

  // ── Event listeners ───────────────────────────────────────────────────────

  @OnEvent('freeswitch.channel_answer')
  async onCallAnswered(payload: any) {
    if (!payload.campaignId) return;
    await this.fireForCampaign(payload.campaignId, 'call.answered', {
      uuid:        payload.uuid,
      campaignId:  payload.campaignId,
      callLogId:   payload.callLogId,
      phone:       payload.phone,
      answeredAt:  payload.answeredAt,
    });
  }

  @OnEvent('freeswitch.channel_hangup_complete')
  async onCallHangup(payload: any) {
    if (!payload.campaignId) return;

    const callLog = await this.prisma.callLog.findFirst({
      where: { id: payload.callLogId },
      select: { status: true },
    }).catch(() => null);

    const event = payload.hangupCause === 'NORMAL_CLEARING' ? 'call.completed' : 'call.failed';

    await this.fireForCampaign(payload.campaignId, event, {
      uuid:        payload.uuid,
      campaignId:  payload.campaignId,
      callLogId:   payload.callLogId,
      phone:       payload.phone,
      hangupCause: payload.hangupCause,
      duration:    payload.duration,
      amdResult:   payload.amdResult,
      status:      callLog?.status,
    });
  }

  @OnEvent('campaign.completed')
  async onCampaignCompleted(payload: any) {
    await this.fireForCampaign(payload.campaignId, 'campaign.completed', payload);
  }

  @OnEvent('campaign.failed')
  async onCampaignFailed(payload: any) {
    await this.fireForCampaign(payload.campaignId, 'campaign.failed', payload);
  }

  // ── Internal delivery ─────────────────────────────────────────────────────

  private async fireForCampaign(campaignId: string, event: string, data: object) {
    try {
      const campaign = await this.prisma.campaign.findUnique({
        where: { id: campaignId },
        select: { userId: true },
      });
      if (!campaign) return;

      const webhooks = await this.prisma.webhook.findMany({
        where: {
          userId: campaign.userId,
          active: true,
          events: { has: event },
        },
      });

      await Promise.allSettled(
        webhooks.map(wh => this.deliverAndRecord(wh, event, data)),
      );
    } catch (err: any) {
      this.logger.error(`Webhook fire error for campaign ${campaignId}: ${err.message}`);
    }
  }

  private async deliverAndRecord(wh: any, event: string, data: object) {
    const payload = {
      event,
      timestamp: new Date().toISOString(),
      webhookId: wh.id,
      data,
    };

    const result = await this.deliver(wh, event, payload);

    await this.prisma.webhookDelivery.create({
      data: {
        webhookId:  wh.id,
        event,
        payload:    payload as any,
        statusCode: result.statusCode,
        response:   result.responseBody?.substring(0, 2000),
        duration:   result.duration,
        success:    result.success,
      },
    }).catch(() => {});

    await this.prisma.webhook.update({
      where: { id: wh.id },
      data: {
        lastFiredAt: new Date(),
        failCount:   result.success ? 0 : { increment: 1 },
        lastError:   result.success ? null : (result.error ?? 'delivery failed'),
      },
    }).catch(() => {});

    if (!result.success) {
      this.logger.warn(`Webhook ${wh.id} delivery failed: ${result.error} (${result.statusCode})`);
    }
  }

  private deliver(
    wh: { url: string; secret: string },
    event: string,
    payload: object,
  ): Promise<{ success: boolean; statusCode?: number; duration: number; responseBody?: string; error?: string }> {
    return new Promise(resolve => {
      const body    = JSON.stringify(payload);
      const sig     = this.sign(body, wh.secret);
      const start   = Date.now();
      const url     = new URL(wh.url);
      const options = {
        hostname: url.hostname,
        port:     url.port || (url.protocol === 'https:' ? 443 : 80),
        path:     url.pathname + url.search,
        method:   'POST',
        headers:  {
          'Content-Type':         'application/json',
          'Content-Length':       Buffer.byteLength(body),
          'X-CallsPsy-Signature': `sha256=${sig}`,
          'X-CallsPsy-Event':     event,
          'User-Agent':           'CallsPsy-Webhook/1.0',
        },
        timeout: this.TIMEOUT_MS,
      };

      const requester = url.protocol === 'https:' ? https : http;
      const req = requester.request(options, res => {
        const chunks: Buffer[] = [];
        res.on('data', d => chunks.push(d));
        res.on('end', () => {
          const responseBody = Buffer.concat(chunks).toString('utf8');
          const ok = res.statusCode !== undefined && res.statusCode >= 200 && res.statusCode < 300;
          resolve({
            success:      ok,
            statusCode:   res.statusCode,
            duration:     Date.now() - start,
            responseBody,
            error:        ok ? undefined : `HTTP ${res.statusCode}`,
          });
        });
      });

      req.on('timeout', () => {
        req.destroy();
        resolve({ success: false, duration: Date.now() - start, error: 'Request timed out' });
      });

      req.on('error', err => {
        resolve({ success: false, duration: Date.now() - start, error: err.message });
      });

      req.write(body);
      req.end();
    });
  }

  private sign(body: string, secret: string): string {
    return crypto.createHmac('sha256', secret).update(body).digest('hex');
  }

  private async assertOwnership(userId: string, id: string) {
    const wh = await this.prisma.webhook.findFirst({ where: { id, userId } });
    if (!wh) throw new NotFoundException('Webhook not found');
    return wh;
  }
}
