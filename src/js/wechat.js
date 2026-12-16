/*
 * wechat.js — 微信小程序 web-view 桥接。
 * 当前 H5 游戏通过微信小程序 <web-view> 运行；结束本局后跳到原生结果页展示广告。
 * 若不在微信小程序环境内，此模块完全静默，不影响桌面/手机浏览器版本。
 */
(function () {
  'use strict';
  const SA = window.SA;
  const inMiniProgram = /miniprogram/i.test(navigator.userAgent || '') || window.__wxjs_environment === 'miniprogram';
  const bridge = {
    isMiniProgram: inMiniProgram,
    ready: false,
    sent: false,
    _scriptLoading: false,

    init() {
      if (!inMiniProgram) return;
      this._loadJssdk();
    },

    _loadJssdk() {
      if (typeof window.wx !== 'undefined' || this._scriptLoading) {
        this.ready = !!(window.wx && window.wx.miniProgram);
        return;
      }
      this._scriptLoading = true;
      const script = document.createElement('script');
      script.src = 'https://res.wx.qq.com/open/js/jweixin-1.6.0.js';
      script.onload = () => { this.ready = !!(window.wx && window.wx.miniProgram); };
      script.onerror = () => { this._scriptLoading = false; };
      document.head.appendChild(script);
    },

    reset() { this.sent = false; },

    onRunEnd(result) {
      if (!inMiniProgram || this.sent) return;
      this.sent = true;
      const payload = result || {};
      const query = new URLSearchParams({
        score: String(Math.round(payload.score || 0)),
        rank: String(payload.rank || 0),
        kills: String(payload.kills || 0),
        length: String(payload.length || 0),
        survived: String(Math.round(payload.survived || 0)),
        victory: payload.victory ? '1' : '0',
        nickname: String(payload.nickname || '猎手'),
      }).toString();
      const target = `/pages/result/result?${query}`;
      const go = () => {
        try {
          if (window.wx && window.wx.miniProgram && window.wx.miniProgram.navigateTo) {
            window.wx.miniProgram.navigateTo({ url: target });
            return true;
          }
          if (window.wx && window.wx.miniProgram && window.wx.miniProgram.postMessage) {
            window.wx.miniProgram.postMessage({ data: { type: 'run-end', ...payload } });
            return true;
          }
        } catch (err) { /* fall through */ }
        return false;
      };
      // Keep the game's result screen visible briefly before opening the native ad page.
      setTimeout(() => {
        if (go()) return;
        this._loadJssdk();
        setTimeout(go, 500);
      }, 1050);
    },
  };
  SA.WeChatBridge = bridge;
  if (inMiniProgram) bridge.init();
})();
