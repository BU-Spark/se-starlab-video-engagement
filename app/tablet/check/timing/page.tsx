'use client';

import dynamic from 'next/dynamic';
import styles from '../../tablet.module.css';

// Measures with browser-only APIs (performance, animation frames, video), so it is rendered only in the browser.
const TimingTest = dynamic(() => import('./TimingTest').then((m) => m.TimingTest), { ssr: false });

export default function TimingTestPage() {
  return (
    <main className={styles.root}>
      <div className={styles.frame}>
        <TimingTest />
      </div>
    </main>
  );
}
