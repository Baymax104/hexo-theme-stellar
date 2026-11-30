/* global Pace, hud */
'use strict';

// 统计组件可能随局部导航替换，运行时长在每次页面挂载后重新计算。
function updateSiteRuntime() {
  const element = document.getElementById('runtime_span');
  if (!element) return;
  const days = Math.floor((Date.now() - new Date(2025, 7, 12).getTime()) / 86400000);
  element.textContent = `🕘已营业 ${Math.floor(days / 365)} 年 ${days % 365} 天🕘`;
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', updateSiteRuntime, { once: true });
} else {
  updateSiteRuntime();
}
document.addEventListener('stellar:navigation-complete', () => {
  updateSiteRuntime();
  if (typeof Pace !== 'undefined') Pace.stop();
});

document.addEventListener('click', async event => {
  const button = event.target.closest?.('[data-copy-link]');
  if (!button) return;
  try {
    await navigator.clipboard.writeText(button.dataset.copyLink);
    hud.toast('链接已复制');
  } catch {
    hud.toast('无法复制链接，请从地址栏复制');
  }
});
