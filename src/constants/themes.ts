export type ThemeId =
  | 'royal'
  | 'ocean'
  | 'emerald'
  | 'amethyst'
  | 'burgundy'
  | 'rubyblue'
  | 'orange';

export interface DsaeTheme {
  id: ThemeId;
  name: string;
  labelAr: string;
  bg: string;
  panel: string;
  accent: string;
  accentInk: string;
  text: string;
  muted: string;
  line: string;
  lineStrong: string;
}

export const DSAE_THEMES: DsaeTheme[] = [
  {
    id: 'royal',
    name: 'Royal Black & Gold',
    labelAr: 'الأسود الملكي والذهبي',
    bg: '#09090B',
    panel: '#121215',
    accent: '#D4AF37',
    accentInk: '#09090B',
    text: '#FAFAFA',
    muted: '#A1A1AA',
    line: 'rgba(255,255,255,0.09)',
    lineStrong: 'rgba(212,175,55,0.42)',
  },
  {
    id: 'ocean',
    name: 'Ocean Luxury',
    labelAr: 'فخامة المحيط',
    bg: '#07131D',
    panel: '#102432',
    accent: '#48B9D0',
    accentInk: '#04121A',
    text: '#F2FAFC',
    muted: '#A6BBC5',
    line: 'rgba(130,210,230,0.14)',
    lineStrong: 'rgba(72,185,208,0.45)',
  },
  {
    id: 'emerald',
    name: 'Emerald Prestige',
    labelAr: 'هيبة الزمرد',
    bg: '#07150F',
    panel: '#10251B',
    accent: '#45C58A',
    accentInk: '#04140D',
    text: '#F2FFF7',
    muted: '#A6C5B3',
    line: 'rgba(120,220,170,0.14)',
    lineStrong: 'rgba(69,197,138,0.45)',
  },
  {
    id: 'amethyst',
    name: 'Royal Amethyst',
    labelAr: 'الأرجواني الملكي',
    bg: '#120D1D',
    panel: '#211832',
    accent: '#B58AE8',
    accentInk: '#140B24',
    text: '#FBF7FF',
    muted: '#BDB0CE',
    line: 'rgba(195,160,240,0.16)',
    lineStrong: 'rgba(181,138,232,0.45)',
  },
  {
    id: 'burgundy',
    name: 'Burgundy',
    labelAr: 'عنابي + أسود فحمي + أخضر ياقوتي',
    bg: '#160D12',
    panel: '#24171D',
    accent: '#C44564',
    accentInk: '#FFF5F7',
    text: '#FFF7F8',
    muted: '#C6AAB1',
    line: 'rgba(210,120,145,0.16)',
    lineStrong: 'rgba(196,69,100,0.45)',
  },
  {
    id: 'rubyblue',
    name: 'Ruby Blue',
    labelAr: 'أخضر ياقوتي + أزرق زمردي',
    bg: '#071A18',
    panel: '#102A2A',
    accent: '#1B9A83',
    accentInk: '#F1FFFC',
    text: '#F1FFFC',
    muted: '#A5C9C3',
    line: 'rgba(90,200,185,0.16)',
    lineStrong: 'rgba(27,154,131,0.5)',
  },
  {
    id: 'orange',
    name: 'Luxury Orange',
    labelAr: 'برتقالي فاخر + أسود ملكي + ذهبي حر',
    bg: '#120D08',
    panel: '#21180F',
    accent: '#E58B2B',
    accentInk: '#120B04',
    text: '#FFF9F0',
    muted: '#C9B69C',
    line: 'rgba(235,165,85,0.16)',
    lineStrong: 'rgba(229,139,43,0.48)',
  },
];

export function applyTheme(themeId: ThemeId | string | undefined | null): DsaeTheme {
  const theme = DSAE_THEMES.find((t) => t.id === themeId) ?? DSAE_THEMES[0];
  const root = document.documentElement.style;
  root.setProperty('--dsae-bg', theme.bg);
  root.setProperty('--dsae-bg-soft', theme.panel);
  root.setProperty('--dsae-panel', theme.panel);
  root.setProperty('--dsae-panel-glass', `${theme.panel}CC`);
  root.setProperty('--dsae-accent', theme.accent);
  root.setProperty('--dsae-accent-soft', `${theme.accent}24`);
  root.setProperty('--dsae-accent-ink', theme.accentInk);
  root.setProperty('--dsae-text', theme.text);
  root.setProperty('--dsae-muted', theme.muted);
  root.setProperty('--dsae-line', theme.line);
  root.setProperty('--dsae-line-strong', theme.lineStrong);
  document.body.dataset.dsaeTheme = theme.id;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme.bg);
  return theme;
}
