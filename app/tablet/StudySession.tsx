'use client';

import { useEffect, useRef, useState } from 'react';
import type { GazeModel } from '@/app/utils/gaze/calibration';
import type { FaceTracker } from '@/app/utils/gaze/faceTracker';
import { GazeBuffer } from '@/app/utils/gaze/gazeBuffer';
import { useGaze } from '@/app/utils/gaze/useGaze';
import { toVideoPoint } from '@/app/utils/gaze/videoPoint';
import type { Block, LikeDislike, RunResult, Study } from '@/app/types';
import { useBlockRunner } from '@/app/hooks';
import { MAX_COMMENT_LENGTH } from '@/app/utils/runner';
import type { MediaMap } from '@/app/utils/preload/preloadStudy';
import { ReelsViewport } from '../components/ReelsViewport';
import { InstructionsSlide } from '../components/InstructionsSlide';
import { VideoSlide } from '../components/VideoSlide';
import { SurveySlide } from '../components/SurveySlide';

interface StudySessionProps {
  study: Study;
  /** Blocks already ordered/randomized for this participant */
  blocks: Block[];
  participantId: string;
  startedAtIso: string;
  media: MediaMap;
  onComplete: (run: RunResult) => void;
  /** Present when the study tracks the eyes and this participant's calibration succeeded */
  eyeTracking?: { tracker: FaceTracker; model: GazeModel; error: number } | null;
}

/** What the participant did in one video's comments; `likedOwn` holds positions in `written`. */
interface CommentState {
  liked: number[];
  likedOwn: number[];
  written: string[];
}
const EMPTY_COMMENTS: CommentState = { liked: [], likedOwn: [], written: [] };

