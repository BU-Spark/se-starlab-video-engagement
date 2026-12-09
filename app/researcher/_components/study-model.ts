import { COUNT_HINT, parseCount } from '@/app/utils/counts';
import type {
  BlockInsert,
  BlockRow,
  BlockTypeValue,
  CommentJson,
  StudyInsert,
  StudyRow,
} from '@/app/utils/supabase/database.types';

export type BlockType = BlockTypeValue;

/**
 * UI-level choice. It is not a column: it maps onto `studies.randomized` plus `blocks.random_group`
 * following the tablet's rule in app/utils/runner/orderBlocks.ts (see `toStudyRows`).
 * - off:    randomized = false, no groups → fixed order
 * - all:    randomized = true → every block shuffled (groups are ignored, so none are stored)
 * - groups: randomized = false, researcher-chosen groups → the groups trade places (and, for groups in
 *           `shuffled_groups`, their blocks are shuffled inside too); blocks with no group stay fixed
 */
export type RandomizationMode = 'off' | 'all' | 'groups';

/** A file chosen in this browser session; uploaded to Storage on save. */
export interface LocalMedia {
  kind: 'local';
  id: string;
  file: File;
  url: string;
  status: 'loading' | 'ready' | 'error';
}

/** A file already in Storage (edit mode). `url` is a signed preview URL, or null if signing failed. */
export interface StoredMedia {
  kind: 'stored';
  id: string;
  path: string;
  name: string;
  url: string | null;
  status: 'loading' | 'ready' | 'error';
}

export type Media = LocalMedia | StoredMedia;

export function mediaName(media: Media): string {
  return media.kind === 'local' ? media.file.name : media.name;
}

/** An editable list entry (survey options); the id is a local React key only. */
export interface TextItem {
  id: string;
  label: string;
}

/** Field names follow public.studies so the save mapping stays one-to-one. */
export interface StudySettings {
  randomization: RandomizationMode;
  show_video_bar: boolean;
  show_response_buttons: boolean;
  left_button_text: string;
  right_button_text: string;
  /** Custom icon; null keeps the default thumbs-down icon. */
  left_button_icon: Media | null;
  /** Custom icon; null keeps the default thumbs-up icon. */
  right_button_icon: Media | null;
  allow_swipe_back: boolean;
  allow_pausing: boolean;
  /** Each video gets a comments button that opens its researcher-written comments. */
  show_comments: boolean;
  audio_record: boolean;
  camera_record: boolean;
  /** Calibrate each participant's eyes before the first block and record where on each video they look. */
  eye_tracking: boolean;
  /**
   * 'groups' randomization: groups whose blocks are also shuffled inside the group. Not a studies column:
   * saved as blocks.shuffle_in_group on every block of these groups.
   */
  shuffled_groups: string[];
}

export type ButtonSide = 'left' | 'right';
export const buttonKeys = {
  left: { text: 'left_button_text', icon: 'left_button_icon' },
  right: { text: 'right_button_text', icon: 'right_button_icon' },
} as const;

export type SurveyOption = TextItem;

/** A researcher-written comment shown in the tablet's comments panel. `likes` is the raw input text. */
export interface DraftComment {
  id: string;
  author: string;
  text: string;
  likes: string;
}

interface BlockBase {
  id: string;
  /** blocks.label — the stimulus name that appears in exported data. */
  label: string;
  /** blocks.random_group — only used when randomization is 'groups'. */
  random_group: string;
  /** blocks.locked — only used when randomization is 'all': the block keeps its position. */
  locked: boolean;
}

export type DraftBlock = BlockBase &
  (
    | { type: 'instructions'; body: string }
    | {
        type: 'video';
        media: Media | null;
        title: string;
        description: string;
        comments: DraftComment[];
        /** Raw input text shown under the Like / Dislike buttons ("1234", "1.2K"); blank shows the word. */
        like_count: string;
        dislike_count: string;
      }
    | { type: 'survey'; prompt: string; options: SurveyOption[] }
  );

export interface StudyDraft {
  name: string;
  settings: StudySettings;
  blocks: DraftBlock[];
}

export type ValidationErrors = Record<string, string>;

export function createId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  // getRandomValues also works in HTTP LAN previews and the Jest DOM environment.
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
}

export const textItems = (labels: string[]): TextItem[] => labels.map((label) => ({ id: createId(), label }));

