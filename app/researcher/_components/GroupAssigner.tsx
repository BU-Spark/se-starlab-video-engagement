'use client';

import { clsx } from 'clsx';
import { useMemo, useState } from 'react';
import { orderBlocks } from '@/app/utils/runner/orderBlocks';
import { blockInfo } from './BlockLibrary';
import Icon from './Icon';
import { groupsCanShuffle, type DraftBlock } from './study-model';
import { groupTint, useCardFlip } from './useCardFlip';
import styles from './StudyBuilder.module.css';
import own from './GroupAssigner.module.css';

/** The next free group name: A, B, … Z, then G27, G28, … */
function nextGroupName(used: string[]): string {
  for (let i = 0; i < 26; i++) {
    const name = String.fromCharCode(65 + i);
    if (!used.includes(name)) return name;
  }
  let n = 27;
  while (used.includes('G' + n)) n += 1;
  return 'G' + n;
}

/** Short text describing what a block shows, for its card. */
function blockText(block: DraftBlock): string {
  if (block.type === 'instructions') return block.body.trim() || 'No instruction text yet';
  if (block.type === 'video') return block.title.trim() || (block.media ? 'Video' : 'No video chosen yet');
  return block.prompt.trim() || 'No question yet';
}

/**
 * Popup for "By group" randomization: pick a group, click blocks to put them in it, choose whether the group's
 * blocks are also shuffled inside it, and shuffle to see the order the way the tablet makes it. Apply hands
 * back each block's group ('' = fixed in place) and the groups that shuffle inside.
 */
