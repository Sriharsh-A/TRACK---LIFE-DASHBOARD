import { spacing, TAB_BAR_HEIGHT, TAB_BAR_MARGIN } from './theme';

/**
 * Single source of truth for where the floating tab bar sits. Screens derive their
 * bottom padding from it, so moving or resizing the bar can never hide content again.
 */

/** Distance from the bottom of the window to the bottom edge of the bar. */
export function tabBarBottomOffset(bottomInset: number): number {
  return Math.max(bottomInset, spacing.sm) + TAB_BAR_MARGIN / 2;
}

/** Distance from the bottom of the window to the top edge of the bar. */
export function tabBarTop(bottomInset: number): number {
  return tabBarBottomOffset(bottomInset) + TAB_BAR_HEIGHT;
}

/** Bottom padding that lets the last item scroll fully clear of the bar. */
export function contentBottomPadding(bottomInset: number, withTabBar: boolean): number {
  return withTabBar ? tabBarTop(bottomInset) + spacing.xxxl : bottomInset + spacing.xl;
}
