import Link from 'next/link';
import { TabletScreen, tabletStyles } from '../TabletScreen';
import { StudySelectScreenProps } from './StudySelectScreen.types';
import styles from './StudySelectScreen.module.css';

export const StudySelectScreen = ({
  studies,
  loading,
  error,
  pendingUploads,
  mediaStatus = {},
  onSelect,
  onReload,
  deviceCheckHref,
}: StudySelectScreenProps) => {
  return (
    <TabletScreen title="Please Select Study" framed>
      {loading && <p className={tabletStyles.message}>Syncing studies…</p>}
      {error && (
        <>
          <p className={`${tabletStyles.message} ${tabletStyles.error}`}>{error}</p>
          <button type="button" className={tabletStyles.secondaryButton} onClick={onReload}>
            Try again
          </button>
        </>
      )}
      {!loading && !error && studies.length === 0 && <p className={tabletStyles.message}>No studies available.</p>}
      {studies.length > 0 && (
        <ul className={styles.list}>
          {studies.map((study) => {
            const media = mediaStatus[study.id];
            return (
              <li key={study.id}>
                <button type="button" className={styles.item} onClick={() => onSelect(study.id)}>
                  {study.name}
                  {media && media.total > 0 && (
                    <span className={media.ready >= media.total ? styles.ready : styles.downloading}>
                      {media.ready >= media.total
                        ? 'Ready'
                        : `Downloading videos ${media.videosReady} of ${media.videos}`}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {pendingUploads > 0 && (
        <p className={tabletStyles.message} role="status">
          {pendingUploads} completed session{pendingUploads === 1 ? '' : 's'} waiting to upload
        </p>
      )}
      {deviceCheckHref && (
        <Link href={deviceCheckHref} className={styles.deviceCheck}>
          Device check
        </Link>
      )}
    </TabletScreen>
  );
};
