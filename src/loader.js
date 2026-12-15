(() => {
  'use strict';

  const overlay = document.getElementById('webLoader');
  const fillEl = document.getElementById('wlFill');
  const pctEl = document.getElementById('wlPct');
  const msgEl = document.getElementById('wlMsg');
  const subEl = document.getElementById('wlSub');
  const retryBtn = document.getElementById('wlRetry');

  function setStatus(pct, msg, sub) {
    const clamped = Math.max(0, Math.min(100, pct));
    if (fillEl) fillEl.style.width = clamped.toFixed(1) + '%';
    if (pctEl) pctEl.textContent = Math.round(clamped) + '%';
    if (msgEl && msg) msgEl.textContent = msg;
    if (subEl && sub !== undefined) subEl.textContent = sub;
  }

  function showError(msg, hint) {
    if (msgEl) msgEl.textContent = msg;
    if (subEl) subEl.textContent = hint || '';
    if (retryBtn) {
      retryBtn.hidden = false;
      retryBtn.onclick = () => location.reload();
    }
  }

  function formatMB(bytes) {
    return (bytes / 1048576).toFixed(1) + ' MB';
  }

  async function fetchAsset(entry, onProgress) {
    const res = await fetch(entry.url, { cache: 'default' });
    if (!res.ok) throw new Error(`资源加载失败 (${res.status}): ${entry.url}`);

    if (entry.type === 'json') {
      const data = await res.json();
      onProgress(entry.bytes);
      return data;
    }

    if (res.body && res.body.getReader) {
      const reader = res.body.getReader();
      const chunks = [];
      let received = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        received += value.byteLength;
        onProgress(Math.min(received, entry.bytes));
      }
      const out = new Uint8Array(received);
      let pos = 0;
      for (const c of chunks) {
        out.set(c, pos);
        pos += c.byteLength;
      }
      onProgress(entry.bytes);
      return out;
    }

    const buf = new Uint8Array(await res.arrayBuffer());
    onProgress(entry.bytes);
    return buf;
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error('脚本加载失败: ' + src));
      document.body.appendChild(s);
    });
  }

  async function boot() {
    if (location.protocol === 'file:') {
      showError(
        '请通过网页链接或本地服务器打开',
        '当前为网页部署版（已拆包优化），请运行“启动本地预览.bat”或部署到静态服务器后访问。'
      );
      return;
    }

    try {
      setStatus(2, '正在获取资源清单…', '首次加载后可本地缓存');
      const manifestRes = await fetch('assets/manifest.json', { cache: 'no-cache' });
      if (!manifestRes.ok) throw new Error('无法读取资源清单 assets/manifest.json');
      const manifest = await manifestRes.json();

      const totalBytes = manifest.assets.reduce((sum, a) => sum + (a.bytes || 0), 0) || 1;
      const loadedMap = new Map();
      let lastPaint = 0;

      function updateProgress(force) {
        const now = performance.now();
        if (!force && now - lastPaint < 50) return;
        lastPaint = now;
        let loaded = 0;
        for (const v of loadedMap.values()) loaded += v;
        const pct = 4 + (loaded / totalBytes) * 86;
        setStatus(
          pct,
          '正在加载赛车与海湾赛道资源…',
          `${formatMB(loaded)} / ${formatMB(totalBytes)}`
        );
      }

      const results = {};
      await Promise.all(
        manifest.assets.map(async (entry) => {
          const data = await fetchAsset(entry, (n) => {
            loadedMap.set(entry.key, n);
            updateProgress(false);
          });
          results[entry.key] = data;
        })
      );
      updateProgress(true);

      setStatus(93, '正在构建 3D 赛车与灯塔湾场景…', '即将进入车库');

      window.menuData39 = results.menuData39;
      window.scoreData38 = results.scoreData38;
      window.kartBytes = results['kartBytes'];
      window.hy29 = {
        otter: results['hy29.otter'],
        bunny: results['hy29.bunny'],
        reef: results['hy29.reef'],
        comet: results['hy29.comet']
      };
      const meta = results['driverMeta'];
      window.pilotData = [meta.count, meta.upper, meta.lower, results['driverBin']];
      window.lighthouseBytes = results['lighthouseBytes'];
      window.harborAssets = {
        gate: results['harborAssets.gate'],
        palm: results['harborAssets.palm'],
        reef: results['harborAssets.reef'],
        sail: results['harborAssets.sail'],
        stall: results['harborAssets.stall'],
        stand: results['harborAssets.stand']
      };
      window.routeKit = {
        models: results['routeModels'],
        sky: manifest.sky
      };

      await loadScript('src/main.js');
      setStatus(100, '准备就绪！', '欢迎来到橘风车队 · 灯塔湾');

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (overlay) {
            overlay.classList.add('done');
            setTimeout(() => overlay.remove(), 420);
          }
        });
      });
    } catch (err) {
      console.error(err);
      showError(
        '游戏资源加载失败，请点击重试',
        (err && err.message ? err.message + ' · ' : '') + '建议使用最新版 Chrome 或 Edge 浏览器打开。'
      );
    }
  }

  boot();
})();
