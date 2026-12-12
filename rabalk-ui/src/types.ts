export type TabId = 'dashboard' | 'library' | 'finance' | 'career';

export interface LectureFile {
  id: string;
  title: string;
  subtitle: string;
  category: 'الباطنة' | 'الجراحة' | 'الأشعة' | 'USMLE';
  pages: number;
  size: string;
  progress: number;
  offlineReady: boolean;
  lastOpened: string;
  highlights: string[];
}

export interface ExpenseSlice {
  id: string;
  label: string;
  amount: number;
  colorStart: string;
  colorEnd: string;
  dotColor: string;
}

export interface RewardPerk {
  id: string;
  title: string;
  partner: string;
  points: number;
  tag: string;
}

export interface SpecialtyMilestone {
  id: string;
  label: string;
  done: boolean;
}

export interface SpecialtyTrack {
  id: string;
  code: string;
  title: string;
  subtitle: string;
  accent: 'teal' | 'gold' | 'aqua';
  nextExam: string;
  milestones: SpecialtyMilestone[];
}

export interface CvSectionItem {
  id: string;
  title: string;
  countLabel: string;
  enabled: boolean;
}
