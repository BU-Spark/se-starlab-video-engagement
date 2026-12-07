import { COUNT_HINT } from '@/app/utils/counts';
import {
  ACTIVE_DAYS,
  activeUntil,
  downloadSummary,
  isActive,
  copyName,
  copyStudyRows,
  createBlock,
  createComment,
  createStudy,
  fromStudyRows,
  importBlocks,
  importIcon,
  insertBlocks,
  plannedCopies,
  moveBlockTo,
  duplicateBlock,
  plannedUploads,
  toStudyRows,
  validateStudy,
  type DraftBlock,
  type LocalMedia,
  type StudyDraft,
} from './study-model';

const STUDY_ID = '00000000-0000-4000-8000-000000000001';
const NOW = '2026-10-29T00:00:00+00:00';

function media(name: string, type: string): LocalMedia {
  return {
    kind: 'local',
    id: 'media-' + name,
    file: new File(['x'], name, { type }),
    url: 'blob:' + name,
    status: 'ready',
  };
}

function readyDraft(): StudyDraft {
  const draft = createStudy();
  draft.name = '  Attention study  ';
  const instructions = createBlock('instructions');
  const video = createBlock('video', [instructions]);
  const survey = createBlock('survey', [instructions, video]);
  if (instructions.type === 'instructions') instructions.body = ' Watch each video. ';
  if (video.type === 'video') {
    video.media = media('clip one.mp4', 'video/mp4');
    video.label = 'clip one.mp4';
  }
  if (survey.type === 'survey') survey.prompt = 'How engaging?';
  draft.blocks = [instructions, video, survey];
  return draft;
}

function pathsFor(draft: StudyDraft): Record<string, string> {
  return Object.fromEntries(plannedUploads(draft, STUDY_ID).map((u) => [u.media.id, u.path]));
}

function roundTrip(draft: StudyDraft, urls: Record<string, string> = {}) {
  const rows = toStudyRows(draft, STUDY_ID, pathsFor(draft));
  const restored = fromStudyRows(
    { ...rows.study, active_until: null, created_at: NOW, updated_at: NOW },
    [...rows.blocks].reverse().map((block) => ({ ...block, created_at: NOW })),
    urls
  );
  return { rows, restored };
}

test('default block labels follow the data export naming', () => {
  const blocks: DraftBlock[] = [];
  for (const type of ['instructions', 'video', 'instructions', 'survey'] as const)
    blocks.push(createBlock(type, blocks));
  expect(blocks.map((b) => b.label)).toEqual(['instruction1', 'video1', 'instruction2', 'survey1']);
});

test('maps settings onto public.studies columns', () => {
  const draft = readyDraft();
  draft.settings.left_button_text = ' No ';
  draft.settings.right_button_icon = media('star.png', 'image/png');
  draft.settings.allow_swipe_back = true;
  draft.settings.camera_record = true;
  const { study } = toStudyRows(draft, STUDY_ID, pathsFor(draft));
  expect(study).toEqual({
    id: STUDY_ID,
    name: 'Attention study',
    randomized: false,
    show_video_bar: true,
    show_response_buttons: true,
    left_button_text: 'No',
    right_button_text: '',
    left_button_icon_path: null,
    right_button_icon_path: STUDY_ID + '/icons/right-media-star.png-star.png',
    allow_swipe_back: true,
    // Tap to pause is on by default for new studies.
    allow_pausing: true,
    show_comments: false,
    audio_record: false,
    camera_record: true,
    eye_tracking: false,
  });
});

test('new studies have tap to pause on and comments off', () => {
  const { settings } = createStudy();
  expect(settings.allow_pausing).toBe(true);
  expect(settings.show_comments).toBe(false);
});

function withComments(draft: StudyDraft, ...comments: [author: string, text: string, likes: string][]) {
  const video = draft.blocks[1];
  if (video.type !== 'video') throw new Error('expected the video block');
  video.comments = comments.map(([author, text, likes]) => ({ ...createComment(), author, text, likes }));
  return video;
}

