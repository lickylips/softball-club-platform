import rawConfig from '../../club.config.json';

export interface ClubTeamConfig {
  slug: string;
  name: string;
  division: string;
  homeVenue: string;
  gameNight: string;
}

export interface ClubConfig {
  club: {
    name: string;
    shortName: string;
    tagline: string;
    intro?: string;
    heroImage?: string;
    domain: string;
    contactEmail: string;
    logoPath: string;
    shopUrl: string;
    shopLabel: string;
    cloudflareWebAnalyticsToken?: string;
  };
  theme: {
    primary: string;
    accent: string;
    dark: string;
    tint: string;
    surfaceLight: string;
    surfaceDark: string;
  };
  league: {
    name: string;
    logoPath?: string;
    rulesPreset: string;
    minStarters: number;
    minMale: number;
    minFemale: number;
    maxConsecutiveSameGender: number;
    lockBallSizeSplitOnSubs: boolean;
    lineupFormUrl: string;
  };
  teams: ClubTeamConfig[];
  rsvp: {
    requireJoinCode: boolean;
  };
  adminAllowlistEmails: string[];
  social: {
    instagram: string;
    facebook: string;
    whatsappInviteUrl: string;
  };
}

export const clubConfig: ClubConfig = rawConfig as ClubConfig;

export function getThemeCssVars(): string {
  const { theme } = clubConfig;
  return [
    `--club-primary: ${theme.primary};`,
    `--club-accent: ${theme.accent};`,
    `--club-dark: ${theme.dark};`,
    `--club-tint: ${theme.tint};`,
    `--club-surface-light: ${theme.surfaceLight};`,
    `--club-surface-dark: ${theme.surfaceDark};`,
  ].join(' ');
}