export default function GroupAssigner({
  blocks,
  shuffledGroups: initialShuffled,
  onApply,
  onCancel,
}: {
  blocks: DraftBlock[];
  shuffledGroups: string[];
  onApply: (groups: Record<string, string>, shuffledGroups: string[]) => void;
  onCancel: () => void;
}) {
  const [groups, setGroups] = useState<Record<string, string>>(() =>
    Object.fromEntries(blocks.map((block) => [block.id, block.random_group.trim()]))
  );
  const [names, setNames] = useState<string[]>(() => {
    const existing = [...new Set(blocks.map((block) => block.random_group.trim()).filter(Boolean))];
    return existing.length ? existing.sort() : ['A'];
  });
  const [active, setActive] = useState<string>(names[0]);
  /** Groups whose blocks are also shuffled inside the group. */
  const [shuffled, setShuffled] = useState<string[]>(initialShuffled);
  /** A shuffled example order (block ids); null shows your order. */
  const [order, setOrder] = useState<string[] | null>(null);
  /** Groups were changed while a shuffle is shown: the cards stay put until the next shuffle. */
  const [stale, setStale] = useState(false);
  const flip = useCardFlip(order);

  const sizes = useMemo(() => {
    const counts = new Map<string, number>();
    for (const group of Object.values(groups)) if (group) counts.set(group, (counts.get(group) ?? 0) + 1);
    return counts;
  }, [groups]);
  // Two groups to trade places, or one group of two or more blocks shuffled inside.
  const canShuffle = groupsCanShuffle(Object.values(groups), shuffled);
  const activeShuffled = shuffled.includes(active);
  const shown = order ? order.flatMap((id) => blocks.filter((block) => block.id === id)) : blocks;

  function assign(blockId: string) {
    if (order) setStale(true);
    setGroups((current) => ({ ...current, [blockId]: current[blockId] === active ? '' : active }));
  }

  function toggleShuffleInside() {
    if (order) setStale(true);
    setShuffled((current) => (current.includes(active) ? current.filter((g) => g !== active) : [...current, active]));
  }

  function addGroup() {
    const name = nextGroupName(names);
    setNames((current) => [...current, name]);
    setActive(name);
  }

  function shuffle() {
    const next = orderBlocks(
      blocks.map((block) => ({
        id: block.id,
        randomGroup: groups[block.id] || undefined,
        shuffleInGroup: shuffled.includes(groups[block.id]),
      })),
      false
    ).map((block) => block.id);
    flip.remember();
    setOrder(next);
    setStale(false);
  }

  function reset() {
    flip.remember();
    setOrder(null);
    setStale(false);
  }

  return (
    <div
      className={styles.modalBackdrop}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div
        className={clsx(styles.modal, own.modal)}
        role="dialog"
        aria-modal="true"
        aria-labelledby="group-assigner-title"
        onKeyDown={(e) => {
          if (e.key === 'Escape') onCancel();
        }}
      >
        <div className={styles.modalHeader}>
          <h3 id="group-assigner-title" className={own.title}>
            Assign random groups
          </h3>
          <span className={styles.blockCardSpacer} />
          <button type="button" className={styles.iconButton} aria-label="Close" onClick={onCancel}>
            <Icon name="close" size={17} />
          </button>
        </div>

        <div className={own.body}>
          <p className={own.help}>
            Pick a group, then click blocks to put them in it (click again to take one out). For every participant the
            groups trade places as whole units; blocks with no group stay where they are.
          </p>
          <p className={own.help}>
            <strong>Shuffle inside</strong> also mixes up the order of the blocks within a group. Leave it off to keep
            blocks that belong together in order, such as a video followed by its survey question. Turn it on for a set
            of blocks that can come in any order, such as several videos between a fixed intro and a fixed final survey;
            one group is enough for that.
          </p>

          <div className={own.palette} role="radiogroup" aria-label="Group to assign">
            {names.map((name) => {
              const tint = groupTint(name, names);
              return (
                <button
                  key={name}
                  type="button"
                  role="radio"
                  aria-checked={active === name}
                  className={clsx(own.chip, active === name && own.chipActive)}
                  style={{ background: tint.background, borderColor: tint.border, color: tint.text }}
                  onClick={() => setActive(name)}
                >
                  Group {name}
                  {shuffled.includes(name) && <span className={own.chipNote}>shuffled inside</span>}
                  <span className={own.chipCount}>{sizes.get(name) ?? 0}</span>
                </button>
              );
            })}
            <button type="button" className={own.addChip} onClick={addGroup}>
              <Icon name="plus" size={14} /> New group
            </button>
          </div>

          <div className={own.shuffleRow}>
            <span>
              <strong>Shuffle inside Group {active}</strong>
              <span className={own.shuffleHint}>
                {activeShuffled
                  ? 'Group ' + active + "'s blocks come in a new random order for each participant."
                  : 'Group ' + active + "'s blocks keep the order you set."}
              </span>
            </span>
            <button
              type="button"
              role="switch"
              aria-label={'Shuffle inside Group ' + active}
              aria-checked={activeShuffled}
              className={styles.switch}
              onClick={toggleShuffleInside}
            >
              <span />
            </button>
          </div>

          <ol className={own.cards} aria-label={order ? 'Example order' : 'Blocks'}>
            {shown.map((block, index) => {
              const group = groups[block.id];
              const tint = group ? groupTint(group, names) : null;
              const yourPosition = blocks.indexOf(block);
              return (
                <li key={block.id} ref={flip.cardRef(block.id)}>
                  <button
                    type="button"
                    className={own.card}
                    style={tint ? { background: tint.background, borderColor: tint.border } : undefined}
                    aria-pressed={group === active}
                    aria-label={
                      'Block ' +
                      (yourPosition + 1) +
                      ', ' +
                      block.label +
                      (group ? ', in group ' + group : ', no group') +
                      '. Click to ' +
                      (group === active ? 'remove it from' : 'put it in') +
                      ' group ' +
                      active
                    }
                    onClick={() => assign(block.id)}
                  >
                    <span className={own.cardTop}>
                      <span className={own.number}>{String(index + 1).padStart(2, '0')}</span>
                      {order && yourPosition !== index && (
                        <span className={own.moved}>was {String(yourPosition + 1).padStart(2, '0')}</span>
                      )}
                      <span className={own.type}>
                        <Icon name={blockInfo[block.type].icon} size={13} />
                        {blockInfo[block.type].title}
                      </span>
                      <span className={own.groupTag} style={tint ? { color: tint.text } : undefined}>
                        {group ? 'Group ' + group : 'Fixed'}
                      </span>
                    </span>
                    <strong className={own.label}>{block.label}</strong>
                    <span className={own.text}>{blockText(block)}</span>
                  </button>
                </li>
              );
            })}
          </ol>

          {!canShuffle && (
            <p className={own.warning}>
              Put blocks into at least two groups so they can trade places, or turn on Shuffle inside for a group of two
              or more blocks.
            </p>
          )}
          {order && (
            <p className={own.note} role="status">
              {stale
                ? 'You changed the groups since this shuffle; select Shuffle again to see the new order.'
                : "One example of a participant's order. Every participant gets a new shuffle."}{' '}
              You can keep assigning groups here. Apply keeps your order and saves only the groups and their Shuffle
              inside settings.
            </p>
          )}
        </div>

        <div className={styles.modalFooter}>
          <div className={own.footerLeft}>
            <button type="button" className={styles.secondaryButton} disabled={!canShuffle} onClick={shuffle}>
              <Icon name="arrowRight" size={15} />
              {order ? 'Shuffle again' : 'Shuffle'}
            </button>
            {order && (
              <button type="button" className={styles.secondaryButton} onClick={reset}>
                Back to my order
              </button>
            )}
          </div>
          <button type="button" className={styles.secondaryButton} onClick={onCancel}>
            Cancel
          </button>
          <button
            type="button"
            className={styles.primaryButton}
            onClick={() => {
              // Keep only groups that still have blocks.
              const used = new Set(Object.values(groups).filter(Boolean));
              onApply(
                groups,
                shuffled.filter((group) => used.has(group))
              );
            }}
          >
            Apply
          </button>
        </div>
      </div>
    </div>
  );
}
