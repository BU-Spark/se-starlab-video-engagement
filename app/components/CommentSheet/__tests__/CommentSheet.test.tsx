import { fireEvent, render, screen } from '@testing-library/react';
import { CommentSheet, formatLikes } from '../CommentSheet';

// jsdom has no PointerEvent; without one, pointer events lose their coordinates and pointer id.
if (typeof window.PointerEvent === 'undefined') {
  class PointerEventPolyfill extends MouseEvent {
    pointerId: number;
    isPrimary: boolean;
    constructor(type: string, init: PointerEventInit = {}) {
      super(type, init);
      this.pointerId = init.pointerId ?? 1;
      this.isPrimary = init.isPrimary ?? true;
    }
  }
  window.PointerEvent = PointerEventPolyfill as unknown as typeof PointerEvent;
}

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

  it('likes a comment, adding one to its count, and takes the like back on a second tap', () => {
    const onLike = jest.fn();
    const comments = [{ author: 'sam', text: 'So good', likes: 12 }];
    const { rerender } = render(<CommentSheet comments={comments} onClose={jest.fn()} onLike={onLike} />);
    const heart = screen.getByRole('button', { name: 'Like comment by sam' });
    expect(heart).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(heart);
    expect(onLike).toHaveBeenLastCalledWith(0, true, expect.any(Number), false);

    rerender(<CommentSheet comments={comments} onClose={jest.fn()} onLike={onLike} likedComments={[0]} />);
    expect(heart).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByLabelText('13 likes')).toBeInTheDocument();
    fireEvent.click(heart);
    expect(onLike).toHaveBeenLastCalledWith(0, false, expect.any(Number), false);
  });

  it('lets the participant like their own comments', () => {
    const onLike = jest.fn();
    const props = { comments: [], onClose: jest.fn(), onLike, writtenComments: ['first', 'second'] };
    const { rerender } = render(<CommentSheet {...props} />);
    // Newest first: the top heart is on "second", position 1.
    fireEvent.click(screen.getAllByRole('button', { name: 'Like your comment' })[0]);
    expect(onLike).toHaveBeenLastCalledWith(1, true, expect.any(Number), true);

    rerender(<CommentSheet {...props} likedWrittenComments={[1]} />);
    expect(screen.getAllByRole('button', { name: 'Like your comment' })[0]).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByLabelText('1 like')).toBeInTheDocument();
  });

  it("posts a comment and lists the participant's own comments first, as You", () => {
    const onPost = jest.fn();
    const comments = [{ author: 'sam', text: 'So good' }];
    const { rerender } = render(<CommentSheet comments={comments} onClose={jest.fn()} onPost={onPost} />);
    const post = screen.getByRole('button', { name: 'Post' });
    expect(post).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Add comment'), { target: { value: ' me too ' } });
    fireEvent.click(post);
    expect(onPost).toHaveBeenCalledWith('me too', expect.any(Number));
    expect(screen.getByLabelText('Add comment')).toHaveValue('');

    rerender(<CommentSheet comments={comments} onClose={jest.fn()} onPost={onPost} writtenComments={['me too']} />);
    expect(screen.getByRole('dialog', { name: '2 comments' })).toBeInTheDocument();
    const items = screen.getAllByRole('listitem');
    expect(items[0]).toHaveTextContent('You');
    expect(items[0]).toHaveTextContent('me too');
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

  it('keeps every swipe and scroll away from the session while open', () => {
    const outside = { pointerDown: jest.fn(), pointerMove: jest.fn(), wheel: jest.fn(), click: jest.fn() };
    render(
      <div
        onPointerDown={outside.pointerDown}
        onPointerMove={outside.pointerMove}
        onWheel={outside.wheel}
        onClick={outside.click}
      >
        <CommentSheet comments={[{ author: 'sam', text: 'So good' }]} onClose={jest.fn()} />
      </div>
    );
    for (const target of [screen.getByRole('dialog').parentElement!, screen.getByText('So good')]) {
      fireEvent.pointerDown(target);
      fireEvent.pointerMove(target);
      fireEvent.wheel(target);
      fireEvent.click(target);
    }
    expect(outside.pointerDown).not.toHaveBeenCalled();
    expect(outside.pointerMove).not.toHaveBeenCalled();
    expect(outside.wheel).not.toHaveBeenCalled();
    expect(outside.click).not.toHaveBeenCalled();
  });

  const drag = (target: Element, from: number, to: number, timeStamp = 1000) => {
    fireEvent.pointerDown(target, { pointerId: 1, clientY: from, timeStamp: 0 });
    fireEvent.pointerMove(target, { pointerId: 1, clientY: (from + to) / 2 });
    fireEvent.pointerMove(target, { pointerId: 1, clientY: to });
    fireEvent.pointerUp(target, { pointerId: 1, clientY: to, timeStamp });
    fireEvent.click(target); // browsers end a mouse drag with a click
  };

  it('closes on a swipe down on the panel or the video above it, but not on a short one or a tap-sized move', () => {
    const onClose = jest.fn();
    render(<CommentSheet comments={[{ author: 'sam', text: 'So good' }]} onClose={onClose} />);
    // jsdom gives every event nearly the same time, so any swipe here counts as quick: one shorter than a
    // flick (30px) must spring back, and a tap-sized move is a tap (taps on the panel do nothing).
    drag(screen.getByText('So good'), 300, 325);
    drag(screen.getByText('So good'), 300, 304);
    expect(onClose).not.toHaveBeenCalled();
    drag(screen.getByText('So good'), 300, 500);
    expect(onClose).toHaveBeenCalledTimes(1);
    drag(screen.getByRole('dialog').parentElement!, 100, 300);
    expect(onClose).toHaveBeenCalledTimes(2);
    // A swipe up does nothing.
    drag(screen.getByRole('dialog').parentElement!, 300, 100);
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('on a long list, scrolls by dragging and closes on a swipe down only from the top of the list', () => {
    const scrollHeight = jest.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(900);
    const clientHeight = jest.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(300);
    const onClose = jest.fn();
    render(<CommentSheet comments={[{ author: 'sam', text: 'Long thread' }]} onClose={onClose} />);
    const list = screen.getByRole('list');
    let scrollTop = 0; // jsdom does no layout, so give the list a working scroll position
    Object.defineProperty(list, 'scrollTop', {
      get: () => scrollTop,
      set: (v: number) => (scrollTop = Math.max(0, v)),
    });
    drag(list, 500, 380); // up: scrolls down the list
    expect(list.scrollTop).toBe(120);
    drag(list, 300, 450); // down while scrolled: scrolls back up instead of closing
    expect(list.scrollTop).toBe(0);
    expect(onClose).not.toHaveBeenCalled();
    drag(list, 300, 450); // down at the top: closes
    expect(onClose).toHaveBeenCalledTimes(1);
    scrollHeight.mockRestore();
    clientHeight.mockRestore();
  });

  it('shortens large like counts', () => {
    expect(formatLikes(987)).toBe('987');
    expect(formatLikes(9876)).toBe('9,876');
    expect(formatLikes(12_500)).toBe('12.5K');
    expect(formatLikes(3_000_000)).toBe('3M');
  });
});
