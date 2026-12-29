'use client';

import dynamic from 'next/dynamic';
import styles from '../tablet.module.css';

// Uses the camera and MediaPipe, so it is rendered only in the browser.
const EyeTrackingTest = dynamic(() => import('./EyeTrackingTest').then((m) => m.EyeTrackingTest), { ssr: false });

export default function EyeTrackingTestPage() {
  return (
    <main className={styles.root}>
      <div className={styles.frame}>
        <EyeTrackingTest />
      </div>
    </main>
  );
}
