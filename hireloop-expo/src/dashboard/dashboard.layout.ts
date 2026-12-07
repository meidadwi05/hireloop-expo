import {getTwoColumnItemWidth} from '../shared/responsive/responsive-layout';

const DASHBOARD_IMAGE_WIDTH = 1200;
const DASHBOARD_IMAGE_HEIGHT = 835;

function clamp(value: number, minimum: number, maximum: number) {
  return Math.max(minimum, Math.min(maximum, value));
}

export function getDashboardHeroLayout(viewportWidth: number) {
  const safeWidth = Number.isFinite(viewportWidth) && viewportWidth > 0 ? viewportWidth : 390;
  const pageWidth = clamp(safeWidth, 280, 720);
  const compact = pageWidth < 390;
  const wide = pageWidth >= 600;
  const heroHeight = Math.round(clamp(
    pageWidth * (DASHBOARD_IMAGE_HEIGHT / DASHBOARD_IMAGE_WIDTH),
    220,
    501,
  ));
  const logoWidth = Math.round(clamp(pageWidth * 0.36, 132, 210));
  const logoHeight = Math.round(logoWidth * (274 / 1000));

  return {
    compact,
    contentTop: Math.round(clamp(heroHeight * 0.29, 64, 145)),
    headerGreetingGap: compact ? 24 : wide ? 36 : 32,
    headerRowHeight: Math.max(44, logoHeight),
    headerTopPadding: compact ? 18 : wide ? 24 : 22,
    heroHeight,
    horizontalPadding: compact ? 18 : pageWidth < 600 ? 28 : 36,
    logoHeight,
    logoWidth,
    wide,
  };
}

export function getDashboardSummaryIconSize(viewportWidth: number) {
  const safeWidth = Number.isFinite(viewportWidth) && viewportWidth > 0 ? viewportWidth : 390;
  const pageWidth = clamp(safeWidth, 320, 720);

  if (pageWidth <= 390) {
    return Math.round(42 + ((pageWidth - 320) / 70) * 8);
  }

  if (pageWidth <= 430) {
    return Math.round(50 + ((pageWidth - 390) / 40) * 2);
  }

  return Math.round(52 + ((pageWidth - 430) / 290) * 4);
}

export function getDashboardSummaryIconRadius(viewportWidth: number) {
  return Math.round(getDashboardSummaryIconSize(viewportWidth) * 0.26);
}

export function getDashboardSummaryGlyphSize(viewportWidth: number) {
  const safeWidth = Number.isFinite(viewportWidth) && viewportWidth > 0 ? viewportWidth : 390;
  const pageWidth = clamp(safeWidth, 320, 720);

  if (pageWidth <= 390) {
    return Math.round(20 + ((pageWidth - 320) / 70) * 3);
  }

  if (pageWidth <= 430) {
    return Math.round(23 + ((pageWidth - 390) / 40));
  }

  return Math.round(24 + ((pageWidth - 430) / 290) * 2);
}

export function getDashboardSummaryOverlap(viewportWidth: number) {
  const safeWidth = Number.isFinite(viewportWidth) && viewportWidth > 0 ? viewportWidth : 390;
  const pageWidth = clamp(safeWidth, 280, 720);

  if (pageWidth <= 320) {
    return Math.round(34 + ((pageWidth - 280) / 40) * 6);
  }

  if (pageWidth <= 430) {
    return Math.round(40 + ((pageWidth - 320) / 110) * 12);
  }

  return Math.round(52 + ((pageWidth - 430) / 290) * 4);
}

export function getDashboardResponsiveLayout(viewportWidth: number) {
  const safeWidth = Number.isFinite(viewportWidth) && viewportWidth > 0 ? viewportWidth : 390;
  const pageWidth = clamp(safeWidth, 280, 720);
  const compact = pageWidth < 360;
  const phone = pageWidth < 430;
  const wide = pageWidth >= 600;
  const contentPadding = compact ? 14 : wide ? 24 : 20;
  const contentWidth = pageWidth - (contentPadding * 2);
  const jobWidthRatio = wide ? 0.62 : 0.92;
  const summaryGap = compact ? 8 : 10;
  const summaryStacked = pageWidth < 320;

  return {
    compact,
    contentPadding,
    contentWidth,
    interviewDateWidth: compact ? 64 : 72,
    jobCardWidth: Math.round(clamp(contentWidth * jobWidthRatio, 248, 370)),
    pageWidth,
    phone,
    sectionGap: compact ? 22 : 28,
    shortcutColumns: compact ? 2 : 4,
    summaryGap,
    summaryItemMinHeight: summaryStacked ? 104 : compact ? 90 : 94,
    summaryItemWidth: getTwoColumnItemWidth(contentWidth, summaryGap),
    summaryStacked,
    wide,
  } as const;
}
