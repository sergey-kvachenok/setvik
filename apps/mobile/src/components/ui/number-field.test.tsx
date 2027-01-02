import { act, type ComponentProps, useState } from 'react';
import type { TextInput as Input } from 'react-native';
import { afterEach, expect, it, vi } from 'vitest';

import { mount, type Mounted } from '@/testing/render-harness';
import { gesturesOn } from '@/testing/screen-gestures';

// Requirements 4.6: a tap on a number chooses all of it. What Android does with the focus is its own
// (ReactEditText); here: when the field asks for it.

const asked = vi.hoisted((): (boolean | undefined)[] => []);
vi.mock('react-native', async (original) => {
  const native = await original<{ readonly TextInput: typeof Input }>();
  return {
    ...native,
    TextInput: (props: ComponentProps<typeof Input>) => {
      asked.push(props.selectTextOnFocus);
      return <native.TextInput {...props} />;
    },
  };
});

const { NumberField } = await import('./number-field');

let m: Mounted;
const { byTestId, typeIn } = gesturesOn(() => m.container);
const Field = () => {
  const [text, setText] = useState('102,5');
  return (
    <NumberField
      testID="field"
      accessibilityLabel="Weight"
      value={text}
      onChangeText={setText}
      placeholder="—"
      onLeave={() => true}
      keyboardType="decimal-pad"
    />
  );
};

afterEach(() => {
  m.unmount();
});

it('asks for all of the number to be chosen as the focus comes, and never while it is typed', () => {
  m = mount(<Field />);
  expect(asked.at(-1)).toBe(true);
  act(() => {
    byTestId('field').focus();
  });
  expect(asked.at(-1)).toBe(false);
  typeIn('field', '9');
  expect(asked.at(-1)).toBe(false);
  act(() => {
    byTestId('field').blur();
  });
  expect(asked.at(-1)).toBe(true);
});
