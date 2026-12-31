import { definePlugin, PLUGIN_API_VERSION } from '@overtheairbrew/sdk';
import { MarketplaceTestPluginModule } from './module.js';

export default definePlugin({
  apiVersion: PLUGIN_API_VERSION,
  id: '@overtheairbrew/marketplace-test-plugin',
  name: 'Marketplace test plugin',
  module: MarketplaceTestPluginModule,
});
