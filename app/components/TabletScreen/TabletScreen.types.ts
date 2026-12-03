export interface TabletScreenProps {
  /** Heading shown under the logo */
  title?: string;
  children: React.ReactNode;
  className?: string;
  /** Puts the logo, title and content in the same framed panel the study's videos slide in. */
  framed?: boolean;
}
