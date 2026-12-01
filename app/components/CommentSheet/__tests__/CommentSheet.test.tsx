import { fireEvent, render, screen } from '@testing-library/react';
import { CommentSheet, formatLikes } from '../CommentSheet';

describe('CommentSheet', () => {
  it('lists the researcher-written comments with their names and like counts', () => {
    render(
      <CommentSheet
        comments={[
          { author: 'sam', text: 'So good', likes: 12 },
          { author: 'alex', text: 'lol' },
        ]}
        onClose={jest.fn()}
      />
    );
    expect(screen.getByRole('dialog', { name: '2 comments' })).toBeInTheDocument();
    expect(screen.getByText('sam')).toBeInTheDocument();
    expect(screen.getByText('So good')).toBeInTheDocument();
    expect(screen.getByLabelText('12 likes')).toBeInTheDocument();
    // No like count is shown for a comment without one.
    expect(screen.getAllByLabelText(/likes$/)).toHaveLength(1);
  });

  it('shows an empty state and closes from the button or a tap above the panel', () => {
    const onClose = jest.fn();
    render(<CommentSheet comments={[]} onClose={onClose} />);
    expect(screen.getByText('No comments yet')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Close comments' }));
    fireEvent.click(screen.getByRole('dialog').parentElement!);
    // A tap inside the panel does not close it.
    fireEvent.click(screen.getByRole('dialog'));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('shortens large like counts', () => {
    expect(formatLikes(987)).toBe('987');
    expect(formatLikes(9876)).toBe('9,876');
    expect(formatLikes(12_500)).toBe('12.5K');
    expect(formatLikes(3_000_000)).toBe('3M');
  });
});
