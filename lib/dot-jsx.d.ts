import type React from 'react';

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'dot-ask-dobal': React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement> & {
        app?: string;
        title?: string;
        context?: string;
        endpoint?: string;
      };
    }
  }
}

export {};
