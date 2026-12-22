import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import BookingForm from '../components/BookingForm';

describe('BookingForm conflict handling', () => {
  test('displays 409 conflict message and lets user choose a suggested slot', async () => {
    const user = userEvent.setup();
    const onPickSuggestion = vi.fn();
    const onClearConflict = vi.fn();

    const suggestion = {
      startTime: '2027-01-10T14:00:00.000Z',
      endTime: '2027-01-10T14:30:00.000Z',
    };

    render(
      <BookingForm
        selection={{
          startTime: '2027-01-10T13:00:00.000Z',
          endTime: '2027-01-10T13:30:00.000Z',
        }}
        conflict={{
          message: 'Room is already booked for the selected time',
          suggestions: [suggestion],
        }}
        submitting={false}
        onSubmit={vi.fn()}
        onPickSuggestion={onPickSuggestion}
        onClearConflict={onClearConflict}
      />
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Room is already booked for the selected time'
    );
    expect(screen.getByText(/your selection has been kept/i)).toBeInTheDocument();

    const buttons = screen.getAllByRole('button');
    const suggestionButton = buttons.find((btn) => btn.type === 'button');
    await user.click(suggestionButton);

    expect(onPickSuggestion).toHaveBeenCalledWith(suggestion);
    expect(onClearConflict).toHaveBeenCalled();
  });
});
