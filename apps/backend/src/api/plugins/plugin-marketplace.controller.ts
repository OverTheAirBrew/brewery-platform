import {
  Body,
  Controller,
  Delete,
  Get,
  Post,
  HttpCode,
  Param,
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
  UpdatePluginRequest,
  UpdatePluginSchema,
  PluginRepositoryRequest,
  PluginRepositorySchema,
} from './plugin-marketplace.types';
import { ZodBodyValidationPipe } from '../../validation/validation.pipe';
import { PluginRepositoryService } from './plugin-repository.service';

/* istanbul ignore start */
@Controller('plugins/marketplace')
@ApiTags('plugin-marketplace')
@ApiBearerAuth()
@AdminOnly()
export class PluginMarketplaceController {
  /* istanbul ignore stop */
  constructor(
    private readonly marketplace: PluginMarketplaceService,
    private readonly repositories: PluginRepositoryService,
  ) {}

  @Get()
  list() {
    return this.marketplace.list();
  }

  @Get('available')
  available() {
    return this.marketplace.available();
  }

  @Get('repositories')
  listRepositories() {
    return this.repositories.list();
  }

  @Post('repositories')
  @UsePipes(new ZodBodyValidationPipe(PluginRepositorySchema))
  addRepository(@Body() body: PluginRepositoryRequest) {
    return this.repositories.add(body.repository);
  }

  @Delete('repositories')
  @HttpCode(204)
  @UsePipes(new ZodBodyValidationPipe(PluginRepositorySchema))
  async removeRepository(@Body() body: PluginRepositoryRequest) {
    await this.repositories.remove(body.repository);
  }

  @Get('health')
  health() {
    return this.marketplace.healthList();
  }

  @Get('health/:packageName')
  healthByPackage(@Param('packageName') packageName: string) {
    return this.marketplace.health(decodeURIComponent(packageName));
  }

  @Get('health/:scope/:name')
  healthByScopedPackage(
    @Param('scope') scope: string,
    @Param('name') name: string,
  ) {
    return this.marketplace.health(
      `${decodeURIComponent(scope)}/${decodeURIComponent(name)}`,
    );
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

  @Post('update')
  @UsePipes(new ZodBodyValidationPipe(UpdatePluginSchema))
  update(@Body() body: UpdatePluginRequest) {
    return this.marketplace.update(body);
  }

  @Delete()
  @HttpCode(204)
  @UsePipes(new ZodBodyValidationPipe(PluginPackageSchema))
  async uninstall(@Body() body: PluginPackageRequest) {
    const { packageName } = body;
    await this.marketplace.uninstall(packageName);
  }
}