/** Runs one participant through every block and reports the RunResult when the last block is swiped away. */
export function StudySession({
  study,
  blocks,
  participantId,
  startedAtIso,
  media,
  onComplete,
  eyeTracking = null,
}: StudySessionProps) {
  const {
    state,
    start,
    next,
    previous,
    pressButton,
    chooseBubble,
    videoPlaying,
    pauseVideo,
    resumeVideo,
    openComments,
    closeComments,
    likeComment,
    writeComment,
  } = useBlockRunner(blocks);
  const reported = useRef(false);
  // Sound on/off carries over from one video to the next.
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  // What the participant did in each video's comments: kept for the whole session, so going back to a
  // video shows their likes and comments again. Only this participant ever sees their comments.
  const [commentState, setCommentState] = useState<Record<string, CommentState>>({});
  const likeCommentOn = (blockId: string, comment: number, liked: boolean, at: number, own: boolean) => {
    setCommentState((all) => {
      const entry = all[blockId] ?? EMPTY_COMMENTS;
      const key = own ? 'likedOwn' : 'liked';
      const rest = entry[key].filter((i) => i !== comment);
      return { ...all, [blockId]: { ...entry, [key]: liked ? [...rest, comment] : rest } };
    });
    likeComment(blockId, comment, liked, own, at);
  };

  // A video's Like / Dislike stays shown when the participant comes back to it later in the session, as on
  // TikTok/Reels, and can still be switched, or taken back by tapping it again. The data records the
  // choice on the viewing in which it was made (taken back = no choice on that viewing).
  const [responses, setResponses] = useState<Record<string, LikeDislike | null>>({});
  const respond = (blockId: string, choice: LikeDislike, at: number) => {
    const next = responses[blockId] === choice ? null : choice;
    setResponses((all) => ({ ...all, [blockId]: next }));
    pressButton(next, at);
  };
  const postCommentOn = (blockId: string, text: string, at: number) => {
    const clean = text.trim().slice(0, MAX_COMMENT_LENGTH);
    if (!clean) return;
    setCommentState((all) => {
      const entry = all[blockId] ?? EMPTY_COMMENTS;
      return { ...all, [blockId]: { ...entry, written: [...entry.written, clean] } };
    });
    writeComment(blockId, clean, at);
  };

  // Eye tracking: each gaze point that lands on the video being watched is kept for that viewing.
  const gaze = useRef(new GazeBuffer());
  const viewing = useRef(state.current);
  useEffect(() => {
    viewing.current = state.current;
  });
  useGaze(eyeTracking?.tracker ?? null, eyeTracking?.model ?? null, (point) => {
    const current = viewing.current;
    if (!current || current.pausedAt !== null) return;
    const video = document.querySelector<HTMLVideoElement>('video[data-active-video]');
    if (!video) return; // not a video block
    const rect = video.getBoundingClientRect();
    const fit = getComputedStyle(video).objectFit === 'contain' ? 'contain' : 'cover';
    const onVideo = toVideoPoint(
      { x: point.x * window.innerWidth, y: point.y * window.innerHeight },
      rect,
      { width: video.videoWidth, height: video.videoHeight },
      fit
    );
    if (!onVideo) return;
    gaze.current.add(
      current.startedAtIso,
      point.at - current.startedAt,
      video.currentTime * 1000,
      onVideo.x,
      onVideo.y
    );
  });

  useEffect(() => {
    start();
  }, [start]);

  useEffect(() => {
    if (!state.finished || reported.current) return;
    reported.current = true;
    onComplete({
      studyId: study.id,
      studyName: study.name,
      participantId,
      startedAtIso,
      completedAtIso: new Date().toISOString(),
      blockOrder: blocks.map((b) => b.id),
      rows: gaze.current.attachTo(state.rows),
      ...(eyeTracking ? { gazeError: eyeTracking.error } : {}),
    });
  }, [state.finished, state.rows, study, participantId, startedAtIso, blocks, onComplete, eyeTracking]);

  const renderSlide = (block: Block, active: boolean) => {
    switch (block.type) {
      case 'instructions':
        return <InstructionsSlide block={block} />;
      case 'video':
        return (
          <VideoSlide
            src={media.get(block.videoUrl) ?? block.videoUrl}
            active={active}
            display={study.display}
            controls={study.controls}
            leftIconSrc={study.display.leftIcon && (media.get(study.display.leftIcon) ?? study.display.leftIcon)}
            rightIconSrc={study.display.rightIcon && (media.get(study.display.rightIcon) ?? study.display.rightIcon)}
            title={block.title}
            description={block.description}
            comments={block.comments}
            onCommentsOpen={(at) => openComments(block.id, at)}
            onCommentsClose={(at) => closeComments(block.id, at)}
            likedComments={commentState[block.id]?.liked}
            writtenComments={commentState[block.id]?.written}
            likedWrittenComments={commentState[block.id]?.likedOwn}
            onCommentLike={(comment, liked, at, own) => likeCommentOn(block.id, comment, liked, at, own)}
            onCommentPost={(text, at) => postCommentOn(block.id, text, at)}
            response={responses[block.id] ?? null}
            likeCount={block.likeCount}
            dislikeCount={block.dislikeCount}
            onButton={(choice, at) => respond(block.id, choice, at)}
            onVideoStart={(at) => videoPlaying(block.id, at)}
            onPause={(at) => pauseVideo(block.id, at)}
            onResume={(at) => resumeVideo(block.id, at)}
            muted={muted}
            onMutedChange={setMuted}
            volume={volume}
            onVolumeChange={setVolume}
          />
        );
      case 'survey':
        return (
          <SurveySlide
            block={block}
            selected={active ? (state.current?.surveyAnswer ?? null) : null}
            onChoose={chooseBubble}
          />
        );
    }
  };

  return (
    <ReelsViewport
      items={blocks}
      index={state.index}
      renderSlide={renderSlide}
      onNext={next}
      onPrevious={previous}
      // Survey pages always allow going back, so a participant can rewatch the video a question is about.
      canGoBack={study.controls.swipeUp || blocks[state.index]?.type === 'survey'}
    />
  );
}
