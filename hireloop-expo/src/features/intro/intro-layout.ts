export type IntroLayoutMetrics = {
  buttonArrowFontSize: number;
  buttonFontSize: number;
  buttonHeight: number;
  buttonRadius: number;
  buttonTopGap: number;
  bodyFontSize: number;
  bodyLineHeight: number;
  contentBottomPadding: number;
  contentMaxWidth: number;
  headerHeight: number;
  horizontalPadding: number;
  heroCopyGap: number;
  heroHeight: number;
  heroTopOffset: number;
  heroWidth: number;
  indicatorDotGap: number;
  indicatorDotSize: number;
  indicatorGap: number;
  sectionGap: number;
  skipFontSize: number;
  titleFontSize: number;
  titleLineHeight: number;
};

function clamp(value: number, minimum: number, maximum: number) {
  return Math.min(Math.max(value, minimum), maximum);
}

export function getIntroUsableHeight(windowHeight: number, topInset: number, bottomInset: number) {
  return Math.max(windowHeight - Math.max(topInset, 0) - Math.max(bottomInset, 0), 480);
}

export function getIntroLayoutMetrics(width: number, height: number): IntroLayoutMetrics {
  const safeWidth = Math.max(width, 280);
  const safeHeight = Math.max(height, 480);
  const narrow = safeWidth < 360;
  const compact = safeHeight < 760;
  const short = safeHeight < 640;

  const horizontalPadding = clamp(safeWidth * 0.068, narrow ? 18 : 22, 38);
  const titleFontSize = clamp(safeWidth * 0.078, short ? 24 : compact ? 26 : 29, compact ? 31 : 36);
  const titleLineHeight = Math.round(titleFontSize * 1.22);
  const bodyFontSize = clamp(safeWidth * 0.043, short ? 13 : compact ? 14 : 16, compact ? 17 : 19);
  const bodyLineHeight = Math.round(bodyFontSize * 1.45);
  const headerHeight = short ? 38 : compact ? 42 : 46;
  const heroCopyGap = short ? 16 : compact ? 20 : 24;
  const sectionGap = short ? 6 : compact ? 8 : 10;
  const indicatorGap = short ? 8 : 10;
  const buttonTopGap = short ? 20 : compact ? 24 : 28;
  const buttonHeight = short ? 48 : compact ? 52 : 56;
  const indicatorDotSize = short ? 7 : 9;
  const contentBottomPadding = short ? 4 : compact ? 6 : 8;
  // Tinggi yang diterima fungsi ini sudah dikurangi safe-area inset. Anggarkan
  // seluruh elemen selain hero agar slide normal tepat muat di viewport.
  const fixedContentHeight = headerHeight
    + (short ? 0 : compact ? 2 : 4)
    + (titleLineHeight * 2)
    + (bodyLineHeight * 3)
    + heroCopyGap
    + sectionGap
    + indicatorGap
    + indicatorDotSize
    + buttonTopGap
    + buttonHeight
    + contentBottomPadding;
  const heroBudget = Math.max(safeHeight - fixedContentHeight, 168);
  const heroWidth = Math.min(safeWidth * 0.96, 480);
  const heroTargetHeight = heroWidth * (short ? 0.92 : compact ? 1.02 : 1.08);
  const heroHeight = Math.min(
    heroTargetHeight,
    heroBudget,
    440,
  );

  return {
    buttonArrowFontSize: short ? 24 : 28,
    buttonFontSize: short ? 14 : compact ? 15 : 16,
    buttonHeight,
    buttonRadius: short ? 10 : compact ? 12 : 14,
    buttonTopGap,
    bodyFontSize,
    bodyLineHeight,
    contentBottomPadding,
    contentMaxWidth: 480,
    headerHeight,
    horizontalPadding,
    heroCopyGap,
    heroHeight,
    heroTopOffset: short ? 0 : compact ? 2 : 4,
    heroWidth,
    indicatorDotGap: short ? 7 : 9,
    indicatorDotSize,
    indicatorGap,
    sectionGap,
    skipFontSize: short ? 14 : 15,
    titleFontSize,
    titleLineHeight,
  };
}
