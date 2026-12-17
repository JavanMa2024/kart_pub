(() => {
  'use strict';

  const get = (id) => document.getElementById(id);
  const overlay = get('webLoader');
  const fillEl = get('wlFill');
  const pctEl = get('wlPct');
  const msgEl = get('wlMsg');
  const subEl = get('wlSub');
  const retryBtn = get('wlRetry');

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

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  async function fetchAsset(entry, onProgress) {
    let lastErr;
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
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
      } catch (err) {
        lastErr = err;
        if (attempt < 3) await sleep(600 * attempt);
      }
    }
    throw lastErr;
  }

  async function loadScript(src) {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        await new Promise((resolve, reject) => {
          const s = document.createElement('script');
          s.src = attempt === 1 ? src : `${src}?r=${attempt}`;
          s.onload = () => resolve();
          s.onerror = () => { s.remove(); reject(new Error('脚本加载失败: ' + src)); };
          document.body.appendChild(s);
        });
        return;
      } catch (err) {
        if (attempt === 3) throw err;
        await sleep(600 * attempt);
      }
    }
  }

  async function runPool(items, concurrency, worker) {
    let idx = 0;
    const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
      while (idx < items.length) {
        const current = items[idx++];
        await worker(current);
      }
    });
    await Promise.all(runners);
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
      if (!window.THREE || !window.KartUI || !window.PrismKart) {
        throw new Error('界面或渲染组件缺失');
      }

      const frost = !!(window.Frost40 && window.Frost40.active);
      const canyon = !!(window.Canyon45 && window.Canyon45.active);
      const courseKey = canyon ? 'canyon' : frost ? 'frost' : 'bay';
      const courseTitle = canyon ? '落日峡谷' : frost ? '霜松湖' : '灯塔湾';

      if (canyon) {
        if (get('bubbleName')) get('bubbleName').textContent = '流沙泡泡';
        document.querySelector('#webLoader h2').textContent = document.title = '橘风车队 · 落日峡谷';
      } else if (frost) {
        if (get('bubbleName')) get('bubbleName').textContent = '冰霜泡泡';
        document.querySelector('#webLoader h2').textContent = document.title = '橘风车队 · 霜松湖';
      } else {
        document.querySelector('#webLoader h2').textContent = document.title = '橘风车队 · 灯塔湾';
      }

      setStatus(2, `正在获取 ${courseTitle} 资源清单…`, `${courseTitle} · 在线试玩版`);
      const manifestRes = await fetch('assets/manifest.json', { cache: 'no-cache' });
      if (!manifestRes.ok) throw new Error('无法读取资源清单 assets/manifest.json');
      const manifest = await manifestRes.json();

      const assetQueue = [...manifest.common, ...(manifest.courses[courseKey] || [])];
      const totalBytes = assetQueue.reduce((sum, a) => sum + (a.bytes || 0), 0) || 1;
      const loadedMap = new Map();
      let lastPaint = 0;

      const loadMsg = canyon
        ? '正在加载丹霞峡谷与赛车资源…'
        : frost
          ? '正在加载霜松冰湖与赛车资源…'
          : '正在加载灯塔湾与赛车资源…';

      function updateProgress(force) {
        const now = performance.now();
        if (!force && now - lastPaint < 50) return;
        lastPaint = now;
        let loaded = 0;
        for (const v of loadedMap.values()) loaded += v;
        const pct = 4 + (loaded / totalBytes) * 76;
        setStatus(pct, loadMsg, `${courseTitle} · ${formatMB(loaded)} / ${formatMB(totalBytes)}`);
      }

      const results = {};
      await runPool(assetQueue, 6, async (entry) => {
        const data = await fetchAsset(entry, (n) => {
          loadedMap.set(entry.key, n);
          updateProgress(false);
        });
        results[entry.key] = data;
      });
      updateProgress(true);

      setStatus(82, '正在准备灯光、材质与音效…', `${courseTitle} · 即将进入车库`);

      // Populate global asset variables expected by game modules
      window.kartBytes = results['kartBytes'];
      window.hy29 = {
        otter: results['hy29.otter'],
        bunny: results['hy29.bunny'],
        reef: results['hy29.reef'],
        comet: results['hy29.comet']
      };
      const meta = results['driverMeta'];
      window.pilotData = [meta.count, meta.upper, meta.lower, results['driverBin']];
      window.harborAssets = { gate: results['harborAssets.gate'] };
      window.routeKit = {
        models: results['routeModels'],
        sky: manifest.sky
      };
      window.menuData39 = manifest.audio.menu;
      window.scoreData38 = manifest.audio.race;

      if (courseKey === 'bay') {
        window.lighthouseBytes = results['lighthouseBytes'];
        for (const k of ['sail', 'reef', 'palm', 'stall', 'stand']) {
          window.harborAssets[k] = results['harborAssets.' + k];
        }
      } else if (courseKey === 'frost') {
        window.landmarks41 = {
          clock: results['landmarks41.clock'],
          chalet: results['landmarks41.chalet'],
          gondola: results['landmarks41.gondola']
        };
        window.mint49 = {};
        for (const entry of manifest.courses.frost) {
          if (entry.key.startsWith('mint49.')) {
            window.mint49[entry.key.slice(7)] = results[entry.key];
          }
        }
      } else if (courseKey === 'canyon') {
        window.landmarks45 = {
          arch: results['landmarks45.arch'],
          balloon: results['landmarks45.balloon']
        };
        window.mint49 = {};
        for (const entry of manifest.courses.canyon) {
          if (entry.key.startsWith('mint49.')) {
            window.mint49[entry.key.slice(7)] = results[entry.key];
          }
        }
      }

      // Load course-specific & shared runtime scripts in exact dependency order
      if (canyon) {
        await Promise.all(['src/flora45.js', 'src/dressing49.js'].map(loadScript));
      } else if (frost) {
        await Promise.all(['src/pine41.js', 'src/dressing49.js'].map(loadScript));
      }
      await loadScript('src/kart-model.js');
      await Promise.all([
        'src/driver-model.js',
        'src/harbor.js',
        'src/bay.js',
        'src/efx_pack_bundle.js',
        'src/engine37.js',
        'src/score38.js',
        'src/mix.js'
      ].map(loadScript));
      await loadScript('src/efx_runtime.js');

      setStatus(90, '正在准备 3D 展示车库…', `${courseTitle} · 在线试玩版`);
      window.garageStatus54 = (p, label) => setStatus(p, label);
      await loadScript('src/main.js');
      if (!window.garageReady54) throw new Error('车库初始化失败');
      await window.garageReady54;
      delete window.garageStatus54;
      delete window.garageReady54;

      if (get('start').disabled || get('error').textContent.trim()) {
        throw new Error(get('error').textContent || '车库初始化失败');
      }

      setStatus(100, '准备就绪！', `欢迎来到橘风车队 · ${courseTitle}`);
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
