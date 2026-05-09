import {
  IsString, IsUrl, IsArray, ArrayMinSize, IsOptional, IsBoolean,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export const WEBHOOK_EVENTS = [
  'call.answered',
  'call.completed',
  'call.failed',
  'campaign.started',
  'campaign.completed',
  'campaign.failed',
  'campaign.paused',
] as const;

export type WebhookEvent = (typeof WEBHOOK_EVENTS)[number];

export class CreateWebhookDto {
  @ApiProperty({ example: 'CRM Integration' })
  @IsString()
  name: string;

  @ApiProperty({ example: 'https://mycrm.com/callspsy-webhook' })
  @IsUrl({ protocols: ['http', 'https'], require_tld: false })
  url: string;

  @ApiProperty({
    example: ['call.answered', 'call.completed'],
    enum: WEBHOOK_EVENTS,
    isArray: true,
  })
  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  events: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class UpdateWebhookDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_tld: false })
  url?: string;

  @ApiPropertyOptional({ isArray: true, enum: WEBHOOK_EVENTS })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  events?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