test('video comments are saved in order, trimmed, with like counts only where given', () => {
  const draft = readyDraft();
  draft.settings.show_comments = true;
  withComments(draft, [' sam ', ' So good ', '1,200'], ['alex', 'lol', ' ']);
  const { study, blocks } = toStudyRows(draft, STUDY_ID, pathsFor(draft));
  expect(study.show_comments).toBe(true);
  expect(blocks[1].comments).toEqual([
    { author: 'sam', text: 'So good', likes: 1200 },
    { author: 'alex', text: 'lol' },
  ]);
  // Other blocks, and videos without comments, store null.
  expect(blocks[0].comments).toBeNull();
  withComments(draft);
  expect(toStudyRows(draft, STUDY_ID, pathsFor(draft)).blocks[1].comments).toBeNull();
});

test('every comment needs a name and text, and likes must be a count', () => {
  const draft = readyDraft();
  const video = withComments(draft, ['', 'hi', ''], ['sam', ' ', '12.5'], ['alex', 'ok', '-3'], ['kim', 'ok', '1.2k']);
  const [a, b, c] = video.type === 'video' ? video.comments : [];
  expect(validateStudy(draft)).toEqual({
    [a.id + '.author']: 'Enter a name.',
    [b.id + '.text']: 'Enter the comment text.',
    [b.id + '.likes']: COUNT_HINT,
    [c.id + '.likes']: COUNT_HINT,
  });
});

test('video like/dislike counts accept numbers and short forms, and round-trip', () => {
  const draft = readyDraft();
  const video = draft.blocks[1];
  if (video.type !== 'video') throw new Error('fixture');
  video.like_count = '12,500';
  video.dislike_count = '1.2k';
  withComments(draft, ['sam', 'So good', '3M']);
  const { rows, restored } = roundTrip(draft);
  expect(rows.blocks[1]).toMatchObject({ like_count: '12500', dislike_count: '1.2K' });
  expect(rows.blocks[1].comments).toEqual([{ author: 'sam', text: 'So good', likes: '3M' }]);
  const back = restored.blocks[1];
  expect(back.type === 'video' && [back.like_count, back.dislike_count]).toEqual(['12500', '1.2K']);

  video.like_count = 'lots';
  expect(validateStudy(draft)).toEqual({ [video.id + '.like_count']: COUNT_HINT });
});

test('locked blocks are saved only when every block is randomized, and two must stay unlocked', () => {
  const draft = readyDraft();
  draft.blocks[0].locked = true;
  draft.settings.randomization = 'off';
  expect(roundTrip(draft).rows.blocks[0].locked).toBe(false);

  draft.settings.randomization = 'all';
  const { rows, restored } = roundTrip(draft);
  expect(rows.blocks.map((b) => b.locked)).toEqual([true, false, false]);
  expect(restored.blocks[0].locked).toBe(true);

  draft.blocks[1].locked = true;
  expect(validateStudy(draft).randomization).toMatch(/at least two blocks unlocked/);
});

test('comments and the comments setting round-trip, and copies get new comment ids', () => {
  const draft = readyDraft();
  draft.settings.show_comments = true;
  withComments(draft, ['sam', 'So good', '12'], ['alex', 'lol', '']);
  const { rows, restored } = roundTrip(draft);
  expect(restored.settings.show_comments).toBe(true);
  const video = restored.blocks[1];
  expect(video.type === 'video' && video.comments.map(({ author, text, likes }) => [author, text, likes])).toEqual([
    ['sam', 'So good', '12'],
    ['alex', 'lol', ''],
  ]);
  expect(toStudyRows(restored, STUDY_ID, {})).toEqual(rows);
  const { copy } = duplicateBlock(restored.blocks, video.id, (m) => m);
  const originalIds = video.type === 'video' ? video.comments.map((c) => c.id) : [];
  expect(copy?.type === 'video' && copy.comments.map((c) => c.text)).toEqual(['So good', 'lol']);
  expect(copy?.type === 'video' && copy.comments.some((c) => originalIds.includes(c.id))).toBe(false);
});

