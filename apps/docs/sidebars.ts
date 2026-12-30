import type { SidebarsConfig } from '@docusaurus/plugin-content-docs';

const sidebars: SidebarsConfig = {
  docsSidebar: [
    'introduction',
    'getting-started',
    {
      type: 'category',
      label: 'Plugins',
      items: ['plugins/overview'],
    },
    {
      type: 'category',
      label: 'Marketplace',
      items: ['marketplace/overview', 'marketplace/manual-testing'],
    },
    'configuration',
    'api-reference',
    'deployment',
  ],
};

export default sidebars;
