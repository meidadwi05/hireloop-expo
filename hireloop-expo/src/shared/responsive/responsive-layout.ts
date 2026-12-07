export const RESPONSIVE_MAX_CONTENT_WIDTH = 720;
export const RESPONSIVE_MIN_SUPPORTED_WIDTH = 280;

export type ResponsiveLayout = {
  compact: boolean;
  contentWidth: number;
  fontScale: number;
  horizontalPadding: number;
  largeText: boolean;
  pageWidth: number;
  tablet: boolean;
};

export function clampResponsiveValue(value: number, minimum: number, maximum: number) {
  return Math.max(minimum, Math.min(maximum, value));
}

export function normalizeViewportWidth(width: number, maximum = RESPONSIVE_MAX_CONTENT_WIDTH) {
  const safeWidth = Number.isFinite(width) && width > 0 ? width : 390;
  return clampResponsiveValue(safeWidth, RESPONSIVE_MIN_SUPPORTED_WIDTH, maximum);
}

export function getResponsiveLayout(
  viewportWidth: number,
  fontScale = 1,
  maximumWidth = RESPONSIVE_MAX_CONTENT_WIDTH,
): ResponsiveLayout {
  const pageWidth = normalizeViewportWidth(viewportWidth, maximumWidth);
  const safeFontScale = Number.isFinite(fontScale) && fontScale > 0 ? fontScale : 1;
  const compact = pageWidth < 360;
  const tablet = pageWidth >= 600;
  const horizontalPadding = compact ? 14 : tablet ? 24 : 18;

  return {
    compact,
    contentWidth: pageWidth - (horizontalPadding * 2),
    fontScale: safeFontScale,
    horizontalPadding,
    largeText: safeFontScale >= 1.2,
    pageWidth,
    tablet,
  };
}

export function getTwoColumnItemWidth(contentWidth: number, gap: number) {
  const safeContentWidth = Math.max(0, contentWidth);
  const safeGap = Math.max(0, gap);
  return Math.max(0, Math.floor((safeContentWidth - safeGap) / 2));
}