test('maps blocks onto public.blocks with 1-based positions and type-specific columns', () => {
  const draft = readyDraft();
  const video = draft.blocks[1];
  if (video.type === 'video') {
    video.title = ' My cat ';
    video.description = 'Line one\nLine two';
  }
  const { blocks } = toStudyRows(draft, STUDY_ID, pathsFor(draft));
  expect(blocks.map((b) => [b.position, b.type, b.label])).toEqual([
    [1, 'instructions', 'instruction1'],
    [2, 'video', 'clip one.mp4'],
    [3, 'survey', 'survey1'],
  ]);
  expect(blocks[0]).toMatchObject({ body: 'Watch each video.', prompt: null, title: null });
  expect(blocks[1]).toMatchObject({
    video_path: STUDY_ID + '/videos/media-clip one.mp4-clip_one.mp4',
    file_name: 'clip one.mp4',
    title: 'My cat',
    description: 'Line one\nLine two',
    body: null,
  });
  expect(blocks[2]).toMatchObject({
    prompt: 'How engaging?',
    options: ['Strongly disagree', 'Disagree', 'Neutral', 'Agree', 'Strongly agree'],
  });
  expect(blocks.every((b) => b.study_id === STUDY_ID && b.random_group === null)).toBe(true);
});

test('randomization follows the tablet rule: randomized shuffles all, groups only when not randomized', () => {
  const draft = readyDraft();
  draft.blocks[1].random_group = ' A ';
  draft.blocks[2].random_group = 'B';

  let rows = toStudyRows(draft, STUDY_ID, pathsFor(draft));
  expect(rows.study.randomized).toBe(false);
  expect(rows.blocks.map((b) => b.random_group)).toEqual([null, null, null]);

  draft.settings.randomization = 'all';
  rows = toStudyRows(draft, STUDY_ID, pathsFor(draft));
  expect(rows.study.randomized).toBe(true);
  expect(rows.blocks.map((b) => b.random_group)).toEqual([null, null, null]);

  draft.settings.randomization = 'groups';
  rows = toStudyRows(draft, STUDY_ID, pathsFor(draft));
  expect(rows.study.randomized).toBe(false);
  expect(rows.blocks.map((b) => b.random_group)).toEqual([null, 'A', 'B']);
});

test('group randomization needs at least two groups', () => {
  const draft = readyDraft();
  draft.settings.randomization = 'groups';
  draft.blocks[0].random_group = 'A';
  draft.blocks[2].random_group = 'A';
  expect(validateStudy(draft).randomization).toBeDefined();
  draft.blocks[2].random_group = 'B';
  expect(validateStudy(draft).randomization).toBeUndefined();
});

test('one group is enough when its blocks shuffle inside it', () => {
  const draft = readyDraft();
  draft.settings.randomization = 'groups';
  draft.blocks[1].random_group = 'A';
  draft.blocks[2].random_group = 'A';
  expect(validateStudy(draft).randomization).toBeDefined();
  draft.settings.shuffled_groups = ['A'];
  expect(validateStudy(draft).randomization).toBeUndefined();
  // A one-block group has nothing to shuffle.
  draft.blocks[2].random_group = '';
  expect(validateStudy(draft).randomization).toBeDefined();
});

test('shuffle inside is saved on every block of the group and restored', () => {
  const draft = readyDraft();
  draft.settings.randomization = 'groups';
  draft.blocks[0].random_group = 'B';
  draft.blocks[1].random_group = ' A ';
  draft.blocks[2].random_group = 'A';
  draft.settings.shuffled_groups = ['A'];
  const { rows, restored } = roundTrip(draft, { [plannedUploads(draft, STUDY_ID)[0].path]: 'https://signed/x' });
  expect(rows.blocks.map((b) => b.shuffle_in_group)).toEqual([false, true, true]);
  expect(restored.settings.shuffled_groups).toEqual(['A']);
  // Other randomization modes never store it.
  restored.settings.randomization = 'all';
  expect(toStudyRows(restored, STUDY_ID, {}).blocks.every((b) => !b.shuffle_in_group)).toBe(true);
});

test('labels are required and files must be uploaded before rows are built', () => {
  const draft = readyDraft();
  draft.blocks[0].label = ' ';
  expect(validateStudy(draft)[draft.blocks[0].id + '.label']).toBeDefined();
  draft.blocks[0].label = 'intro';
  expect(() => toStudyRows(draft, STUDY_ID, {})).toThrow('Upload every selected file');
});

