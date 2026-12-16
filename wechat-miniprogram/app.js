// 微信小程序套壳：H5 游戏放在企业/个人已备案的 HTTPS 域名上。
// 填写位置：gameUrl、bannerAdUnitId、rewardedAdUnitId。
App({
  globalData: {
    // 建议把游戏文件放到站点根目录并命名为 serpent-game.html
    // 例如：https://game.example.com/serpent-game.html
    gameUrl: 'https://YOUR_DOMAIN.example.com/serpent-game.html',
    bannerAdUnitId: '',      // 例如 adunit-xxxxxxxxxxxxxxxx
    rewardedAdUnitId: '',    // 激励视频广告位 ID
  },
  onLaunch() {},
});
