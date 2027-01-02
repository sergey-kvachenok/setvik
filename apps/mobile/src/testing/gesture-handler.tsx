import { type ReactNode, type TouchEvent, useRef } from 'react';
import type {
  GestureTouchEvent,
  PanGestureConfig,
  PanGestureEvent,
  TapGestureConfig,
} from 'react-native-gesture-handler';

/**
 * Tests only: the pan and the tap of react-native-gesture-handler over the touches of the page, one finger and no least
 * distance, told in the order Android's PanGestureHandler tells it. Nothing is laid out here, so the place of a finger in the view
 * is that on the page. Who gets a touch that a list would scroll by is decided on the phone: only a device shows it.
 */

type Gesture = { readonly pan?: PanGestureConfig; readonly tap?: TapGestureConfig };
type Phase = 'idle' | 'began' | 'active';

const eventOf = ({ changedTouches }: TouchEvent): PanGestureEvent => {
  const { pageX = 0, pageY = 0 } = changedTouches[0] ?? {};
  return { x: pageX, y: pageY, absoluteX: pageX, absoluteY: pageY } as PanGestureEvent;
};

export const usePanGesture = (pan: PanGestureConfig): Gesture => ({ pan });
export const useTapGesture = (tap: TapGestureConfig): Gesture => ({ tap });
export const useCompetingGestures = (...gestures: readonly Gesture[]): Gesture =>
  Object.assign({}, ...gestures) as Gesture;

export const GestureDetector = ({
  gesture: { pan, tap },
  children,
}: {
  readonly gesture: Gesture;
  readonly children: ReactNode;
}) => {
  const phase = useRef<Phase>('idle');
  const finish = (event: TouchEvent, canceled: boolean) => {
    if (phase.current === 'idle') return;
    phase.current = 'idle';
    pan?.onFinalize?.({ ...eventOf(event), canceled });
  };
  return (
    <div
      style={{ display: 'contents' }}
      onTouchStart={(event) => {
        if (event.touches.length > 1) {
          finish(event, true);
          return;
        }
        phase.current = 'began';
        pan?.onBegin?.(eventOf(event));
      }}
      onTouchMove={(event) => {
        if (phase.current === 'idle') return;
        phase.current = 'active';
        if (typeof pan?.onUpdate === 'function') pan.onUpdate(eventOf(event) as never);
      }}
      onTouchEnd={(event) => {
        if (phase.current === 'idle') return;
        const { absoluteX, absoluteY } = eventOf(event);
        const changedTouches = [{ id: 0, x: absoluteX, y: absoluteY, absoluteX, absoluteY }];
        pan?.onTouchesUp?.({ changedTouches } as unknown as GestureTouchEvent);
        // A finger that never moved is no pan: it fails, and is a tap.
        const isTap = phase.current !== 'active';
        finish(event, isTap);
        if (isTap) tap?.onActivate?.(eventOf(event));
      }}
      onTouchCancel={(event) => {
        finish(event, true);
      }}
    >
      {children}
    </div>
  );
};
