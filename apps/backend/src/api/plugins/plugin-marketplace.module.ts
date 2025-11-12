import { Module } from '@nestjs/common';
import { DataModule } from '../../data/data.module';
import { PluginMarketplaceController } from './plugin-marketplace.controller';
import { PluginMarketplaceService } from './plugin-marketplace.service';
import { PluginPackagePolicyService } from './plugin-package-policy';

@Module({
  imports: [DataModule],
  controllers: [PluginMarketplaceController],
  providers: [PluginMarketplaceService, PluginPackagePolicyService],
  exports: [PluginPackagePolicyService],
})
export class PluginMarketplaceModule {}
