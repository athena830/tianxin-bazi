export interface DayMasterVideoInfo {
  stem: string;
  element: string;
  label: string;
  src: string;
  filename: string;
  accentColor: string;
}

export const DAY_MASTER_VIDEOS: Record<string, DayMasterVideoInfo> = {
  甲: {
    stem: '甲',
    element: '木',
    label: '甲木日主',
    src: '/videos/daymaster-jia.mp4',
    filename: 'daymaster-jia.mp4',
    accentColor: '#4ADE80',
  },
  乙: {
    stem: '乙',
    element: '木',
    label: '乙木日主',
    src: '/videos/daymaster-yi.mp4',
    filename: 'daymaster-yi.mp4',
    accentColor: '#86EFAC',
  },
  丙: {
    stem: '丙',
    element: '火',
    label: '丙火日主',
    src: '/videos/daymaster-bing.mp4',
    filename: 'daymaster-bing.mp4',
    accentColor: '#FB7185',
  },
  丁: {
    stem: '丁',
    element: '火',
    label: '丁火日主',
    src: '/videos/daymaster-ding.mp4',
    filename: 'daymaster-ding.mp4',
    accentColor: '#FDBA74',
  },
  戊: {
    stem: '戊',
    element: '土',
    label: '戊土日主',
    src: '/videos/daymaster-wu.mp4',
    filename: 'daymaster-wu.mp4',
    accentColor: '#F3D57C',
  },
  己: {
    stem: '己',
    element: '土',
    label: '己土日主',
    src: '/videos/daymaster-ji.mp4',
    filename: 'daymaster-ji.mp4',
    accentColor: '#E5C158',
  },
  庚: {
    stem: '庚',
    element: '金',
    label: '庚金日主',
    src: '/videos/daymaster-geng.mp4',
    filename: 'daymaster-geng.mp4',
    accentColor: '#E4E4E7',
  },
  辛: {
    stem: '辛',
    element: '金',
    label: '辛金日主',
    src: '/videos/daymaster-xin.mp4',
    filename: 'daymaster-xin.mp4',
    accentColor: '#F4F4F5',
  },
  壬: {
    stem: '壬',
    element: '水',
    label: '壬水日主',
    src: '/videos/daymaster-ren.mp4',
    filename: 'daymaster-ren.mp4',
    accentColor: '#60A5FA',
  },
  癸: {
    stem: '癸',
    element: '水',
    label: '癸水日主',
    src: '/videos/daymaster-gui.mp4',
    filename: 'daymaster-gui.mp4',
    accentColor: '#93C5FD',
  },
};

export function getDayMasterVideo(dayMaster: string): DayMasterVideoInfo | null {
  const key = (dayMaster || '').trim().charAt(0);
  return DAY_MASTER_VIDEOS[key] || null;
}
