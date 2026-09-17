import type { tc } from './tc';
export const sc: Record<keyof typeof tc, string> = {
  scaffoldReady: '项目骨架已就绪',
  minuteUnit: '分钟', due: '即将', noEstimate: '暂无估计时间',
  updatedSeconds: '更新于 {seconds} 秒前', updatedMinutes: '更新于 {minutes} 分 {seconds} 秒前',
  freshnessUnknown: '更新时间未知', freshnessUntrusted: '更新时间无法确认', savedData: '显示已储存资料',
  developerGallery: '组件展示', sampleData: '以下为固定时钟测试资料，并非即时到站资讯',
  darkTheme: '深色模式', lightTheme: '浅色模式', routePills: '路线标签', operators: '资料来源',
  countdowns: '倒数状态', freshness: '更新状态', regularArrival: '正常估计', arrivingSoon: '少于三分钟',
  dueArrival: '即将到站', unknownArrival: '未知估计', staleArrival: '过期资料', boundaryArrival: '三分钟界线',
  openGallery: '开启组件展示', back: '返回',
};
