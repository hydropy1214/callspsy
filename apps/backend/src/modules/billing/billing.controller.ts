import {
  Controller, Get, Post, Body, UseGuards, Req, Headers, RawBodyRequest, Request,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { BillingService } from './billing.service';
import { PLAN_DETAILS } from './billing.service';

@ApiTags('Billing')
@Controller('billing')
export class BillingController {
  constructor(private service: BillingService) {}

  @Get('plans')
  @ApiOperation({ summary: 'Get available plans' })
  getPlans() {
    return this.service.getPlans();
  }

  @Get('subscription')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Get current subscription' })
  getSubscription(@Req() req) {
    return this.service.getSubscription(req.user.id);
  }

  @Post('checkout')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Create Stripe checkout session' })
  createCheckout(@Req() req, @Body() body: { plan: string }) {
    return this.service.createCheckoutSession(req.user.id, body.plan);
  }

  @Post('cancel')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Cancel current subscription at period end' })
  cancelSubscription(@Req() req) {
    return this.service.cancelSubscription(req.user.id);
  }

  @Post('webhook')
  @ApiOperation({ summary: 'Stripe webhook endpoint' })
  async webhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('stripe-signature') signature: string,
  ) {
    await this.service.handleStripeWebhook(req.rawBody, signature);
    return { received: true };
  }

  /**
   * Admin / internal: Set a user's plan directly without Stripe.
   * Useful for testing all plan types and manually provisioned accounts.
   * Requires a valid JWT — updates the calling user's own plan.
   */
  @Post('admin/set-plan')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Directly set plan (admin / no Stripe)' })
  adminSetPlan(@Req() req, @Body() body: { plan: string }) {
    return this.service.adminSetPlan(req.user.id, body.plan);
  }

  @Get('admin/plans-info')
  @ApiOperation({ summary: 'Get all plan details with limits' })
  getPlansInfo() {
    return Object.entries(PLAN_DETAILS).map(([id, d]) => ({
      id,
      name: d.name,
      price: d.price,
      period: (d as any).period ?? 'month',
      maxConcurrent: d.maxConcurrent,
      maxSipAccounts: d.maxSipAccounts,
      maxCampaigns: d.maxCampaigns,
      maxContacts: d.maxContacts,
      maxAudioFiles: d.maxAudioFiles,
    }));
  }
}
