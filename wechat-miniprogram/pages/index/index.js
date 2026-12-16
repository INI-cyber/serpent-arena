const app = getApp();
Page({
  data: { bannerAdUnitId: '' },
  onLoad() {
    this.setData({ bannerAdUnitId: app.globalData.bannerAdUnitId || '' });
  },
  startGame() {
    const url = app.globalData.gameUrl || '';
    if (!url || url.indexOf('YOUR_DOMAIN') >= 0) {
      wx.showModal({ title: '还差一步', content: '请先在 app.js 里填写已备案、已配置为业务域名的 HTTPS 游戏地址。', showCancel: false });
      return;
    }
    wx.navigateTo({ url: '/pages/game/game' });
  },
  showHelp() {
    wx.showModal({ title: '玩法', content: '横屏操作：左下摇杆转向，右下疾冲。吃食物、抢增益、进化成圣龙/神龙；小心边界伤害和 AI 蛇头。', showCancel: false });
  },
  onAdError(e) { console.warn('banner ad error', e.detail); },
});
