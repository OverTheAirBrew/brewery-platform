import {
  Body,
  Controller,
  Delete,
  Get,
  Post,
  HttpCode,
  Inject,
  UsePipes,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AdminOnly } from '../../auth/admin.decorator';
import { PluginMarketplaceService } from './plugin-marketplace.service';
import {
  InstallPluginSchema,
  PluginPackageSchema,
  InstallPluginRequest,
  PluginPackageRequest,
} from './plugin-marketplace.types';
import { ZodBodyValidationPipe } from '../../validation/validation.pipe';

/* istanbul ignore start */
@Controller('plugins/marketplace')
@ApiTags('plugin-marketplace')
@ApiBearerAuth()
@AdminOnly()
export class PluginMarketplaceController {
  /* istanbul ignore stop */
  constructor(
    @Inject(PluginMarketplaceService)
    private readonly marketplace: PluginMarketplaceService,
  ) {}

  @Get()
  list() {
    return this.marketplace.list();
  }

  @Post('install')
  @UsePipes(new ZodBodyValidationPipe(InstallPluginSchema))
  install(@Body() body: InstallPluginRequest) {
    return this.marketplace.install(body);
  }

  @Post('activate')
  @UsePipes(new ZodBodyValidationPipe(PluginPackageSchema))
  activate(@Body() body: PluginPackageRequest) {
    const { packageName } = body;
    return this.marketplace.activate(packageName);
  }

  @Post('deactivate')
  @UsePipes(new ZodBodyValidationPipe(PluginPackageSchema))
  deactivate(@Body() body: PluginPackageRequest) {
    const { packageName } = body;
    return this.marketplace.deactivate(packageName);
  }

  @Delete()
  @HttpCode(204)
  @UsePipes(new ZodBodyValidationPipe(PluginPackageSchema))
  async uninstall(@Body() body: PluginPackageRequest) {
    const { packageName } = body;
    await this.marketplace.uninstall(packageName);
  }
}
