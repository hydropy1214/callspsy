import {
  Controller, Get, Post, Put, Patch, Delete, Body, Param,
  UseGuards, Req, HttpCode, HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { WebhooksService } from './webhooks.service';
import { CreateWebhookDto, UpdateWebhookDto, WEBHOOK_EVENTS } from './dto/webhook.dto';

@ApiTags('Webhooks')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('webhooks')
export class WebhooksController {
  constructor(private service: WebhooksService) {}

  @Get('events')
  @ApiOperation({ summary: 'List all supported webhook event types' })
  listEvents() {
    return {
      events: WEBHOOK_EVENTS,
      descriptions: {
        'call.answered':      'Fires when a call is answered by a human or machine',
        'call.completed':     'Fires when a call ends normally (NORMAL_CLEARING)',
        'call.failed':        'Fires when a call fails or is rejected',
        'campaign.started':   'Fires when a campaign begins dialing',
        'campaign.completed': 'Fires when a campaign finishes all contacts',
        'campaign.failed':    'Fires when a campaign fails with an error',
        'campaign.paused':    'Fires when a campaign is paused',
      },
    };
  }

  @Post()
  @ApiOperation({
    summary: 'Create a webhook endpoint',
    description: 'Returns the signing secret — store it securely, it is only shown once.',
  })
  create(@Req() req, @Body() dto: CreateWebhookDto) {
    return this.service.create(req.user.id, dto);
  }

  @Get()
  @ApiOperation({ summary: 'List webhooks' })
  findAll(@Req() req) {
    return this.service.findAll(req.user.id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get webhook with recent deliveries' })
  findOne(@Req() req, @Param('id') id: string) {
    return this.service.findOne(req.user.id, id);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update webhook' })
  update(@Req() req, @Param('id') id: string, @Body() dto: UpdateWebhookDto) {
    return this.service.update(req.user.id, id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete webhook' })
  remove(@Req() req, @Param('id') id: string) {
    return this.service.remove(req.user.id, id);
  }

  @Post(':id/test')
  @ApiOperation({ summary: 'Send a test delivery to verify the endpoint' })
  test(@Req() req, @Param('id') id: string) {
    return this.service.testWebhook(req.user.id, id);
  }

  @Patch(':id/rotate-secret')
  @ApiOperation({ summary: 'Rotate the webhook signing secret' })
  rotateSecret(@Req() req, @Param('id') id: string) {
    return this.service.rotateSecret(req.user.id, id);
  }
}
