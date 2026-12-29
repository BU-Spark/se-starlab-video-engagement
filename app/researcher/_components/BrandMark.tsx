import Image from 'next/image';
import Link from 'next/link';
import styles from './StudyBuilder.module.css';

/**
 * The official Boston University logo for the top bar, or null until the file is in /public.
 *
 * BU logo files are available to faculty and staff only (bu.edu/brand): ask the client (or another
 * faculty or staff sponsor) for the University plate or the College of Communication signature,
 * save it as public/brand/bu-logo.svg and fill in its size here. BU's rules: use the file as
 * supplied, never redraw, recolour, stretch or crop it.
 */
export const BU_LOGO: { src: string; width: number; height: number } | null = null;

/** BU logo (or the plain "BU" badge until the official file is added) and the STAR LAB name. */
export default function BrandMark({ href }: { href?: string }) {
  const content = (
    <>
      {BU_LOGO ? (
        <Image
          src={BU_LOGO.src}
          width={BU_LOGO.width}
          height={BU_LOGO.height}
          alt="Boston University"
          className={styles.buLogo}
          priority
        />
      ) : (
        <span className={styles.bu}>BU</span>
      )}
      <span className={styles.brandDivider} />
      <strong>STAR LAB</strong>
    </>
  );
  return href ? (
    <Link href={href} className={styles.brand} aria-label="STAR Lab: list of studies">
      {content}
    </Link>
  ) : (
    <div className={styles.brand}>{content}</div>
  );
}
