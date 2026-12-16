const app = getApp();
Page({
  data: {
    score: 0, rank: 0, kills: 0, length: 0, survivedText: '00:00',
    nickname: '猎手', victory: false,
    bannerAdUnitId: '', rewardedAdUnitId: '',
    rewardedAvailable: false,
  },
  onLoad(query) {
    const seconds = Number(query.survived || 0);
    const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
    const ss = String(seconds % 60).padStart(2, '0');
    const banner = app.globalData.bannerAdUnitId || '';
    const rewarded = app.globalData.rewardedAdUnitId || '';
    this.setData({
      score: Number(query.score || 0).toLocaleString(),
      rank: Number(query.rank || 0),
      kills: Number(query.kills || 0),
      length: Number(query.length || 0),
      survivedText: `${mm}:${ss}`,
      nickname: decodeURIComponent(query.nickname || '猎手'),
      victory: query.victory === '1',
      bannerAdUnitId: banner,
      rewardedAdUnitId: rewarded,
    });
    this._rewardedAd = null;
    if (rewarded) {
      try {
        this._rewardedAd = wx.createRewardedVideoAd({ adUnitId: rewarded });
        this._rewardedAd.onLoad(() => this.setData({ rewardedAvailable: true }));
        this._rewardedAd.onError((err) => { console.warn('rewarded ad error', err); this.setData({ rewardedAvailable: false }); });
        this._rewardedAd.onClose((res) => {
          if (res && res.isEnded) {
            wx.showToast({ title: '奖励已确认，再来一局', icon: 'success' });
            setTimeout(() => this.playAgain(), 600);
          } else {
            wx.showToast({ title: '完整观看广告才能领取奖励', icon: 'none' });
          }
        });
        this._rewardedAd.load().catch(() => {});
      } catch (err) { console.warn(err); }
    }
  },
  showRewardAd() {
    if (!this._rewardedAd) { this.playAgain(); return; }
    this._rewardedAd.show().catch(() => this._rewardedAd.load().then(() => this._rewardedAd.show()).catch(() => this.playAgain()));
  },
  playAgain() {
    wx.redirectTo({ url: '/pages/game/game' });
  },
  backLobby() {
    wx.reLaunch({ url: '/pages/index/index' });
  },
  onAdError(e) { console.warn('banner ad error', e.detail); },
  onShareAppMessage() {
    return { title: '蛇域争锋：来猎场进化成神龙', path: '/pages/index/index' };
  },
});
