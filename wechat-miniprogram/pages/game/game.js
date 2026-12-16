const app = getApp();
Page({
  data: { url: '' },
  onLoad() {
    const url = app.globalData.gameUrl || '';
    this.setData({ url });
  },
  onWebMessage(e) { console.log('web-view message', e.detail); },
  onWebError(e) {
    console.error('web-view error', e.detail);
    wx.showModal({ title: '网页加载失败', content: '请检查 HTTPS 地址、业务域名和网络状态。', showCancel: false, success: () => wx.navigateBack() });
  },
});