test('labels must be unique within a study (blocks.label is unique per study)', () => {
  const draft = readyDraft();
  draft.blocks[2].label = ' clip one.mp4 ';
  const errors = validateStudy(draft);
  expect(errors[draft.blocks[1].id + '.label']).toMatch('must be unique');
  expect(errors[draft.blocks[2].id + '.label']).toMatch('must be unique');
  draft.blocks[2].label = 'survey1';
  expect(validateStudy(draft)[draft.blocks[2].id + '.label']).toBeUndefined();
});

test('fromStudyRows restores what toStudyRows saved', () => {
  const draft = readyDraft();
  draft.settings.randomization = 'groups';
  draft.blocks[1].random_group = 'A';
  draft.blocks[2].random_group = 'B';
  draft.settings.left_button_icon = media('no.png', 'image/png');
  draft.settings.allow_swipe_back = true;
  const video = draft.blocks[1];
  if (video.type === 'video') video.title = 'Title';
  const { rows, restored } = roundTrip(draft, { [plannedUploads(draft, STUDY_ID)[0].path]: 'https://signed/icon' });
  expect(restored.name).toBe('Attention study');
  expect(restored.settings.randomization).toBe('groups');
  expect(restored.settings.allow_swipe_back).toBe(true);
  expect(restored.settings.left_button_icon).toMatchObject({ kind: 'stored', url: 'https://signed/icon' });
  expect(restored.blocks.map((b) => [b.id, b.type, b.label, b.random_group])).toEqual(
    draft.blocks.map((b) => [b.id, b.type, b.label.trim(), b.random_group.trim()])
  );
  const restoredVideo = restored.blocks[1];
  expect(restoredVideo).toMatchObject({ type: 'video', title: 'Title', description: '' });
  expect(restoredVideo.type === 'video' && restoredVideo.media).toMatchObject({ kind: 'stored', name: 'clip one.mp4' });
  // Saving again without changes keeps the stored paths and needs no uploads.
  expect(plannedUploads(restored, STUDY_ID)).toEqual([]);
  expect(toStudyRows(restored, STUDY_ID, {})).toEqual(rows);
});

test('all-blocks randomization round-trips', () => {
  const draft = readyDraft();
  draft.settings.randomization = 'all';
  expect(roundTrip(draft).restored.settings.randomization).toBe('all');
  draft.settings.randomization = 'off';
  expect(roundTrip(draft).restored.settings.randomization).toBe('off');
});

test('rows saved before the migration still load (legacy "instruction" type, missing new columns)', () => {
  const restored = fromStudyRows(
    {
      id: STUDY_ID,
      name: 'Old',
      randomized: false,
      show_video_bar: true,
      show_response_buttons: true,
      left_button_text: '',
      right_button_text: '',
      left_button_icon_path: null,
      right_button_icon_path: null,
      allow_swipe_back: false,
      allow_pausing: false,
      created_at: NOW,
      updated_at: NOW,
    } as unknown as Parameters<typeof fromStudyRows>[0],
    [
      {
        id: 'b1',
        study_id: STUDY_ID,
        position: 1,
        type: 'instruction',
        label: 'instruction1',
        random_group: null,
        body: 'Hi',
        video_path: null,
        file_name: null,
        prompt: null,
        options: null,
        created_at: NOW,
      } as unknown as Parameters<typeof fromStudyRows>[1][number],
    ]
  );
  expect(restored.blocks[0]).toMatchObject({ type: 'instructions', body: 'Hi' });
  expect(restored.settings).toMatchObject({ audio_record: false, camera_record: false, show_comments: false });
});

test('a study is active for ACTIVE_DAYS after a save or activation, and inactive when cleared', () => {
  const now = new Date('2026-11-30T12:00:00Z');
  const until = activeUntil(now);
  expect(until).toBe(new Date(now.getTime() + ACTIVE_DAYS * 86_400_000).toISOString());
  expect(isActive(until, now)).toBe(true);
  expect(isActive(until, new Date(new Date(until).getTime() + 1))).toBe(false);
  expect(isActive(null, now)).toBe(false);
  expect(isActive(undefined, now)).toBe(false);
});

