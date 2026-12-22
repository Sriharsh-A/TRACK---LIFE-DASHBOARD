import Svg, { Circle, Path, Rect } from 'react-native-svg';

const LINES = {
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  close: 'M6 6l12 12M18 6L6 18',
  play: 'M8 5.5v13l11-6.5z',
  pause: 'M8.5 6v12M15.5 6v12',
  swap: 'M4 8h14l-3.5-3.5M20 16H6l3.5 3.5',
  undo: 'M9 5L4 10l5 5M4 10h10a5.5 5.5 0 010 11h-3',
  dumbbell: 'M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12',
  steps: 'M7 4c2 0 2.5 2.5 2 5s-.5 3-2 3-2.500-1-2.500-3.500S5 4 7 4zM5.200 14.500l3.300-.3c.2 2-.4 3.300-1.500 3.300s-1.800-1-1.800-3zM17 7c2 0 2.500 2 2.500 4.500S18.500 15 17 15s-1.500-.5-2-3 0-5 2-5zM15.500 17.200l3.300.3c0 2-.7 3-1.800 3s-1.700-1.300-1.500-3.300z',
  weight: 'M5 5h14a1.500 1.500 0 011.500 1.500v11A1.500 1.500 0 0119 19H5a1.500 1.500 0 01-1.500-1.500v-11A1.500 1.500 0 015 5zM8 11.500a4 4 0 018 0zM12 11.500l1.500-2',
  food: 'M4 11h16a8 8 0 01-16 0zM8 8c0-1.500 1.500-1.500 1.500-3M13 8c0-1.500 1.500-1.500 1.500-3M8 20h8',
  history: 'M12 7v5l3.500 2M4 12a8 8 0 108-8c-3 0-5 1.500-6.500 3.500M5 3.500v4h4',
  person: 'M12 11.500a3.700 3.700 0 100-7.400 3.700 3.700 0 000 7.400zM4.500 20c.8-4 4-5.500 7.500-5.500s6.700 1.500 7.500 5.500',
  calendar: 'M5 6h14v13.500H5zM5 10h14M9 3.500V8M15 3.500V8',
} as const;

export type IconName = 'home' | 'fitness' | 'finances' | 'career' | 'settings' | keyof typeof LINES;

interface IconProps {
  name: IconName;
  size?: number;
  color: string;
  strokeWidth?: number;
}

/** One hand-drawn set: same grid, same line weight, square ends. An icon always names an action or a place. */
export function Icon({ name, size = 24, color, strokeWidth = 1.75 }: IconProps) {
  const common = { stroke: color, strokeWidth, fill: 'none', strokeLinecap: 'square' as const, strokeLinejoin: 'miter' as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name in LINES ? <Path d={LINES[name as keyof typeof LINES]} {...common} /> : null}
      {name === 'home' && (
        <>
          <Path d="M3.5 10.5 12 3.5l8.5 7" {...common} />
          <Path d="M5.5 9v10.5h13V9" {...common} />
          <Path d="M10 19.5v-5h4v5" {...common} />
        </>
      )}
      {name === 'fitness' && (
        <>
          <Path d="M3 12h3l2.5-6 4 12 2.5-6H21" {...common} />
        </>
      )}
      {name === 'finances' && (
        <>
          <Rect x="3" y="6" width="18" height="13" rx="1.5" {...common} />
          <Path d="M3 10h18" {...common} />
          <Circle cx="16.5" cy="14.5" r="1.5" {...common} />
        </>
      )}
      {name === 'career' && (
        <>
          <Path d="M4 18 9.5 12.5l3.5 3.5L20 9" {...common} />
          <Path d="M15 9h5v5" {...common} />
        </>
      )}
      {name === 'settings' && (
        <>
          <Circle cx="12" cy="12" r="3" {...common} />
          <Path
            d="M19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.3.9a7 7 0 0 0-2.1-1.2L14.2 3h-4l-.4 2.6a7 7 0 0 0-2.1 1.2l-2.3-.9-2 3.4 2 1.5a7 7 0 0 0 0 2.4l-2 1.5 2 3.4 2.3-.9a7 7 0 0 0 2.1 1.2l.4 2.6h4l.4-2.6a7 7 0 0 0 2.1-1.2l2.3.9 2-3.4-2-1.5c.1-.4.1-.8.1-1.2Z"
            {...common}
          />
        </>
      )}
    </Svg>
  );
}