export function createStudy(): StudyDraft {
  return {
    name: '',
    settings: {
      randomization: 'off',
      show_video_bar: true,
      show_response_buttons: true,
      left_button_text: '',
      right_button_text: '',
      left_button_icon: null,
      right_button_icon: null,
      allow_swipe_back: false,
      // Participants can tap the video to pause it unless the researcher turns this off.
      allow_pausing: true,
      show_comments: false,
      audio_record: false,
      camera_record: false,
      eye_tracking: false,
      shuffled_groups: [],
    },
    blocks: [],
  };
}

/**
 * Whether "By group" randomization changes anything: two or more groups trade places, or a group of two or
 * more blocks is shuffled inside. `groups` holds each block's random_group.
 */
export function groupsCanShuffle(groups: string[], shuffledGroups: string[]): boolean {
  const sizes = new Map<string, number>();
  for (const raw of groups) {
    const group = raw.trim();
    if (group) sizes.set(group, (sizes.get(group) ?? 0) + 1);
  }
  return sizes.size >= 2 || shuffledGroups.some((group) => (sizes.get(group) ?? 0) >= 2);
}

/** Prefix of generated labels; matches the design document's data example (instruction1, video1, survey1). */
const labelPrefix: Record<BlockType, string> = { instructions: 'instruction', video: 'video', survey: 'survey' };

/** instruction1, video2, survey1 … — unique among the existing labels. */
export function defaultLabel(type: BlockType, blocks: DraftBlock[]): string {
  const used = new Set(blocks.map((block) => block.label));
  let n = blocks.filter((block) => block.type === type).length + 1;
  while (used.has(labelPrefix[type] + n)) n += 1;
  return labelPrefix[type] + n;
}

/** True while a block still carries its generated label, so a chosen file name may replace it. */
export function isGeneratedLabel(label: string, type: BlockType): boolean {
  return !label.trim() || new RegExp('^' + labelPrefix[type] + '\\d+$').test(label);
}

export function createComment(): DraftComment {
  return { id: createId(), author: '', text: '', likes: '' };
}

export function createBlock(type: BlockType, existing: DraftBlock[] = []): DraftBlock {
  const base = { id: createId(), label: defaultLabel(type, existing), random_group: '', locked: false };
  if (type === 'instructions') return { ...base, type, body: '' };
  if (type === 'video') {
    return { ...base, type, media: null, title: '', description: '', comments: [], like_count: '', dislike_count: '' };
  }
  return {
    ...base,
    type,
    prompt: '',
    options: textItems(['Strongly disagree', 'Disagree', 'Neutral', 'Agree', 'Strongly agree']),
  };
}

export function moveBlock(blocks: DraftBlock[], id: string, direction: -1 | 1): DraftBlock[] {
  const from = blocks.findIndex((block) => block.id === id);
  const to = from + direction;
  if (from < 0 || to < 0 || to >= blocks.length) return blocks;
  const next = [...blocks];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}

/**
 * Inserts a copy of a block right after it: new id, a "(copy)" label (labels must be unique), new
 * survey option ids. `copyMedia` gives the copy its own media entry (a local file needs its own preview URL).
 */
export function duplicateBlock(
  blocks: DraftBlock[],
  id: string,
  copyMedia: (media: Media) => Media
): { blocks: DraftBlock[]; copy: DraftBlock | null } {
  const index = blocks.findIndex((block) => block.id === id);
  if (index < 0) return { blocks, copy: null };
  const original = blocks[index];
  const label = copyName(
    original.label.trim() || 'block',
    blocks.map((block) => block.label)
  );
  const copy: DraftBlock =
    original.type === 'survey'
      ? { ...original, id: createId(), label, options: original.options.map((o) => ({ ...o, id: createId() })) }
      : original.type === 'video'
        ? {
            ...original,
            id: createId(),
            label,
            media: original.media && copyMedia(original.media),
            comments: original.comments.map((c) => ({ ...c, id: createId() })),
          }
        : { ...original, id: createId(), label };
  return { blocks: [...blocks.slice(0, index + 1), copy, ...blocks.slice(index + 1)], copy };
}

