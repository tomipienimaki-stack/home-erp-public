import { Body, Controller, Delete, Get, HttpCode, Param, Post, Req } from '@nestjs/common';
import { IsEmail, IsString, MinLength } from 'class-validator';
import { REQUEST_USER_KEY, RequestUser } from '../auth/household-member';
import { HouseholdService } from './household.service';

export class AddMemberDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(8)
  password!: string;
}

type Req = { [REQUEST_USER_KEY]?: RequestUser };

@Controller('household')
export class HouseholdController {
  constructor(private readonly service: HouseholdService) {}

  @Get()
  summary(@Req() req: Req) {
    return this.service.summary(req[REQUEST_USER_KEY]);
  }

  @Post('members')
  add(@Req() req: Req, @Body() dto: AddMemberDto) {
    return this.service.addMember(req[REQUEST_USER_KEY], dto.email, dto.password);
  }

  @Delete('members/:id')
  @HttpCode(204)
  async remove(@Req() req: Req, @Param('id') id: string) {
    await this.service.removeMember(req[REQUEST_USER_KEY], id);
  }
}
