import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { FreshIcon } from './FreshIcon';

describe('FreshIcon', () => {
  afterEach(cleanup);

  it('у каждого ананаса своя обрезка: id clipPath разные, сетка ссылается на свой', () => {
    const { container } = render(
      <>
        <FreshIcon kind="pineapple" />
        <FreshIcon kind="pineapple" />
      </>,
    );
    const svgs = [...container.querySelectorAll('svg')];
    expect(svgs).toHaveLength(2);
    const ids = svgs.map((svg) => {
      const id = svg.querySelector('clipPath')?.getAttribute('id') ?? '';
      expect(id).toMatch(/^[a-zA-Z0-9_-]+$/);
      expect(svg.querySelector('g[clip-path]')?.getAttribute('clip-path')).toBe(`url(#${id})`);
      return id;
    });
    expect(new Set(ids).size).toBe(2);
  });
});