/** Moves a block to `toIndex` (its position after the move), e.g. after dragging it in the block grid. */
export function moveBlockTo(blocks: DraftBlock[], id: string, toIndex: number): DraftBlock[] {
  const from = blocks.findIndex((block) => block.id === id);
  if (from < 0) return blocks;
  const to = Math.max(0, Math.min(blocks.length - 1, toIndex));
  if (from === to) return blocks;
  const next = [...blocks];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

export function validateStudy(draft: StudyDraft): ValidationErrors {
  const errors: ValidationErrors = {};
  const s = draft.settings;
  if (!draft.name.trim()) errors.name = 'Give your study a name.';
  if (!draft.blocks.length) errors.blocks = 'Add at least one block to your study.';
  for (const side of ['left', 'right'] as const) {
    const icon = s[buttonKeys[side].icon];
    if (icon?.kind === 'local' && icon.status !== 'ready') {
      errors[side + '.icon'] =
        icon.status === 'error' ? 'Replace or remove this unreadable image.' : 'Wait for the image preview to load.';
    }
  }
  if (s.randomization === 'all' && draft.blocks.filter((block) => !block.locked).length < 2) {
    errors.randomization = 'Leave at least two blocks unlocked to shuffle, or choose another randomization option.';
  }
  if (s.randomization === 'groups') {
    // Something must move: two groups to trade places, or one group of two or more blocks shuffled inside.
    if (
      !groupsCanShuffle(
        draft.blocks.map((block) => block.random_group),
        s.shuffled_groups
      )
    ) {
      errors.randomization =
        'Put blocks into at least two groups, or turn on "Shuffle inside" for a group of two or more blocks.';
    }
  }
  // blocks.label is unique per study (the export's Block column must identify one block).
  const labelCounts = new Map<string, number>();
  for (const block of draft.blocks) {
    const label = block.label.trim();
    if (label) labelCounts.set(label, (labelCounts.get(label) ?? 0) + 1);
  }
  for (const block of draft.blocks) {
    if (!block.label.trim()) errors[block.id + '.label'] = 'Give this block a label for the data export.';
    else if ((labelCounts.get(block.label.trim()) ?? 0) > 1)
      errors[block.id + '.label'] = 'Another block already uses this label. Each label must be unique.';
    if (block.type === 'instructions' && !block.body.trim()) {
      errors[block.id + '.body'] = 'Add the instructions participants will see.';
    }
    if (block.type === 'video') {
      if (!block.media) errors[block.id + '.media'] = 'Choose a video for this block.';
      else if (block.media.kind === 'local' && block.media.status !== 'ready')
        errors[block.id + '.media'] =
          block.media.status === 'error'
            ? 'This video cannot be played. Choose another file.'
            : 'Wait for the video preview to load.';
      // Checked even while comments are off, so the saved comments stay valid if they are switched on.
      for (const comment of block.comments) {
        if (!comment.author.trim()) errors[comment.id + '.author'] = 'Enter a name.';
        if (!comment.text.trim()) errors[comment.id + '.text'] = 'Enter the comment text.';
        if (parseCount(comment.likes) === undefined) errors[comment.id + '.likes'] = COUNT_HINT;
      }
      if (parseCount(block.like_count) === undefined) errors[block.id + '.like_count'] = COUNT_HINT;
      if (parseCount(block.dislike_count) === undefined) errors[block.id + '.dislike_count'] = COUNT_HINT;
    }
    if (block.type === 'survey') {
      if (!block.prompt.trim()) errors[block.id + '.prompt'] = 'Enter a survey question.';
      if (block.options.length < 2) errors[block.id + '.options'] = 'Include at least two response options.';
      for (const option of block.options) {
        if (!option.label.trim()) errors[option.id + '.label'] = 'Option text cannot be empty.';
      }
    }
  }
  return errors;
}

/** Keeps storage keys ASCII-safe; the original name is still saved in blocks.file_name. */
export function safeFileName(name: string): string {
  const cleaned = name
    .normalize('NFKD')
    .replace(/[^A-Za-z0-9._-]+/g, '_')
    .replace(/^[._]+/, '');
  return (cleaned || 'file').slice(-100);
}

export interface PendingUpload {
  media: LocalMedia;
  path: string;
}

/** Every local file that must reach Storage before the rows are inserted, with its object path. */
export function plannedUploads(draft: StudyDraft, studyId: string): PendingUpload[] {
  const uploads: PendingUpload[] = [];
  for (const side of ['left', 'right'] as const) {
    const icon = draft.settings[buttonKeys[side].icon];
    if (icon?.kind === 'local') {
      uploads.push({
        media: icon,
        path: studyId + '/icons/' + side + '-' + icon.id + '-' + safeFileName(icon.file.name),
      });
    }
  }
  for (const block of draft.blocks) {
    if (block.type === 'video' && block.media?.kind === 'local') {
      // The media ID keeps paths unique when a block's video is replaced by a file with the same name.
      uploads.push({
        media: block.media,
        path: studyId + '/videos/' + block.media.id + '-' + safeFileName(block.media.file.name),
      });
    }
  }
  return uploads;
}

/**
 * Files in Storage that belong to another study (imported from the library) are copied into this
 * study's folder on save, so deleting the other study never removes them from this one.
 */
export function plannedCopies(draft: StudyDraft, studyId: string): { media: StoredMedia; to: string }[] {
  const copies: { media: StoredMedia; to: string }[] = [];
  const foreign = (media: Media | null): media is StoredMedia =>
    media?.kind === 'stored' && !media.path.startsWith(studyId + '/');
  for (const side of ['left', 'right'] as const) {
    const icon = draft.settings[buttonKeys[side].icon];
    if (foreign(icon)) {
      copies.push({ media: icon, to: studyId + '/icons/' + side + '-' + icon.id + '-' + safeFileName(icon.name) });
    }
  }
  for (const block of draft.blocks) {
    if (block.type === 'video' && foreign(block.media)) {
      copies.push({
        media: block.media,
        to: studyId + '/videos/' + block.media.id + '-' + safeFileName(block.media.name),
      });
    }
  }
  return copies;
}

const blankToNull = (value: string) => value.trim() || null;

function commentsToJson(comments: DraftComment[]): CommentJson[] | null {
  if (!comments.length) return null;
  return comments.map((comment) => {
    const json: CommentJson = { author: comment.author.trim(), text: comment.text.trim() };
    const likes = parseCount(comment.likes);
    if (likes != null) json.likes = likes;
    return json;
  });
}

/**
 * Maps the editor state onto public.studies / public.blocks rows.
 * `uploadedPaths` maps LocalMedia.id → Storage object path and must cover every local file
 * (stored files keep their existing path); blob URLs and File objects never cross this boundary.
 */
export function toStudyRows(
  draft: StudyDraft,
  studyId: string,
  uploadedPaths: Record<string, string>
): { study: StudyInsert; blocks: BlockInsert[] } {
  if (Object.keys(validateStudy(draft)).length) throw new Error('Study is not ready to save.');
  const pathOf = (media: Media) => {
    // A stored file from another study has been copied into this one (uploadedPaths holds the copy).
    if (media.kind === 'stored') return uploadedPaths[media.id] ?? media.path;
    const path = uploadedPaths[media.id];
    if (!path) throw new Error('Upload every selected file before saving.');
    return path;
  };
  const s = draft.settings;
  const study: StudyInsert = {
    id: studyId,
    name: draft.name.trim(),
    randomized: s.randomization === 'all',
    show_video_bar: s.show_video_bar,
    show_response_buttons: s.show_response_buttons,
    left_button_text: s.left_button_text.trim(),
    right_button_text: s.right_button_text.trim(),
    left_button_icon_path: s.left_button_icon ? pathOf(s.left_button_icon) : null,
    right_button_icon_path: s.right_button_icon ? pathOf(s.right_button_icon) : null,
    allow_swipe_back: s.allow_swipe_back,
    allow_pausing: s.allow_pausing,
    show_comments: s.show_comments,
    audio_record: s.audio_record,
    camera_record: s.camera_record,
    eye_tracking: s.eye_tracking,
  };
  const blocks = draft.blocks.map((block, index): BlockInsert => {
    const row: BlockInsert = {
      id: block.id,
      study_id: studyId,
      position: index + 1,
      type: block.type,
      label: block.label.trim(),
      // The tablet applies groups only when the study is not fully randomized.
      random_group: s.randomization === 'groups' ? blankToNull(block.random_group) : null,
      shuffle_in_group:
        s.randomization === 'groups' &&
        !!block.random_group.trim() &&
        s.shuffled_groups.includes(block.random_group.trim()),
      locked: s.randomization === 'all' && block.locked,
      like_count: null,
      dislike_count: null,
      body: null,
      video_path: null,
      file_name: null,
      title: null,
      description: null,
      comments: null,
      prompt: null,
      options: null,
    };
    if (block.type === 'instructions') row.body = block.body.trim();
    if (block.type === 'video') {
      row.video_path = pathOf(block.media!);
      row.file_name = mediaName(block.media!);
      row.title = blankToNull(block.title);
      row.description = blankToNull(block.description);
      row.comments = commentsToJson(block.comments);
      const likeCount = parseCount(block.like_count);
      const dislikeCount = parseCount(block.dislike_count);
      row.like_count = likeCount == null ? null : String(likeCount);
      row.dislike_count = dislikeCount == null ? null : String(dislikeCount);
    }
    if (block.type === 'survey') {
      row.prompt = block.prompt.trim();
      row.options = block.options.map((option) => option.label.trim());
    }
    return row;
  });
  return { study, blocks };
}

/** Every Storage path a saved study references (icons and videos). */
export function referencedPaths(
  study: Pick<StudyRow, 'left_button_icon_path' | 'right_button_icon_path'>,
  blocks: Pick<BlockRow, 'video_path'>[]
): string[] {
  return [study.left_button_icon_path, study.right_button_icon_path, ...blocks.map((block) => block.video_path)].filter(
    (path): path is string => !!path
  );
}

/**
 * How long a study stays on the tablet after it is saved, activated or run.
 * Must match the interval in supabase/migrations/20261130000100_study_activation.sql.
 */
export const ACTIVE_DAYS = 7;

/** The active_until a save or the Activate button writes. */
export function activeUntil(now = new Date()): string {
  return new Date(now.getTime() + ACTIVE_DAYS * 24 * 60 * 60 * 1000).toISOString();
}

/** Whether the tablet shows the study: active_until is in the future. */
export function isActive(activeUntilIso: string | null | undefined, now = new Date()): boolean {
  return !!activeUntilIso && new Date(activeUntilIso).getTime() > now.getTime();
}

/**
 * The study list's line about one study's videos on the tablets, from the tablets' reports for it:
 * "5 of 8 videos downloaded", or one count per tablet when there are several.
 */
export function downloadSummary(reports: { videos_ready: number; videos_total: number }[]): string {
  if (!reports.length) return 'No tablet has downloaded it yet';
  if (reports.every((r) => r.videos_total === 0)) return 'No videos to download';
  if (reports.length === 1) return reports[0].videos_ready + ' of ' + reports[0].videos_total + ' videos downloaded';
  return (
    reports.length +
    ' tablets: ' +
    reports.map((r) => r.videos_ready + '/' + r.videos_total).join(' · ') +
    ' videos downloaded'
  );
}

/** "<name> (copy)", or "(copy 2)", "(copy 3)"… when that name is taken. */
export function copyName(name: string, existingNames: string[]): string {
  const taken = new Set(existingNames);
  const base = name + ' (copy';
  if (!taken.has(base + ')')) return base + ')';
  let n = 2;
  while (taken.has(base + ' ' + n + ')')) n++;
  return base + ' ' + n + ')';
}

/**
 * Rows for an editable copy of a saved study (used when the original is locked by runs).
 * Blocks get new ids so the copy's runs never mix with the original's; every Storage file is
 * copied under the new study's folder, so deleting either study leaves the other's files intact.
 */
export function copyStudyRows(
  study: StudyRow,
  blocks: BlockRow[],
  newId: string,
  newName: string
): { study: StudyInsert; blocks: BlockInsert[]; files: { from: string; to: string }[] } {
  const files: { from: string; to: string }[] = [];
  const copyPath = (path: string | null) => {
    if (!path) return null;
    const slash = path.indexOf('/');
    const to = newId + (slash >= 0 ? path.slice(slash) : '/' + path);
    files.push({ from: path, to });
    return to;
  };
  const studyCopy: Partial<StudyRow> & StudyInsert = {
    ...study,
    id: newId,
    name: newName,
    left_button_icon_path: copyPath(study.left_button_icon_path),
    right_button_icon_path: copyPath(study.right_button_icon_path),
  };
  delete studyCopy.created_at;
  delete studyCopy.updated_at;
  // The copy starts its own 7 days (database default), even when the original is inactive.
  delete studyCopy.active_until;
  const blockCopies = [...blocks]
    .sort((a, b) => a.position - b.position)
    .map((block, index) => {
      const copy: Partial<BlockRow> & BlockInsert = {
        ...block,
        id: createId(),
        study_id: newId,
        position: index + 1,
        video_path: copyPath(block.video_path),
      };
      delete copy.created_at;
      return copy;
    });
  return { study: studyCopy, blocks: blockCopies, files };
}

/**
 * Inverse of `toStudyRows`: rebuilds editor state from saved rows (edit mode).
 * `signedUrls` maps Storage path → preview URL; missing entries leave the preview empty.
 */
function storedMedia(signedUrls: Record<string, string>) {
  return (path: string | null, name?: string | null): StoredMedia | null =>
    path
      ? {
          kind: 'stored',
          id: createId(),
          path,
          name: name || path.split('/').pop() || path,
          url: signedUrls[path] ?? null,
          status: 'ready',
        }
      : null;
}

function blockFromRow(row: BlockRow, stored: ReturnType<typeof storedMedia>): DraftBlock {
  const base = { id: row.id, label: row.label, random_group: row.random_group ?? '', locked: row.locked ?? false };
  if (row.type === 'video') {
    return {
      ...base,
      type: 'video',
      media: stored(row.video_path, row.file_name),
      title: row.title ?? '',
      description: row.description ?? '',
      comments: (row.comments ?? []).map((comment) => ({
        id: createId(),
        author: comment.author ?? '',
        text: comment.text ?? '',
        likes: typeof comment.likes === 'number' || typeof comment.likes === 'string' ? String(comment.likes) : '',
      })),
      like_count: row.like_count ?? '',
      dislike_count: row.dislike_count ?? '',
    };
  }
  if (row.type === 'survey') {
    return { ...base, type: 'survey', prompt: row.prompt ?? '', options: textItems(row.options ?? []) };
  }
  // 'instructions' (also covers the legacy 'instruction' value written before the migration).
  return { ...base, type: 'instructions', body: row.body ?? '' };
}

/**
 * Turns blocks from the library (other studies) into new blocks for this study: new ids, labels made
 * unique ("(copy)") against the study's blocks, and the source study's files referenced until the save
 * copies them into this study's folder (see plannedCopies).
 */
export function importBlocks(
  rows: BlockRow[],
  existing: DraftBlock[],
  signedUrls: Record<string, string> = {}
): DraftBlock[] {
  const stored = storedMedia(signedUrls);
  const labels = existing.map((block) => block.label);
  return rows.map((row) => {
    const block = blockFromRow(row, stored);
    const label = labels.includes(block.label) ? copyName(block.label, labels) : block.label;
    labels.push(label);
    return { ...block, id: createId(), label, random_group: '', locked: false };
  });
}

/** A button icon from the library, as media for this study (copied into its folder on save). */
export function importIcon(path: string, signedUrls: Record<string, string> = {}): StoredMedia {
  return storedMedia(signedUrls)(path)!;
}

/** Inserts blocks so the first one lands at `at` (0 = start, blocks.length = end). */
export function insertBlocks(blocks: DraftBlock[], added: DraftBlock[], at: number): DraftBlock[] {
  const index = Math.max(0, Math.min(blocks.length, at));
  return [...blocks.slice(0, index), ...added, ...blocks.slice(index)];
}

export function fromStudyRows(
  study: StudyRow,
  blocks: BlockRow[],
  signedUrls: Record<string, string> = {}
): StudyDraft {
  const stored = storedMedia(signedUrls);
  const ordered = [...blocks].sort((a, b) => a.position - b.position);
  const randomization: RandomizationMode = study.randomized
    ? 'all'
    : ordered.some((block) => block.random_group)
      ? 'groups'
      : 'off';
  return {
    name: study.name,
    settings: {
      randomization,
      show_video_bar: study.show_video_bar,
      show_response_buttons: study.show_response_buttons,
      left_button_text: study.left_button_text ?? '',
      right_button_text: study.right_button_text ?? '',
      left_button_icon: stored(study.left_button_icon_path),
      right_button_icon: stored(study.right_button_icon_path),
      allow_swipe_back: study.allow_swipe_back,
      allow_pausing: study.allow_pausing,
      show_comments: study.show_comments ?? false,
      audio_record: study.audio_record ?? false,
      camera_record: study.camera_record ?? false,
      eye_tracking: study.eye_tracking ?? false,
      shuffled_groups: [
        ...new Set(
          ordered.flatMap((block) => (block.random_group && block.shuffle_in_group ? [block.random_group.trim()] : []))
        ),
      ],
    },
    blocks: ordered.map((row) => blockFromRow(row, stored)),
  };
}
