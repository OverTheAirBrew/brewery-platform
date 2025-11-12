import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  UsePipes,
} from '@nestjs/common';
import { ApiCreatedResponse, ApiTags } from '@nestjs/swagger';
import { ZodBodyValidationPipe } from '../../validation/validation.pipe';
import { SensorDto, SensorSchema } from '@overtheairbrew/models';
import { IdResponseDto } from '../../id.response.dto';
import { SensorsService } from './sensors.service';

/* istanbul ignore start */
@ApiTags('sensors')
@Controller('/sensors')
export class SensorsController {
  /* istanbul ignore stop */
  constructor(
    @Inject(SensorsService) private readonly sensorService: SensorsService,
  ) {}

  @Post('/')
  @ApiCreatedResponse({
    type: IdResponseDto,
  })
  @HttpCode(HttpStatus.CREATED)
  @UsePipes(new ZodBodyValidationPipe(SensorSchema))
  async createSensor(@Body() sensorDto: SensorDto) {
    return this.sensorService.createSensor(sensorDto);
  }
}
