import './DesignGroup.scss';
import type { ReactNode } from 'react';

type DesignGroupProps = {
  readonly title: string;
  readonly children: ReactNode;
};

/** One part of the design page, such as the buttons. */
export function DesignGroup({ title, children }: DesignGroupProps) {
  return (
    <section className="DesignGroup">
      <h2>{title}</h2>
      {children}
    </section>
  );
}
