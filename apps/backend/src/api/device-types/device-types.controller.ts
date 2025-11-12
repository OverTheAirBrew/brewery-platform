import { Controller, Get, Inject } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { DeviceTypeDto } from '@overtheairbrew/models';
import { DeviceTypesService } from './device-types.service';
import { Public } from '../../auth/public.decorator';

/* istanbul ignore start */
@ApiTags('device-types')
@Controller('/device-types')
@ApiBearerAuth()
export class DeviceTypesController {
  /* istanbul ignore stop */
  constructor(
    @Inject(DeviceTypesService)
    private readonly deviceTypesService: DeviceTypesService,
  ) {}

  @Get('/')
  @ApiOkResponse({
    schema: {
      type: 'object',
      additionalProperties: true, // Tells Swagger it's a dynamic JSON schema object
    },
  })
  async get() {
    return await this.deviceTypesService.getAll();
  }
}
