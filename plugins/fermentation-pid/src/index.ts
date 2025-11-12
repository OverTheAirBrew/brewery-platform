import { definePlugin, PLUGIN_API_VERSION } from '@overtheairbrew/sdk';
import { FermentationPid } from './logic.js';
import { FermentationPidModule } from './module.js';

export default definePlugin({
  apiVersion: PLUGIN_API_VERSION,
  id: '@overtheairbrew/fermentation-pid-plugin',
  name: 'Fermentation PID plugin',
  module: FermentationPidModule,
  capabilities: {
    logics: [FermentationPid],
  },
});
