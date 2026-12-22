import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import SlotTimeline from '../components/SlotTimeline';

const sampleSlots = [
  {
    startTime: '2027-01-10T09:00:00.000Z',
    endTime: '2027-01-10T09:30:00.000Z',
    localLabel: '09:00',
    state: 'free',
    isOwn: false,
  },
  {
    startTime: '2027-01-10T09:30:00.000Z',
    endTime: '2027-01-10T10:00:00.000Z',
    localLabel: '09:30',
    state: 'free',
    isOwn: false,
  },
  {
    startTime: '2027-01-10T10:00:00.000Z',
    endTime: '2027-01-10T10:30:00.000Z',
    localLabel: '10:00',
    state: 'booked',
    isOwn: false,
  },
];

describe('SlotTimeline selection', () => {
  test('selects free slot and disables booked slot', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();

    render(<SlotTimeline slots={sampleSlots} selection={null} onSelect={onSelect} />);

    const buttons = screen.getAllByRole('button');
    expect(buttons[2]).toBeDisabled();

    await user.click(buttons[0]);
    expect(onSelect).toHaveBeenCalledWith({
      startTime: sampleSlots[0].startTime,
      endTime: sampleSlots[0].endTime,
    });
  });
});
