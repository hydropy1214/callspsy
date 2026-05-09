import {
  Controller, Get, Post, Put, Delete, Body, Param,
  UseGuards, Req, HttpCode, HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiBody } from '@nestjs/swagger';
import { IsString, IsOptional, IsInt, IsIn } from 'class-validator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { SipAccountsService } from './sip-accounts.service';
import { CreateSipAccountDto } from './dto/create-sip-account.dto';
import { UpdateSipAccountDto } from './dto/update-sip-account.dto';

class TestCredentialsDto {
  @IsString() sipServer: string;
  @IsString() username: string;
  @IsString() password: string;
  @IsOptional() @IsInt() sipPort?: number;
  @IsOptional() @IsIn(['UDP', 'TCP', 'TLS']) transport?: 'UDP' | 'TCP' | 'TLS';
}

@ApiTags('SIP Accounts')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('sip-accounts')
export class SipAccountsController {
  constructor(private service: SipAccountsService) {}

  @Post()
  @ApiOperation({ summary: 'Add a SIP account' })
  create(@Req() req, @Body() dto: CreateSipAccountDto) {
    return this.service.create(req.user.id, dto);
  }

  @Get()
  @ApiOperation({ summary: 'List SIP accounts' })
  findAll(@Req() req) {
    return this.service.findAll(req.user.id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a SIP account' })
  findOne(@Req() req, @Param('id') id: string) {
    return this.service.findOne(req.user.id, id);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update a SIP account' })
  update(@Req() req, @Param('id') id: string, @Body() dto: UpdateSipAccountDto) {
    return this.service.update(req.user.id, id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a SIP account' })
  remove(@Req() req, @Param('id') id: string) {
    return this.service.remove(req.user.id, id);
  }

  @Post(':id/test')
  @ApiOperation({ summary: 'Test SIP connection (registers gateway, returns live status)' })
  test(@Req() req, @Param('id') id: string) {
    return this.service.testConnection(req.user.id, id);
  }

  /**
   * Pre-flight credential check — tests SIP credentials WITHOUT saving to DB.
   * Use this on the "Add account" form to verify credentials before committing.
   */
  @Post('test-credentials')
  @ApiOperation({
    summary: 'Pre-flight SIP credential test (no account saved)',
    description: 'Registers a temporary gateway in FreeSWITCH, waits for registration, then removes it. Useful for validating credentials before creating an account.',
  })
  @ApiBody({ type: TestCredentialsDto })
  testCredentials(@Body() dto: TestCredentialsDto) {
    return this.service.testCredentials(dto);
  }
}
