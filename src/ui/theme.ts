// One system for the whole app. Meaning of the colors:
//  green  = the app itself, and "fine"
//  yellow = do this now
//  red    = late, missed or out of range. Nothing else is ever red.
// Text colors keep at least 4.5:1 contrast, so they stay readable in a bright kitchen.
export const colors = {
  bg: '#E9EDE8', // brushed steel, not white: less glare
  surface: '#FAFBF8',
  border: '#C6CEC6',
  borderStrong: '#87938B',
  text: '#14201C',
  muted: '#424E48',
  faint: '#58645D',
  primary: '#0E5E55',
  primaryDark: '#0A4841',
  primarySoft: '#D3E5DF',
  accent: '#FFC21A',
  accentSoft: '#FFEBB0',
  accentText: '#664300',
  danger: '#BE2419',
  dangerSoft: '#FADAD4',
  late: '#E2837A', // bars only, next to `danger` for missed
  neutralSoft: '#DCE2DB',
  onPrimary: '#FFFFFF',
  onPrimaryMuted: '#CFE3DD',
  onAccent: '#14201C',
  backdrop: 'rgba(10,25,21,0.6)',
};

export const radius = 4;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };

/** Smallest height of anything you can tap. */
export const TAP = 48;

/** On a tablet or computer the app stays phone-wide. */
export const MAX_WIDTH = 560;

export const fonts = {
  regular: 'PlexArabic-Regular',
  medium: 'PlexArabic-Medium',
  semibold: 'PlexArabic-SemiBold',
  bold: 'PlexArabic-Bold',
  /** Shop-sign lettering, for headings and big numbers only. */
  display: 'Lalezar-Regular',
};

export const size = { xs: 14, sm: 16, md: 18, lg: 21, xl: 26, xxl: 36 };
