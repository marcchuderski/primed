import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { Stepper } from './Stepper.tsx';

function Weight({ onValue }: { onValue: (v: number) => void }) {
  const [value, setValue] = useState(150);
  return (
    <Stepper
      label="Gewicht"
      value={value}
      min={10}
      max={3000}
      step={10}
      unit="g"
      editable
      onChange={(v) => {
        setValue(v);
        onValue(v);
      }}
    />
  );
}

describe('Stepper (editable, 12.27)', () => {
  it('takes a typed value on leaving the field', async () => {
    const onValue = vi.fn();
    render(<Weight onValue={onValue} />);
    const field = screen.getByRole('textbox', { name: 'Gewicht' });
    await userEvent.clear(field);
    await userEvent.type(field, '275{Enter}');
    expect(onValue).toHaveBeenLastCalledWith(275);
    expect(field).toHaveValue('275');
  });

  it('clamps to the range and keeps the old value when emptied', async () => {
    const onValue = vi.fn();
    render(<Weight onValue={onValue} />);
    const field = screen.getByRole('textbox', { name: 'Gewicht' });
    await userEvent.clear(field);
    await userEvent.type(field, '5{Enter}');
    expect(onValue).toHaveBeenLastCalledWith(10);
    await userEvent.clear(field);
    await userEvent.tab();
    expect(field).toHaveValue('10');
  });

  it('still steps with plus and minus', async () => {
    const onValue = vi.fn();
    render(<Weight onValue={onValue} />);
    await userEvent.click(screen.getByRole('button', { name: 'Gewicht erhöhen' }));
    expect(onValue).toHaveBeenLastCalledWith(160);
    expect(screen.getByRole('textbox', { name: 'Gewicht' })).toHaveValue('160');
  });
});
