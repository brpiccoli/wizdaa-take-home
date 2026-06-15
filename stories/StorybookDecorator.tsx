import { BrowserRouter } from 'react-router-dom';
import type { ComponentType } from 'react';

export function StorybookDecorator({ Story }: { Story: ComponentType }) {
  return (
    <BrowserRouter>
      <Story />
    </BrowserRouter>
  );
}
