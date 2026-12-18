import { useMemo } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';

// The reference layout is 400 points wide. Keep its proportions across phones
// and retain comfortable control sizes on tablets and in landscape.
export function useTraineeScale() {
  const { width } = useWindowDimensions();
  return Math.min(1.08, Math.max(0.8, width / 400));
}

const lengths = new Set([
  'width', 'height', 'minHeight', 'minWidth', 'maxWidth', 'right', 'top',
  'padding', 'paddingHorizontal', 'paddingVertical', 'paddingTop', 'paddingBottom', 'paddingLeft', 'paddingRight',
  'marginLeft', 'marginTop', 'marginBottom', 'gap', 'borderRadius', 'fontSize', 'lineHeight',
]);

export function useTraineeStyles(template) {
  const scale = useTraineeScale();
  return useMemo(() => StyleSheet.create(Object.fromEntries(Object.entries(template).map(([name, style]) => [
    name,
    Object.fromEntries(Object.entries(style).map(([key, value]) => [
      key, lengths.has(key) && typeof value === 'number' ? value * scale : value,
    ])),
  ]))), [scale, template]);
}
