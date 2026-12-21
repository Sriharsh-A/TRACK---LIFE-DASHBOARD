import { describe, expect, it } from 'vitest';
import { contentBottomPadding, tabBarTop } from './tabBarLayout';

describe('tab bar clearance', () => {
  // 0 = no inset, 24 = gesture navigation, 48 = three-button navigation
  it.each([0, 24, 48])('scrolls the last item clear of the bar with a bottom inset of %i', (inset) => {
    expect(contentBottomPadding(inset, true) - tabBarTop(inset)).toBeGreaterThanOrEqual(40);
  });
});
