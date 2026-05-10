import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
import Stripe from 'stripe';

// Pricing model: parallel calls / concurrency only.
// Paid plans include unlimited contacts, campaigns, and calls through the user's own SIP.
export const PLAN_DETAILS = {
  FREE: {
    name: 'Free Trial',
    price: 0,
    period: '3 days',
    maxConcurrent: 2,
    maxCampaigns: 1,
    maxContacts: 10,
    maxAudioFiles: 5,
    maxSipAccounts: 1,
    features: [
      '1 SIP account',
      '2 concurrent calls',
      'Up to 10 contacts',
      'CSV upload',
      'Audio upload',
      'Live campaign monitor',
      'Basic reports',
    ],
  },
  TRIAL: {
    name: 'Free Trial',
    price: 0,
    period: '3 days',
    maxConcurrent: 2,
    maxCampaigns: 1,
    maxContacts: 10,
    maxAudioFiles: 5,
    maxSipAccounts: 1,
    features: [
      '1 SIP account',
      '2 concurrent calls',
      'Up to 10 contacts',
      'CSV upload',
      'Audio upload',
      'Live campaign monitor',
      'Basic reports',
    ],
  },
  STARTER: {
    name: 'Starter',
    price: 49,
    period: '15 days',
    maxConcurrent: 10,
    maxCampaigns: -1,
    maxContacts: -1,
    maxAudioFiles: 100,
    maxSipAccounts: 5,
    features: [
      '5 SIP accounts',
      '10 concurrent calls',
      'Unlimited contacts',
      'Unlimited campaigns',
      'Answering machine detection',
      'Voicemail drop',
      'Campaign reports + CSV export',
      'Webhooks',
    ],
  },
  GROWTH: {
    name: 'Growth',
    price: 99,
    period: 'month',
    maxConcurrent: 30,
    maxCampaigns: -1,
    maxContacts: -1,
    maxAudioFiles: -1,
    maxSipAccounts: 15,
    features: [
      '15 SIP accounts',
      '30 concurrent calls',
      'Unlimited contacts',
      'Unlimited campaigns',
      'Advanced analytics',
      'Press-1 campaigns',
      'Call quality metrics',
      'Webhooks',
      'Priority support',
    ],
  },
  SCALE: {
    name: 'Scale',
    price: 199,
    period: 'month',
    maxConcurrent: 75,
    maxCampaigns: -1,
    maxContacts: -1,
    maxAudioFiles: -1,
    maxSipAccounts: -1,
    features: [
      'Unlimited SIP accounts',
      '75 concurrent calls',
      'Unlimited contacts',
      'Unlimited campaigns',
      'Advanced reports',
      'Team users',
      'Webhooks + CSV exports',
      'Priority support',
    ],
  },
  PRO: {
    // Legacy plan — maps to Scale for display purposes
    name: 'Scale',
    price: 199,
    period: 'month',
    maxConcurrent: 75,
    maxCampaigns: -1,
    maxContacts: -1,
    maxAudioFiles: -1,
    maxSipAccounts: -1,
    features: [
      'Unlimited SIP accounts',
      '75 concurrent calls',
      'Unlimited contacts',
      'Unlimited campaigns',
      'Advanced reports',
      'Team users',
      'Priority support',
    ],
  },
  ENTERPRISE: {
    name: 'Enterprise',
    price: 0,
    period: 'custom',
    maxConcurrent: 250,
    maxCampaigns: -1,
    maxContacts: -1,
    maxAudioFiles: -1,
    maxSipAccounts: -1,
    features: [
      '250+ concurrent calls',
      'Dedicated server option',
      'White label dashboard',
      'Custom SIP routing',
      'Compliance tools',
      'Dedicated support',
    ],
  },
};

@Injectable()
export class BillingService {
  private readonly logger = new Logger(BillingService.name);
  private stripe: Stripe | null = null;

  constructor(
    private prisma: PrismaService,
    private config: ConfigService,
  ) {
    const stripeKey = config.get('STRIPE_SECRET_KEY');
    if (stripeKey && stripeKey !== 'sk_live_...') {
      this.stripe = new Stripe(stripeKey, { apiVersion: '2023-10-16' });
    }
  }