test('downloadSummary describes the videos on the tablets', () => {
  expect(downloadSummary([])).toBe('No tablet has downloaded it yet');
  expect(downloadSummary([{ videos_ready: 5, videos_total: 8 }])).toBe('5 of 8 videos downloaded');
  expect(
    downloadSummary([
      { videos_ready: 8, videos_total: 8 },
      { videos_ready: 3, videos_total: 8 },
    ])
  ).toBe('2 tablets: 8/8 · 3/8 videos downloaded');
  expect(downloadSummary([{ videos_ready: 0, videos_total: 0 }])).toBe('No videos to download');
});

test('copy names skip names already taken', () => {
  expect(copyName('Pilot', [])).toBe('Pilot (copy)');
  expect(copyName('Pilot', ['Pilot (copy)'])).toBe('Pilot (copy 2)');
  expect(copyName('Pilot', ['Pilot (copy)', 'Pilot (copy 2)', 'Pilot (copy 4)'])).toBe('Pilot (copy 3)');
});

test('copyStudyRows gives the copy new ids and its own copies of every file', () => {
  const draft = readyDraft();
  const rows = toStudyRows(draft, STUDY_ID, pathsFor(draft));
  // An inactive original: the copy still gets the database default (active for a week).
  const study = { ...rows.study, active_until: null, created_at: NOW, updated_at: NOW };
  const blocks = rows.blocks.map((block) => ({ ...block, created_at: NOW })).reverse();
  const NEW_ID = '00000000-0000-4000-8000-000000000002';
  const copy = copyStudyRows(study, blocks, NEW_ID, 'Copy');

  expect(copy.study).toEqual({
    ...rows.study,
    id: NEW_ID,
    name: 'Copy',
    left_button_icon_path: rows.study.left_button_icon_path?.replace(STUDY_ID, NEW_ID) ?? null,
    right_button_icon_path: rows.study.right_button_icon_path?.replace(STUDY_ID, NEW_ID) ?? null,
  });
  expect(copy.blocks.map((block) => block.position)).toEqual(rows.blocks.map((block) => block.position));
  copy.blocks.forEach((block, index) => {
    const original = rows.blocks[index];
    expect(block).toEqual({
      ...original,
      id: block.id,
      study_id: NEW_ID,
      video_path: original.video_path?.replace(STUDY_ID, NEW_ID) ?? null,
    });
    expect(block.id).not.toBe(original.id);
  });
  const originalPaths = [
    rows.study.left_button_icon_path,
    rows.study.right_button_icon_path,
    ...rows.blocks.map((block) => block.video_path),
  ].filter(Boolean);
  expect(copy.files.map((file) => file.from).sort()).toEqual([...originalPaths].sort());
  for (const file of copy.files) expect(file.to.startsWith(NEW_ID + '/')).toBe(true);
});

describe('moveBlockTo', () => {
  const blocks = (['instructions', 'video', 'survey', 'instructions'] as const).reduce<DraftBlock[]>(
    (list, type) => [...list, createBlock(type, list)],
    []
  );
  const order = (list: DraftBlock[]) => list.map((block) => blocks.indexOf(block));

  it('moves a block forward or backward to the given position', () => {
    expect(order(moveBlockTo(blocks, blocks[0].id, 2))).toEqual([1, 2, 0, 3]);
    expect(order(moveBlockTo(blocks, blocks[3].id, 0))).toEqual([3, 0, 1, 2]);
  });

  it('clamps the position and ignores unknown ids', () => {
    expect(order(moveBlockTo(blocks, blocks[1].id, 99))).toEqual([0, 2, 3, 1]);
    expect(moveBlockTo(blocks, 'missing', 0)).toBe(blocks);
    expect(moveBlockTo(blocks, blocks[2].id, 2)).toBe(blocks);
  });
});

