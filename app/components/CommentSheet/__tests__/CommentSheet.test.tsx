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

  it('lets swipes and scrolls on a short panel reach the video, but keeps those on a scrollable list', () => {
    const outside = { pointerDown: jest.fn(), wheel: jest.fn() };
    const { unmount } = render(
      <div onPointerDown={outside.pointerDown} onWheel={outside.wheel}>
        <CommentSheet comments={[{ author: 'sam', text: 'So good' }]} onClose={jest.fn()} />
      </div>
    );
    // Above the panel and on a list with nothing to scroll: both move between videos.
    fireEvent.pointerDown(screen.getByRole('dialog').parentElement!);
    fireEvent.pointerDown(screen.getByText('So good'));
    fireEvent.wheel(screen.getByText('So good'));
    expect(outside.pointerDown).toHaveBeenCalledTimes(2);
    expect(outside.wheel).toHaveBeenCalledTimes(1);
    unmount();

    // A list taller than the panel keeps its swipes so it can scroll.
    const scrollHeight = jest.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(900);
    const clientHeight = jest.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(300);
    const inside = { pointerDown: jest.fn(), wheel: jest.fn() };
    render(
      <div onPointerDown={inside.pointerDown} onWheel={inside.wheel}>
        <CommentSheet comments={[{ author: 'sam', text: 'Long thread' }]} onClose={jest.fn()} />
      </div>
    );
    fireEvent.pointerDown(screen.getByText('Long thread'));
    fireEvent.wheel(screen.getByText('Long thread'));
    expect(inside.pointerDown).not.toHaveBeenCalled();
    expect(inside.wheel).not.toHaveBeenCalled();
    // Dragging the list scrolls it.
    const list = screen.getByRole('list');
    let scrollTop = 0; // jsdom does no layout, so give the list a working scroll position
    Object.defineProperty(list, 'scrollTop', { get: () => scrollTop, set: (v: number) => (scrollTop = v) });
    fireEvent.pointerDown(list, { pointerId: 1, isPrimary: true, clientY: 500 });
    fireEvent.pointerMove(list, { pointerId: 1, clientY: 380 });
    fireEvent.pointerUp(list, { pointerId: 1, clientY: 380 });
    expect(list.scrollTop).toBe(120);
    // The header is not part of the list: a swipe there still moves between videos.
    fireEvent.pointerDown(screen.getByText('1 comment'));
    expect(inside.pointerDown).toHaveBeenCalledTimes(1);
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
