import {useWindowDimensions} from 'react-native';

import {
  getResponsiveLayout,
  RESPONSIVE_MAX_CONTENT_WIDTH,
} from './responsive-layout';

export function useResponsiveLayout(maximumWidth = RESPONSIVE_MAX_CONTENT_WIDTH) {
  const {fontScale, height, width} = useWindowDimensions();
  const layout = getResponsiveLayout(width, fontScale, maximumWidth);

  return {
    ...layout,
    viewportHeight: height,
    viewportWidth: width,
  };
}