describe('duplicateBlock', () => {
  it('inserts a copy right after the block with a new id, a unique label and new option ids', () => {
    const survey = { ...createBlock('survey'), label: 'rating', prompt: 'Enjoyed it?' } as DraftBlock;
    const blocks = [createBlock('instructions'), survey, createBlock('video')];
    const first = duplicateBlock(blocks, survey.id, (media) => media);
    expect(first.blocks.map((block) => block.label)).toEqual(['instruction1', 'rating', 'rating (copy)', 'video1']);
    const copy = first.blocks[2];
    expect(copy.id).not.toBe(survey.id);
    expect(copy.type === 'survey' && copy.prompt).toBe('Enjoyed it?');
    if (copy.type === 'survey' && survey.type === 'survey') {
      expect(copy.options.map((o) => o.label)).toEqual(survey.options.map((o) => o.label));
      expect(copy.options.some((o, i) => o.id === survey.options[i].id)).toBe(false);
    }
    // Copying again picks the next free label.
    expect(duplicateBlock(first.blocks, survey.id, (media) => media).copy?.label).toBe('rating (copy 2)');
  });

  it('gives a video copy its own media entry', () => {
    const video = createBlock('video');
    const media = {
      kind: 'stored',
      id: 'm1',
      path: 's/videos/a.mp4',
      name: 'a.mp4',
      url: null,
      status: 'ready',
    } as const;
    const withMedia = { ...video, media } as DraftBlock;
    const { copy } = duplicateBlock([withMedia], video.id, (m) => ({ ...m, id: 'm2' }));
    expect(copy?.type === 'video' && copy.media).toEqual({ ...media, id: 'm2' });
  });
});

describe('library import', () => {
  const OTHER_ID = '00000000-0000-4000-8000-0000000000ff';
  // Rows as another study saved them.
  function otherStudyRows() {
    const draft = readyDraft();
    draft.settings.right_button_icon = media('yes.png', 'image/png');
    const paths = Object.fromEntries(plannedUploads(draft, OTHER_ID).map((u) => [u.media.id, u.path]));
    return toStudyRows(draft, OTHER_ID, paths);
  }

  it('turns blocks from another study into new blocks with unique labels and no random group', () => {
    const { blocks: rows } = otherStudyRows();
    const existing = [{ ...createBlock('instructions'), label: 'instruction1' }];
    const imported = importBlocks(
      rows.map((row) => ({ ...row, random_group: 'A', created_at: NOW }) as never),
      existing,
      { [rows[1].video_path!]: 'https://signed/clip' }
    );
    expect(imported.map((block) => block.type)).toEqual(['instructions', 'video', 'survey']);
    expect(imported.map((block) => block.label)).toEqual(['instruction1 (copy)', 'clip one.mp4', 'survey1']);
    expect(imported.every((block, i) => block.id !== rows[i].id && block.random_group === '')).toBe(true);
    expect(imported[1].type === 'video' && imported[1].media).toMatchObject({
      kind: 'stored',
      path: rows[1].video_path,
      url: 'https://signed/clip',
    });
  });

  it('inserts imported blocks at the start, the end or after a block', () => {
    const blocks = [createBlock('instructions'), createBlock('survey')];
    const added = [createBlock('video')];
    expect(insertBlocks(blocks, added, 0)[0]).toBe(added[0]);
    expect(insertBlocks(blocks, added, 1)[1]).toBe(added[0]);
    expect(insertBlocks(blocks, added, 99)[2]).toBe(added[0]);
  });

  it("copies another study's files into this study's folder when saving", () => {
    const { study, blocks: rows } = otherStudyRows();
    const draft = readyDraft();
    draft.blocks = importBlocks(rows as never, [], {});
    draft.settings.right_button_icon = importIcon(study.right_button_icon_path!);
    const copies = plannedCopies(draft, STUDY_ID);
    expect(copies.map((copy) => copy.media.path)).toEqual([study.right_button_icon_path, rows[1].video_path]);
    expect(copies.every((copy) => copy.to.startsWith(STUDY_ID + '/'))).toBe(true);
    // The saved rows point at the copies, not at the other study's files.
    const saved = toStudyRows(draft, STUDY_ID, Object.fromEntries(copies.map((c) => [c.media.id, c.to])));
    expect(saved.study.right_button_icon_path).toBe(copies[0].to);
    expect(saved.blocks[1].video_path).toBe(copies[1].to);
    // Files already in this study's folder are not copied again.
    expect(plannedCopies(draft, OTHER_ID)).toEqual([]);
  });
});
