import {
  Controller, Get, Post, Put, Patch, Delete, Body, Param,
  UseGuards, Req, Query, Res,
} from '@nestjs/common';
import { Response } from 'express';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CampaignsService } from './campaigns.service';
import { CreateCampaignDto } from './dto/create-campaign.dto';
import { UpdateCampaignDto } from './dto/update-campaign.dto';

@ApiTags('Campaigns')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('campaigns')
export class CampaignsController {
  constructor(private service: CampaignsService) {}

  @Post()
  @ApiOperation({ summary: 'Create a campaign' })
  create(@Req() req, @Body() dto: CreateCampaignDto) {
    return this.service.create(req.user.id, dto);
  }

  @Get()
  @ApiOperation({ summary: 'List campaigns (paginated)' })
  findAll(
    @Req() req,
    @Query('page') page = 1,
    @Query('limit') limit = 20,
  ) {
    const limitSafe = Math.min(+limit, 100);
    return this.service.findAll(req.user.id, +page, limitSafe);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a campaign' })
  findOne(@Req() req, @Param('id') id: string) {
    return this.service.findOne(req.user.id, id);
  }

  @Get(':id/stats')
  @ApiOperation({ summary: 'Get campaign stats and recent calls' })
  getStats(@Req() req, @Param('id') id: string) {
    return this.service.getStats(req.user.id, id);
  }

  @Get(':id/live-calls')
  @ApiOperation({ summary: 'Get active live calls for a campaign (ownership-checked)' })
  getLiveCalls(@Req() req, @Param('id') id: string) {
    // Pass userId so the service verifies ownership before returning live call data
    return this.service.getLiveCallsAuthed(req.user.id, id);
  }

  @Get(':id/call-logs')
  @ApiOperation({ summary: 'Get call logs for a campaign' })
  getCallLogs(
    @Req() req,
    @Param('id') id: string,
    @Query('page') page = 1,
    @Query('limit') limit = 50,
  ) {
    const limitSafe = Math.min(+limit, 200);
    return this.service.getCallLogs(req.user.id, id, +page, limitSafe);
  }

  @Put(':id')
  @Patch(':id')
  @ApiOperation({ summary: 'Update a campaign (supports PUT and PATCH)' })
  update(@Req() req, @Param('id') id: string, @Body() dto: UpdateCampaignDto) {
    return this.service.update(req.user.id, id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a campaign (only DRAFT or CANCELLED campaigns)' })
  remove(@Req() req, @Param('id') id: string) {
    return this.service.remove(req.user.id, id);
  }

  @Post(':id/start')
  @ApiOperation({ summary: 'Start a campaign' })
  start(@Req() req, @Param('id') id: string) {
    return this.service.start(req.user.id, id);
  }

  @Post(':id/pause')
  @ApiOperation({ summary: 'Pause a running campaign' })
  pause(@Req() req, @Param('id') id: string) {
    return this.service.pause(req.user.id, id);
  }

  @Post(':id/resume')
  @ApiOperation({ summary: 'Resume a paused campaign' })
  resume(@Req() req, @Param('id') id: string) {
    return this.service.resume(req.user.id, id);
  }

  @Post(':id/stop')
  @ApiOperation({ summary: 'Stop a campaign' })
  stop(@Req() req, @Param('id') id: string) {
    return this.service.stop(req.user.id, id);
  }

  @Get(':id/export')
  @ApiOperation({ summary: 'Export campaign call results as CSV' })
  async exportCsv(@Req() req, @Param('id') id: string, @Res() res: Response) {
    const csv = await this.service.exportCsv(req.user.id, id);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="campaign-${id}-results.csv"`);
    res.send(csv);
  }
}
