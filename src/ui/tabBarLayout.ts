import { spacing, TAB_BAR_HEIGHT } from './theme';

/**
 * Single source of truth for where the tab bar ends. Screens derive their bottom
 * padding from it, so resizing the bar can never hide content again.
 */

/** Distance from the bottom of the window to the top edge of the bar. */
export function tabBarTop(bottomInset: number): number {
  return bottomInset + TAB_BAR_HEIGHT;
}

/** Bottom padding that lets the last item scroll fully clear of the bar. */
export function contentBottomPadding(bottomInset: number, withTabBar: boolean): number {
  return withTabBar ? tabBarTop(bottomInset) + spacing.xxxl : bottomInset + spacing.xl;
}