  getPlans() {
    return Object.entries(PLAN_DETAILS).map(([id, details]) => ({ id, ...details }));
  }

  async getSubscription(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        organization: {
          include: {
            subscription: {
              include: { invoices: { take: 5, orderBy: { createdAt: 'desc' } } },
            },
          },
        },
      },
    });

    if (!user?.organization?.subscription) {
      return { plan: 'TRIAL', ...PLAN_DETAILS.TRIAL };
    }

    const sub = user.organization.subscription;
    return {
      ...sub,
      planDetails: PLAN_DETAILS[sub.plan] || PLAN_DETAILS.TRIAL,
    };
  }

  async createCheckoutSession(userId: string, plan: string) {
    if (!this.stripe) throw new Error('Stripe not configured');

    const planDetails = PLAN_DETAILS[plan];
    if (!planDetails || !planDetails.price) throw new NotFoundException('Invalid plan');

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { organization: { include: { subscription: true } } },
    });

    const priceId = this.config.get(`STRIPE_PRICE_${plan.toUpperCase()}`);
    if (!priceId) throw new Error(`Stripe price not configured for plan: ${plan}`);

    let customerId = user?.organization?.subscription?.stripeCustomerId;

    if (!customerId) {
      const customer = await this.stripe.customers.create({
        email: user.email,
        name: `${user.firstName} ${user.lastName}`,
        metadata: { userId, organizationId: user.organizationId },
      });
      customerId = customer.id;
    }

    const session = await this.stripe.checkout.sessions.create({
      customer: customerId,
      mode: 'subscription',
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: `${this.config.get('FRONTEND_URL')}/billing?success=true`,
      cancel_url: `${this.config.get('FRONTEND_URL')}/billing?cancelled=true`,
      metadata: { userId, plan },
    });

    return { url: session.url };
  }

  async handleStripeWebhook(payload: Buffer, signature: string) {
    if (!this.stripe) return;

    const webhookSecret = this.config.get('STRIPE_WEBHOOK_SECRET');
    let event: Stripe.Event;

    try {
      event = this.stripe.webhooks.constructEvent(payload, signature, webhookSecret);
    } catch (err) {
      throw new Error(`Webhook signature verification failed: ${err.message}`);
    }

    switch (event.type) {
      case 'checkout.session.completed':
        await this.handleCheckoutCompleted(event.data.object as Stripe.Checkout.Session);
        break;
      case 'customer.subscription.updated':
        await this.handleSubscriptionUpdated(event.data.object as Stripe.Subscription);
        break;
      case 'customer.subscription.deleted':
        await this.handleSubscriptionCancelled(event.data.object as Stripe.Subscription);
        break;
      case 'invoice.payment_succeeded':
        await this.handleInvoicePaid(event.data.object as Stripe.Invoice);
        break;
    }
  }

  private async handleCheckoutCompleted(session: Stripe.Checkout.Session) {
    const { userId, plan } = session.metadata || {};
    if (!userId || !plan) return;

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { organization: true },
    });

    if (!user?.organizationId) return;

    const planDetails = PLAN_DETAILS[plan] || PLAN_DETAILS.STARTER;

    await this.prisma.subscription.upsert({
      where: { organizationId: user.organizationId },
      create: {
        organizationId: user.organizationId,
        plan: plan as any,
        status: 'ACTIVE',
        stripeCustomerId: session.customer as string,
        stripeSubId: session.subscription as string,
        maxConcurrentCalls: planDetails.maxConcurrent,
        maxCampaigns: planDetails.maxCampaigns,
        maxContacts: planDetails.maxContacts,
        maxAudioFiles: planDetails.maxAudioFiles,
        maxSipAccounts: planDetails.maxSipAccounts,
      },
      update: {
        plan: plan as any,
        status: 'ACTIVE',
        stripeSubId: session.subscription as string,
        maxConcurrentCalls: planDetails.maxConcurrent,
        maxCampaigns: planDetails.maxCampaigns,
        maxContacts: planDetails.maxContacts,
        maxAudioFiles: planDetails.maxAudioFiles,
        maxSipAccounts: planDetails.maxSipAccounts,
      },
    });

    await this.prisma.organization.update({
      where: { id: user.organizationId },
      data: { plan: plan as any },
    });
  }

  private async handleSubscriptionUpdated(subscription: Stripe.Subscription) {
    await this.prisma.subscription.updateMany({
      where: { stripeSubId: subscription.id },
      data: {
        status: subscription.status === 'active' ? 'ACTIVE' : 'PAST_DUE',
        currentPeriodEnd: new Date(subscription.current_period_end * 1000),
      },
    });
  }

  private async handleSubscriptionCancelled(subscription: Stripe.Subscription) {
    await this.prisma.subscription.updateMany({
      where: { stripeSubId: subscription.id },
      data: { status: 'CANCELLED', cancelledAt: new Date() },
    });
  }

  async cancelSubscription(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { organization: { include: { subscription: true } } },
    });

    const sub = user?.organization?.subscription;
    if (!sub) throw new Error('No active subscription');

    if (this.stripe && sub.stripeSubId) {
      await this.stripe.subscriptions.update(sub.stripeSubId, {
        cancel_at_period_end: true,
      });
    }

    await this.prisma.subscription.update({
      where: { id: sub.id },
      data: { status: 'CANCELLED', cancelledAt: new Date() },
    });

    return { success: true, message: 'Subscription will end at period end' };
  }

  private async handleInvoicePaid(invoice: Stripe.Invoice) {
    const sub = await this.prisma.subscription.findFirst({
      where: { stripeCustomerId: invoice.customer as string },
    });
    if (!sub) return;

    await this.prisma.invoice.create({
      data: {
        subscriptionId: sub.id,
        stripeInvoiceId: invoice.id,
        amount: invoice.amount_paid,
        currency: invoice.currency,
        status: 'PAID',
        paidAt: new Date(),
        pdf: invoice.invoice_pdf,
        hostedUrl: invoice.hosted_invoice_url,
      },
    });
  }

  /**
   * Admin-only: Set a user's plan directly without Stripe.
   * Used for testing, demos, and manually provisioned accounts.
   */
  async adminSetPlan(userId: string, plan: string) {
    const planDetails = PLAN_DETAILS[plan.toUpperCase()];
    if (!planDetails) {
      throw new Error(`Unknown plan: ${plan}. Valid: ${Object.keys(PLAN_DETAILS).join(', ')}`);
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { organization: { include: { subscription: true } } },
    });
    if (!user?.organizationId) throw new Error('User has no organization');

    const planKey = plan.toUpperCase() as any;

    await this.prisma.subscription.upsert({
      where: { organizationId: user.organizationId },
      create: {
        organizationId: user.organizationId,
        plan: planKey,
        status: planDetails.price === 0 ? 'TRIALING' : 'ACTIVE',
        maxConcurrentCalls: planDetails.maxConcurrent,
        maxCampaigns: planDetails.maxCampaigns,
        maxContacts: planDetails.maxContacts,
        maxAudioFiles: planDetails.maxAudioFiles,
        maxSipAccounts: planDetails.maxSipAccounts,
      },
      update: {
        plan: planKey,
        status: planDetails.price === 0 ? 'TRIALING' : 'ACTIVE',
        maxConcurrentCalls: planDetails.maxConcurrent,
        maxCampaigns: planDetails.maxCampaigns,
        maxContacts: planDetails.maxContacts,
        maxAudioFiles: planDetails.maxAudioFiles,
        maxSipAccounts: planDetails.maxSipAccounts,
        cancelledAt: null,
      },
    });

    await this.prisma.organization.update({
      where: { id: user.organizationId },
      data: { plan: planKey },
    });

    return {
      success: true,
      plan: planKey,
      limits: {
        maxConcurrentCalls: planDetails.maxConcurrent,
        maxSipAccounts: planDetails.maxSipAccounts,
        maxCampaigns: planDetails.maxCampaigns,
        maxContacts: planDetails.maxContacts,
      },
    };
  }
}
