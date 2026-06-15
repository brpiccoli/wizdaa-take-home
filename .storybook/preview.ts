import '../src/index.css';
import type { Preview } from '@storybook/react';
import { initialize, mswLoader } from 'msw-storybook-addon';

import { handlers } from '../mocks/handlers';
import { StorybookDecorator } from '../stories/StorybookDecorator';

initialize({ onUnhandledRequest: 'bypass', quiet: true });

const preview: Preview = {
  loaders: [mswLoader],
  parameters: {
    msw: {
      handlers,
    },
  },
  decorators: [(Story, context) => StorybookDecorator({ Story, context })],
};

export default preview;
