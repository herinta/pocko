import { useLayoutEffect, useRef, type ComponentProps } from 'react';

type AmountProps = Omit<ComponentProps<'input'>, 'value' | 'type' | 'onChange'> & {
  value: string;
  onValueChange: (value: string) => void;
};

function group(value: string) {
  const [integer, fraction] = value.split('.');
  const formatted = integer.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return fraction === undefined ? formatted : formatted + ',' + fraction;
}

export function AmountInput({ value, onValueChange, min, max, step, ...props }: AmountProps) {
  const input = useRef<HTMLInputElement>(null);
  const caret = useRef<number | null>(null);
  const formatted = group(value);

  useLayoutEffect(() => {
    const field = input.current;
    if (!field) return;
    const invalid = value && (Number(value) < Number(min ?? 0) || Number(value) > Number(max ?? Number.MAX_SAFE_INTEGER)
      || (step !== 'any' && Number(value) % Number(step ?? 1) !== 0));
    field.setCustomValidity(invalid ? 'Check the amount.' : '');
    if (caret.current !== null) {
      const position = caret.current;
      field.setSelectionRange(position, position);
      caret.current = null;
    }
  }, [formatted, value, min, max, step]);

  return <input {...props} ref={input} type="text" inputMode="numeric" value={formatted}
    onChange={(event) => {
      const field = event.currentTarget;
      const raw = field.value;
      const offset = field.selectionStart ?? raw.length;
      const right = raw.slice(offset).replace(/\D/g, '').length;
      const digits = raw.split(',')[0].replace(/\D/g, '').replace(/^0+(?=\d)/, '');
      const next = group(digits);
      let position = next.length;
      let remaining = right;
      while (remaining > 0 && position > 0) {
        if (next[--position] !== '.') remaining--;
      }
      if (value !== digits) caret.current = position;
      onValueChange(digits);
    }} />;
}
