(() => {
  const globalnavHeader = document.getElementById('globalnavHeader');
  const parseForm = document.getElementById('parseForm');
  const urlInput = document.getElementById('urlInput');
  const detectedBadge = document.getElementById('detectedBadge');
  const pasteBtn = document.getElementById('pasteBtn');
  const clearBtn = document.getElementById('clearBtn');
  const submitBtn = document.getElementById('submitBtn');
  const btnText = submitBtn.querySelector('.btn-text');
  const btnSpinner = submitBtn.querySelector('.btn-spinner');

  const mobileAccessBtn = document.getElementById('mobileAccessBtn');
  const mobileModal = document.getElementById('mobileModal');
  const closeModalBtn = document.getElementById('closeModalBtn');
  const qrCodeImg = document.getElementById('qrCodeImg');
  const modalPublicUrl = document.getElementById('modalPublicUrl');
  const modalLanUrl = document.getElementById('modalLanUrl');
  const modalCopyPublicBtn = document.getElementById('modalCopyPublicBtn');
  const modalCopyLanBtn = document.getElementById('modalCopyLanBtn');

  const errorBanner = document.getElementById('errorBanner');
  const errorText = document.getElementById('errorText');

  const resultSection = document.getElementById('resultSection');
  const authorAvatar = document.getElementById('authorAvatar');
  const authorName = document.getElementById('authorName');
  const authorHandle = document.getElementById('authorHandle');
  const platformBadge = document.getElementById('platformBadge');
  const mediaTitle = document.getElementById('mediaTitle');
  const batchPhotosBtn = document.getElementById('batchPhotosBtn');
  const batchAirDropBtn = document.getElementById('batchAirDropBtn');
  const batchDownloadBtn = document.getElementById('batchDownloadBtn');
  const musicDownloadBtn = document.getElementById('musicDownloadBtn');
  const mediaGrid = document.getElementById('mediaGrid');

  const historySection = document.getElementById('historySection');
  const historyList = document.getElementById('historyList');
  const historyCount = document.getElementById('historyCount');
  const clearHistoryBtn = document.getElementById('clearHistoryBtn');
  const appleToast = document.getElementById('appleToast');

  const ICONS = {
    download:
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11"/><path d="m7.5 11.5 4.5 4.5 4.5-4.5"/><path d="M5 19h14"/></svg>',
    mobileSave:
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 16V4"/><path d="m7.5 8.5 4.5-4.5 4.5 4.5"/><path d="M5 13v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/></svg>',
    photos:
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="15" rx="3"/><circle cx="9" cy="10" r="1.4"/><path d="m20.5 15.5-4.2-4.2a1.2 1.2 0 0 0-1.7 0L7.5 18.4"/></svg>',
    livePhoto:
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" stroke-dasharray="2.2 2.4"/><circle cx="12" cy="12" r="4.8"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/></svg>',
    airdrop:
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.9 16.9a9.5 9.5 0 1 1 14.2 0"/><path d="M7.8 14.1a5.8 5.8 0 1 1 8.4 0"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><path d="M12 15.5v5"/></svg>',
  };

  const HISTORY_KEY = 'puresave_history_v2';
  const DEFAULT_TUNNEL_API =
    'https://puresave-backend-production.up.railway.app';
  const isStaticPagesHost = /github\.io|pages\.dev|vercel\.app|netlify\.app/i.test(
    window.location.hostname
  );
  const queryApiParam = new URLSearchParams(window.location.search).get('api');
  if (queryApiParam && /^https?:\/\//i.test(queryApiParam)) {
    try {
      const cleanParam = queryApiParam.replace(/\/+$/, '');
      if (!/trycloudflare\.com/i.test(cleanParam)) {
        localStorage.setItem('puresave_api_base', cleanParam);
      }
    } catch (_) {}
  }

  let dynamicTunnelUrl = null;
  let macTunnelUrl = null;
  let backendOnline = !isStaticPagesHost;
  let apiBase = isStaticPagesHost
    ? queryApiParam || DEFAULT_TUNNEL_API
    : '';
  let serverStatus = {
    publicUrl: null,
    lanUrl: window.location.origin,
    airdropSupported: !isStaticPagesHost,
    photosSupported: !isStaticPagesHost,
  };
  const reachabilityCache = new Map();
  let toastTimer = null;

  function showToast(msg) {
    if (!appleToast || !msg) return;
    appleToast.textContent = msg;
    appleToast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      appleToast.classList.remove('show');
    }, 2400);
  }

  function updateHeaderScroll() {
    if (!globalnavHeader) return;
    globalnavHeader.classList.toggle('scrolled', window.scrollY > 8);
  }
  window.addEventListener('scroll', updateHeaderScroll, { passive: true });
  updateHeaderScroll();

  async function fetchJsonWithTimeout(url, options = {}, timeoutMs = 3500) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(url, { ...options, signal: ctrl.signal });
      if (!res.ok) return null;
      return await res.json();
    } catch (_) {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  async function isBackendReachable(base, timeoutMs = 3500, bypassCache = false) {
    if (!base) return true;
    const cached = reachabilityCache.get(base);
    if (!bypassCache && cached && Date.now() - cached.ts < 20000) {
      return cached.ok;
    }
    const data = await fetchJsonWithTimeout(
      `${base}/api/status?t=${Date.now()}`,
      { cache: 'no-store' },
      timeoutMs
    );
    const ok = Boolean(data && data.ok);
    reachabilityCache.set(base, { ok, ts: Date.now() });
    return ok;
  }

  async function refreshDynamicTunnelConfig() {
    if (!isStaticPagesHost) return;
    const ts = Date.now();
    const sources = [
      fetchJsonWithTimeout(`./tunnel.json?t=${ts}`, { cache: 'no-store' }, 3500),
      fetchJsonWithTimeout(
        `https://raw.githubusercontent.com/jenmenxu-ctrl/puresave/main/tunnel.json?t=${ts}`,
        { cache: 'no-store' },
        3500
      ),
      fetchJsonWithTimeout(
        `https://api.github.com/repos/jenmenxu-ctrl/puresave/contents/tunnel.json?ref=main&t=${ts}`,
        {
          cache: 'no-store',
          headers: { Accept: 'application/vnd.github.v3.raw' },
        },
        3500
      ),
    ];

    const results = await Promise.all(sources);
    const validConfigs = results.filter(
      (j) =>
        j &&
        typeof j === 'object' &&
        ((j.macTunnelUrl && /^https?:\/\//i.test(j.macTunnelUrl)) ||
          (j.publicUrl && /^https?:\/\//i.test(j.publicUrl)))
    );

    if (validConfigs.length === 0) return;

    validConfigs.sort((a, b) => (Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0));
    const best = validConfigs[0];

    if (best.macTunnelUrl && /^https?:\/\//i.test(best.macTunnelUrl)) {
      macTunnelUrl = best.macTunnelUrl.replace(/\/+$/, '');
    }
    if (best.publicUrl && /^https?:\/\//i.test(best.publicUrl)) {
      dynamicTunnelUrl = best.publicUrl.replace(/\/+$/, '');
      if (!macTunnelUrl) {
        apiBase = dynamicTunnelUrl;
      }
      if (!/trycloudflare\.com/i.test(dynamicTunnelUrl)) {
        try {
          localStorage.setItem('puresave_api_base', dynamicTunnelUrl);
        } catch (_) {}
      }
    }
  }

  function getCandidateApiBases(preferDomestic = false) {
    if (!isStaticPagesHost) return [''];
    let saved = null;
    try {
      const rawSaved = localStorage.getItem('puresave_api_base');
      if (rawSaved && !/trycloudflare\.com/i.test(rawSaved)) {
        saved = rawSaved;
      }
    } catch (_) {}
    const ordered = preferDomestic
      ? [macTunnelUrl, DEFAULT_TUNNEL_API, dynamicTunnelUrl]
      : [DEFAULT_TUNNEL_API, dynamicTunnelUrl, macTunnelUrl];
    return [
      ...new Set(
        [
          queryApiParam ? queryApiParam.replace(/\/+$/, '') : null,
          ...ordered,
          ...(window.location.protocol === 'http:'
            ? ['http://localhost:3456', 'http://127.0.0.1:3456']
            : []),
          saved,
        ].filter(Boolean)
      ),
    ];
  }

  function buildProxyUrl(remoteUrl, filename, disposition = 'attachment') {
    if (!remoteUrl) return '';
    if (isStaticPagesHost && !backendOnline) {
      return remoteUrl;
    }
    const params = new URLSearchParams({
      url: remoteUrl,
      filename: filename || 'puresave-media',
      disposition,
    });
    return `${apiBase}/api/proxy?${params.toString()}`;
  }

  function extractUrlClient(input) {
    if (!input || typeof input !== 'string') return null;
    const matches = input
      .trim()
      .match(/https?:\/\/[^\s"'<>，。！？；：）】\]）\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]+/gi);
    return matches && matches.length > 0
      ? matches[matches.length - 1].replace(/[.,!?;:)'"\]）】>]+$/, '')
      : null;
  }

  async function parseClientSideFallback(rawInput) {
    const url = extractUrlClient(rawInput);
    if (!url) {
      throw new Error('未识别到有效链接，请粘贴包含 http/https 的分享口令或链接');
    }

    const xMatch = url.match(/(?:x\.com|twitter\.com)\/[^/]+\/status\/(\d+)/i);
    if (xMatch) {
      const statusId = xMatch[1];
      const res = await fetch(
        `https://api.vxtwitter.com/Twitter/status/${statusId}`
      );
      if (res.ok) {
        const vx = await res.json();
        const mediaList = vx.media_extended || [];
        if (mediaList.length > 0) {
          const mediaItems = mediaList.map((m, idx) => {
            const isVideo = m.type === 'video' || m.type === 'gif';
            const bestUrl = isVideo
              ? m.url
              : m.url.includes('twimg.com')
              ? `${m.url.split('?')[0]}?format=jpg&name=orig`
              : m.url;
            return {
              index: idx + 1,
              type: isVideo ? 'video' : 'photo',
              url: bestUrl,
              thumbnail: m.thumbnail_url || bestUrl,
              variants: [
                {
                  label: isVideo ? '原画视频' : '无损原图',
                  quality:
                    m.size?.width && m.size?.height
                      ? `${m.size.width}×${m.size.height}`
                      : '原画',
                  url: bestUrl,
                  ext: isVideo ? 'mp4' : 'jpg',
                  isBest: true,
                },
              ],
            };
          });
          return {
            platform: 'x',
            platformName: 'X',
            id: statusId,
            type: mediaItems.length > 1 ? 'gallery' : mediaItems[0].type,
            title: vx.text || `X 推文 #${statusId}`,
            author: {
              name: vx.user_name || 'X 创作者',
              username: vx.user_screen_name ? `@${vx.user_screen_name}` : '',
              avatar: vx.user_profile_image_url || '',
            },
            cover: mediaItems[0]?.thumbnail || '',
            mediaItems,
          };
        }
      }
    }

    if (/tiktok\.com|douyin\.com|iesdouyin\.com/i.test(url)) {
      const isTiktok = /tiktok\.com/i.test(url);
      const res = await fetch(
        `https://www.tikwm.com/api/?url=${encodeURIComponent(url)}&hd=1`
      );
      const json = await res.json();
      if (json && json.code === 0 && json.data) {
        const d = json.data;
        const author = {
          name: d.author?.nickname || '创作者',
          username: d.author?.unique_id ? `@${d.author.unique_id}` : '',
          avatar: d.author?.avatar || '',
        };
        if (Array.isArray(d.images) && d.images.length > 0) {
          return {
            platform: isTiktok ? 'tiktok' : 'douyin',
            platformName: isTiktok ? 'TikTok' : '抖音',
            id: d.id || String(Date.now()),
            type: 'gallery',
            title: d.title || '无水印图集',
            author,
            cover: d.origin_cover || d.images[0],
            musicUrl: d.music || '',
            mediaItems: d.images.map((imgUrl, idx) => ({
              index: idx + 1,
              type: 'photo',
              url: imgUrl,
              thumbnail: imgUrl,
              variants: [
                {
                  label: '无水印原图',
                  quality: '高清原图',
                  url: imgUrl,
                  ext: 'jpg',
                  isBest: true,
                },
              ],
            })),
          };
        }
        const hdUrl = d.hdplay || d.play;
        return {
          platform: isTiktok ? 'tiktok' : 'douyin',
          platformName: isTiktok ? 'TikTok' : '抖音',
          id: d.id || String(Date.now()),
          type: 'video',
          title: d.title || '无水印视频',
          author,
          cover: d.origin_cover || d.cover || '',
          musicUrl: d.music || '',
          mediaItems: [
            {
              index: 1,
              type: 'video',
              url: hdUrl,
              thumbnail: d.origin_cover || d.cover || '',
              variants: [
                {
                  label: '无水印原画',
                  quality: '高清 MP4',
                  url: hdUrl,
                  ext: 'mp4',
                  isBest: true,
                },
              ],
            },
          ],
        };
      }
    }

    throw new Error('请检查链接是否有效，或确保本地服务在线');
  }

  function sanitizeFilename(str, fallback = 'media') {
    const clean = (str || '')
      .replace(/https?:\/\/\S+/g, '')
      .replace(/[#@/?<>\\:*|"\n\r\t]+/g, ' ')
      .trim()
      .slice(0, 40)
      .trim();
    return clean || fallback;
  }

  function updateInputBadge() {
    const val = urlInput.value.trim();
    clearBtn.classList.toggle('hidden', !val);

    if (!val) {
      detectedBadge.className = 'detected-badge hidden';
      return;
    }

    let label = '';
    if (/douyin\.com|iesdouyin\.com/i.test(val) || /^\d{18,20}$/.test(val)) {
      label = '抖音';
    } else if (/xiaohongshu\.com|xhslink\.com|xhslink\.cn|rednote\.com/i.test(val)) {
      label = '小红书';
    } else if (/instagram\.com|instagr\.am/i.test(val)) {
      label = 'Instagram';
    } else if (/dewu\.com|poizon\.com|dw4\.co|duapp\.com/i.test(val)) {
      label = '得物';
    } else if (/bilibili\.com|b23\.tv|bili2233\.cn/i.test(val)) {
      label = '哔哩哔哩';
    } else if (/x\.com|twitter\.com|vxtwitter\.com|fxtwitter\.com|t\.co/i.test(val)) {
      label = 'X';
    } else if (/tiktok\.com/i.test(val)) {
      label = 'TikTok';
    } else if (/https?:\/\//i.test(val)) {
      label = '网页链接';
    }

    if (label) {
      detectedBadge.textContent = `已识别 · ${label}`;
      detectedBadge.className = 'detected-badge';
    } else {
      detectedBadge.className = 'detected-badge hidden';
    }
  }

  urlInput.addEventListener('input', updateInputBadge);

  function applyPastedAndExtract(rawText) {
    const clean = (rawText || '').trim();
    if (!clean) return false;
    if (/https?:\/\/|^\d{18,20}$|^[0-9a-f]{24}$/i.test(clean)) {
      urlInput.value = clean;
      urlInput.scrollTop = 0;
      updateInputBadge();
      hideError();
      parseForm.requestSubmit();
      return true;
    }
    return false;
  }

  urlInput.addEventListener('paste', (e) => {
    const pasted = e.clipboardData?.getData('text');
    if (pasted && applyPastedAndExtract(pasted)) {
      e.preventDefault();
    }
  });

  document.addEventListener('paste', (e) => {
    if (mobileModal.classList.contains('open')) return;
    const active = document.activeElement;
    if (active === urlInput) return;
    if (
      active &&
      (active.tagName === 'INPUT' ||
        active.tagName === 'TEXTAREA' ||
        active.isContentEditable)
    ) {
      return;
    }
    const pasted = e.clipboardData?.getData('text');
    if (pasted && applyPastedAndExtract(pasted)) {
      e.preventDefault();
      urlInput.focus();
    }
  });

  urlInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      parseForm.requestSubmit();
    }
  });

  pasteBtn.addEventListener('click', async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        urlInput.value = text.trim();
        urlInput.scrollTop = 0;
        updateInputBadge();
        hideError();
        parseForm.requestSubmit();
      } else {
        showToast('剪贴板为空');
      }
    } catch (_) {
      urlInput.focus();
      showError('请直接在输入框长按粘贴或按 Command+V');
    }
  });

  clearBtn.addEventListener('click', () => {
    urlInput.value = '';
    updateInputBadge();
    hideError();
    urlInput.focus();
  });

  function showError(msg) {
    errorText.textContent = msg;
    errorBanner.classList.remove('hidden');
  }

  function hideError() {
    errorBanner.classList.add('hidden');
  }

  function setLoading(loading) {
    submitBtn.disabled = loading;
    btnText.textContent = loading ? '解析中' : '提取';
    btnSpinner.classList.toggle('hidden', !loading);
    resultSection.classList.toggle('is-loading', loading);
  }

  function getMimeTypeByExt(ext) {
    const lower = (ext || '').toLowerCase();
    if (lower === 'mp4') return 'video/mp4';
    if (lower === 'mov') return 'video/quicktime';
    if (lower === 'png') return 'image/png';
    if (lower === 'webp') return 'image/webp';
    return 'image/jpeg';
  }

  async function triggerDownload(proxyUrl, filename = 'puresave-media', btnEl = null) {
    const origHtml = btnEl ? btnEl.innerHTML : '';
    try {
      if (btnEl) {
        btnEl.textContent = '下载中…';
        btnEl.disabled = true;
      }
      let finalName = filename;
      try {
        const u = new URL(proxyUrl, window.location.origin);
        if (!filename || filename === 'puresave-media') {
          finalName = u.searchParams.get('filename') || 'puresave-media';
        }
      } catch (_) {}

      if (!isStaticPagesHost && /\/api\/proxy\b/.test(proxyUrl)) {
        const a = document.createElement('a');
        a.href = proxyUrl;
        a.download = finalName;
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        setTimeout(() => a.remove(), 2000);
        if (btnEl) btnEl.textContent = '已开始';
        showToast('已开始下载');
        return;
      }

      const controller = new AbortController();
      const connectTimer = setTimeout(() => controller.abort(), 12000);
      const res = await fetch(proxyUrl, { signal: controller.signal });
      clearTimeout(connectTimer);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const contentLength = parseInt(res.headers.get('content-length') || '0', 10);
      if (contentLength > 25 * 1024 * 1024) {
        if (res.body) {
          res.body.cancel().catch(() => {});
        }
        const a = document.createElement('a');
        a.href = proxyUrl;
        a.download = finalName;
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        setTimeout(() => a.remove(), 2000);
        if (btnEl) btnEl.textContent = '已开始';
        showToast('已开始下载');
        return;
      }
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = finalName;
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        a.remove();
        URL.revokeObjectURL(blobUrl);
      }, 6000);
      if (btnEl) btnEl.textContent = '已保存';
      showToast('已保存到本地');
    } catch (err) {
      let fallbackUrl = null;
      try {
        const u = new URL(proxyUrl, window.location.origin);
        if (u.pathname.endsWith('/api/proxy') && u.searchParams.get('url')) {
          fallbackUrl = u.searchParams.get('url');
        }
      } catch (_) {}

      if (!isStaticPagesHost) {
        const a = document.createElement('a');
        a.href = proxyUrl;
        a.download = filename || 'puresave-media';
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        setTimeout(() => a.remove(), 1500);
      } else if (fallbackUrl) {
        try {
          const directRes = await fetch(fallbackUrl);
          if (!directRes.ok) throw new Error(`HTTP ${directRes.status}`);
          const directLen = parseInt(directRes.headers.get('content-length') || '0', 10);
          if (directLen > 25 * 1024 * 1024) {
            if (directRes.body) directRes.body.cancel().catch(() => {});
            const a = document.createElement('a');
            a.href = fallbackUrl;
            a.target = '_blank';
            a.rel = 'noopener';
            a.download = filename || 'puresave-media';
            a.style.display = 'none';
            document.body.appendChild(a);
            a.click();
            setTimeout(() => a.remove(), 1500);
            if (btnEl) btnEl.textContent = '已开始';
          } else {
            const blob = await directRes.blob();
            const blobUrl = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = blobUrl;
            a.download = filename || 'puresave-media';
            a.style.display = 'none';
            document.body.appendChild(a);
            a.click();
            setTimeout(() => {
              a.remove();
              URL.revokeObjectURL(blobUrl);
            }, 6000);
            if (btnEl) btnEl.textContent = '已保存';
          }
        } catch (_) {
          const a = document.createElement('a');
          a.href = fallbackUrl;
          a.target = '_blank';
          a.rel = 'noopener';
          a.style.display = 'none';
          document.body.appendChild(a);
          a.click();
          setTimeout(() => a.remove(), 1500);
          if (btnEl) btnEl.textContent = '已打开';
        }
      } else {
        showError(`下载失败：${err.message}`);
      }
    } finally {
      if (btnEl) {
        btnEl.disabled = false;
        setTimeout(() => {
          btnEl.innerHTML = origHtml;
        }, 1800);
      }
    }
  }

  async function shareOrSaveToMobilePhotos(proxyUrl, filename, ext, btnEl) {
    const origHtml = btnEl.innerHTML;
    try {
      btnEl.textContent = '准备中…';
      btnEl.disabled = true;
      const res = await fetch(proxyUrl);
      if (!res.ok) throw new Error('下载失败');
      const blob = await res.blob();
      const file = new File([blob], filename, { type: getMimeTypeByExt(ext) });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: filename,
        });
        btnEl.textContent = '已呼出';
      } else {
        await triggerDownload(proxyUrl, filename);
        btnEl.textContent = '已下载';
      }
    } catch (err) {
      if (err.name !== 'AbortError') {
        await triggerDownload(proxyUrl, filename);
      }
      btnEl.innerHTML = origHtml;
    } finally {
      btnEl.disabled = false;
      setTimeout(() => {
        btnEl.innerHTML = origHtml;
      }, 1800);
    }
  }

  function resolveMacAirDropBase() {
    if (!isStaticPagesHost && serverStatus.airdropSupported) return '';
    if (serverStatus.airdropSupported && apiBase) return apiBase;
    if (macTunnelUrl) return macTunnelUrl;
    return null;
  }

  function resolveMacPhotosBase() {
    if (!isStaticPagesHost && (serverStatus.photosSupported ?? true)) return '';
    if (serverStatus.photosSupported && apiBase) return apiBase;
    if (macTunnelUrl) return macTunnelUrl;
    return null;
  }

  async function saveItemsToMacPhotos(items, btnEl) {
    if (!Array.isArray(items) || items.length === 0) return;
    const origHtml = btnEl ? btnEl.innerHTML : '';
    const hasLive = items.some((it) => Boolean(it.liveVideoUrl));
    const macBase = resolveMacPhotosBase();

    if (macBase === null) {
      showToast('当前环境未连接电脑本地相册服务');
      return;
    }

    try {
      if (btnEl) {
        btnEl.textContent = hasLive ? '合成实况中…' : '存入相册中…';
        btnEl.disabled = true;
      }

      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 120000);
      const res = await fetch(`${macBase}/api/save-to-photos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items }),
        signal: ctrl.signal,
      });
      clearTimeout(timer);
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || '保存到电脑相册失败');
      }

      if (btnEl) {
        btnEl.textContent = json.liveCount > 0 ? '已存实况' : '已存相册';
      }
      if (json.liveCount > 0) {
        showToast(
          items.length > 1
            ? `已将 ${items.length} 项（含 ${json.liveCount} 组真·实况）存入电脑相册`
            : '已合成真·实况并存入电脑相册'
        );
      } else {
        showToast(
          items.length > 1
            ? `已将 ${items.length} 项存入电脑相册`
            : '已保存到电脑相册'
        );
      }
    } catch (err) {
      if (err.name === 'AbortError') {
        showToast('存入相册超时，请重试');
      } else {
        showError(err.message || '保存到电脑相册失败');
        showToast(err.message || '保存到电脑相册失败');
      }
    } finally {
      if (btnEl) {
        btnEl.disabled = false;
        setTimeout(() => {
          btnEl.innerHTML = origHtml;
        }, 2200);
      }
    }
  }

  async function triggerAirDrop(items, btnEl) {
    if (!Array.isArray(items) || items.length === 0) return;
    const origHtml = btnEl ? btnEl.innerHTML : '';
    const isMobileDevice = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
    const macBase = !isMobileDevice ? resolveMacAirDropBase() : null;

    try {
      if (btnEl) {
        btnEl.textContent = '传送中…';
        btnEl.disabled = true;
      }

      if (macBase !== null) {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 90000);
        const res = await fetch(`${macBase}/api/airdrop`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            items: items.map((it) => ({ url: it.url, filename: it.filename })),
          }),
          signal: ctrl.signal,
        });
        clearTimeout(timer);
        const json = await res.json();
        if (!res.ok || !json.ok) {
          throw new Error(json.error || '隔空传送失败');
        }
        if (btnEl) btnEl.textContent = '已发起';
        showToast(
          items.length > 1
            ? `已发起隔空传送（共 ${items.length} 项）`
            : '已发起隔空传送'
        );
        return;
      }

      // Mobile or browser-native fallback via Web Share API (supports multi-file AirDrop on iOS)
      const files = [];
      for (const it of items) {
        const proxyUrl = buildProxyUrl(it.url, it.filename, 'attachment');
        const res = await fetch(proxyUrl);
        if (!res.ok) throw new Error('获取媒体文件失败');
        const blob = await res.blob();
        files.push(
          new File([blob], it.filename, { type: getMimeTypeByExt(it.ext) })
        );
      }

      if (navigator.canShare && navigator.canShare({ files })) {
        await navigator.share({
          files,
          title: items[0].filename,
        });
        if (btnEl) btnEl.textContent = '已呼出';
        showToast('请在系统面板选择隔空投送设备');
      } else {
        throw new Error('当前浏览器不支持系统隔空投送，请在 Mac 本地服务或 Safari 中使用');
      }
    } catch (err) {
      if (err.name === 'AbortError') {
        showToast('已取消隔空传送');
      } else {
        showError(err.message || '隔空传送失败');
        showToast(err.message || '隔空传送失败');
      }
    } finally {
      if (btnEl) {
        btnEl.disabled = false;
        setTimeout(() => {
          btnEl.innerHTML = origHtml;
        }, 1800);
      }
    }
  }

  function resolveItemPrimary(item, idx, totalCount, baseFilePrefix) {
    const allVariants = item.variants || [
      {
        label: '无损原件',
        quality: '原画',
        url: item.url,
        ext: item.type === 'video' ? 'mp4' : 'jpg',
        isBest: true,
      },
    ];
    const liveVariant = allVariants.find(
      (v) => v.isLiveVideo && (v.ext || 'mp4') === 'mp4'
    );
    const chosen = liveVariant || allVariants[0];
    const isLive = Boolean(chosen.isLiveVideo);
    const ext = chosen.ext || (item.type === 'video' ? 'mp4' : 'jpg');
    const suffix = isLive ? '_live' : '';
    const filename =
      totalCount > 1
        ? `${baseFilePrefix}_${idx + 1}${suffix}.${ext}`
        : `${baseFilePrefix}${suffix}.${ext}`;

    return {
      variant: chosen,
      isLive,
      ext,
      filename,
    };
  }

  function renderResult(data) {
    resultSection.classList.remove('hidden', 'is-loading');

    authorAvatar.referrerPolicy = 'no-referrer';
    authorAvatar.src =
      data.author?.avatar ||
      'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="100%" height="100%" fill="%23e5e5ea"/></svg>';
    authorAvatar.onerror = () => {
      if (data.author?.avatar && !authorAvatar.dataset.proxied) {
        authorAvatar.dataset.proxied = '1';
        authorAvatar.src = buildProxyUrl(
          data.author.avatar,
          'avatar.jpg',
          'inline'
        );
      }
    };
    authorName.textContent = data.author?.name || '创作者';
    authorHandle.textContent = data.author?.username || '';
    platformBadge.textContent =
      data.platformName || (data.platform || '').toUpperCase();
    mediaTitle.textContent = data.title || '';

    const baseFilePrefix = `${data.platform}_${sanitizeFilename(
      data.title,
      data.id
    )}`;

    const items = data.mediaItems || [];
    const resolvedItems = items.map((item, idx) =>
      resolveItemPrimary(item, idx, items.length, baseFilePrefix)
    );

    const hasAnyLive = items.some((it) => Boolean(it.liveVideoUrl));

    if (items.length > 1) {
      batchPhotosBtn.innerHTML = hasAnyLive
        ? `${ICONS.livePhoto}<span>全部存相册 · 含实况 (${items.length})</span>`
        : `${ICONS.photos}<span>全部保存到相册 (${items.length})</span>`;
      batchPhotosBtn.classList.remove('hidden');
      batchPhotosBtn.onclick = () => {
        saveItemsToMacPhotos(
          items.map((it, idx) => {
            const r = resolvedItems[idx];
            const baseName = `${baseFilePrefix}_${idx + 1}`;
            return {
              url: it.liveVideoUrl ? it.url : r.variant.url,
              liveVideoUrl: it.liveVideoUrl || null,
              type: it.type,
              filename: it.liveVideoUrl ? `${baseName}.HEIC` : r.filename,
            };
          }),
          batchPhotosBtn
        );
      };

      batchAirDropBtn.innerHTML = `${ICONS.airdrop}<span>全部隔空传送 (${items.length})</span>`;
      batchAirDropBtn.classList.remove('hidden');
      batchAirDropBtn.onclick = () => {
        triggerAirDrop(
          resolvedItems.map((r) => ({
            url: r.variant.url,
            filename: r.filename,
            ext: r.ext,
          })),
          batchAirDropBtn
        );
      };

      batchDownloadBtn.innerHTML = `${ICONS.download}<span>全部下载 (${items.length})</span>`;
      batchDownloadBtn.classList.remove('hidden');
      batchDownloadBtn.onclick = () => {
        resolvedItems.forEach((r, idx) => {
          setTimeout(() => {
            triggerDownload(
              buildProxyUrl(r.variant.url, r.filename, 'attachment'),
              r.filename
            );
          }, idx * 420);
        });
        showToast(`开始下载 ${items.length} 项文件`);
      };
    } else {
      batchPhotosBtn.classList.add('hidden');
      batchAirDropBtn.classList.add('hidden');
      batchDownloadBtn.classList.add('hidden');
    }

    if (data.musicUrl) {
      musicDownloadBtn.classList.remove('hidden');
      musicDownloadBtn.onclick = () => {
        triggerDownload(
          buildProxyUrl(data.musicUrl, `${baseFilePrefix}_BGM.mp3`, 'attachment'),
          `${baseFilePrefix}_BGM.mp3`,
          musicDownloadBtn
        );
      };
    } else {
      musicDownloadBtn.classList.add('hidden');
    }

    mediaGrid.innerHTML = '';
    mediaGrid.classList.toggle('single-item', items.length <= 1);

    items.forEach((item, idx) => {
      const resolved = resolvedItems[idx];
      const v = resolved.variant;
      const ext = resolved.ext;
      const dlFilename = resolved.filename;
      const proxyDownloadUrl = buildProxyUrl(v.url, dlFilename, 'attachment');
      const isLivePhoto = item.type === 'livephoto' || Boolean(item.liveVideoUrl);

      const card = document.createElement('div');
      card.className = 'media-item-card';

      const previewBox = document.createElement('div');
      previewBox.className = 'media-preview-box';

      if (item.type === 'video' || item.type === 'gif') {
        const videoEl = document.createElement('video');
        videoEl.controls = true;
        videoEl.playsInline = true;
        videoEl.preload = 'metadata';
        if (item.thumbnail) {
          videoEl.poster = item.thumbnail;
        }
        videoEl.src = item.url;
        videoEl.onerror = () => {
          if (!videoEl.dataset.proxied) {
            videoEl.dataset.proxied = '1';
            videoEl.src = buildProxyUrl(item.url, 'preview.mp4', 'inline');
          }
        };
        previewBox.appendChild(videoEl);
      } else {
        const imgEl = document.createElement('img');
        imgEl.loading = 'lazy';
        imgEl.referrerPolicy = 'no-referrer';
        imgEl.alt = `媒体预览 ${idx + 1}`;
        imgEl.src = item.url;
        imgEl.onerror = () => {
          if (!imgEl.dataset.proxied) {
            imgEl.dataset.proxied = '1';
            imgEl.src = buildProxyUrl(item.url, 'preview.jpg', 'inline');
          }
        };
        previewBox.appendChild(imgEl);

        if (isLivePhoto && item.liveVideoUrl) {
          const liveVideoEl = document.createElement('video');
          liveVideoEl.className = 'livephoto-video-overlay';
          liveVideoEl.playsInline = true;
          liveVideoEl.loop = true;
          liveVideoEl.muted = false;
          liveVideoEl.preload = 'metadata';
          liveVideoEl.src = buildProxyUrl(
            item.liveVideoUrl,
            'livephoto.mp4',
            'inline'
          );

          const liveBadge = document.createElement('button');
          liveBadge.type = 'button';
          liveBadge.className = 'live-photo-badge';
          liveBadge.innerHTML =
            '<span class="live-rings"></span><span>LIVE</span>';

          let playing = false;
          const toggleLive = (forceState) => {
            playing = typeof forceState === 'boolean' ? forceState : !playing;
            if (playing) {
              previewBox.classList.add('is-playing-live');
              liveBadge.innerHTML =
                '<span class="live-rings"></span><span>LIVE 播放中</span>';
              liveVideoEl.muted = false;
              liveVideoEl.currentTime = 0;
              liveVideoEl.play().catch(() => {
                liveVideoEl.muted = true;
                liveVideoEl.play().catch(() => {});
              });
            } else {
              previewBox.classList.remove('is-playing-live');
              liveBadge.innerHTML =
                '<span class="live-rings"></span><span>LIVE</span>';
              liveVideoEl.pause();
            }
          };

          liveBadge.addEventListener('click', (e) => {
            e.stopPropagation();
            toggleLive();
          });

          previewBox.addEventListener('click', () => {
            toggleLive();
          });

          previewBox.appendChild(liveVideoEl);
          previewBox.appendChild(liveBadge);
        }
      }

      const footer = document.createElement('div');
      footer.className = 'media-card-footer';

      const specRow = document.createElement('div');
      specRow.className = 'media-spec-row';

      const specText = document.createElement('span');
      specText.className = 'media-spec-text';
      const kindLabel = isLivePhoto
        ? '实况'
        : item.type === 'video'
        ? '视频'
        : item.type === 'gif'
        ? '动图'
        : '原图';
      specText.textContent = `${kindLabel} · ${ext.toUpperCase()}`;

      const indexText = document.createElement('span');
      indexText.className = 'media-index-text';
      indexText.textContent = items.length > 1 ? `${idx + 1} / ${items.length}` : (v.quality || '无损无水印');

      specRow.appendChild(specText);
      specRow.appendChild(indexText);

      const actionsRow = document.createElement('div');
      actionsRow.className = 'media-actions-row';

      const dlBtn = document.createElement('a');
      dlBtn.className = 'btn-action btn-download';
      dlBtn.href = proxyDownloadUrl;
      dlBtn.setAttribute('download', dlFilename);
      dlBtn.innerHTML = `${ICONS.download}<span>下载</span>`;
      dlBtn.onclick = (e) => {
        e.preventDefault();
        triggerDownload(proxyDownloadUrl, dlFilename, dlBtn);
      };

      const photosBtn = document.createElement('button');
      photosBtn.type = 'button';
      photosBtn.className = 'btn-photos';
      photosBtn.innerHTML = isLivePhoto
        ? `${ICONS.livePhoto}<span>存相册 · 实况</span>`
        : `${ICONS.photos}<span>保存到相册</span>`;
      photosBtn.onclick = () => {
        const photoItemUrl = isLivePhoto ? item.url : v.url;
        const photoFilename = isLivePhoto
          ? `${items.length > 1 ? `${baseFilePrefix}_${idx + 1}` : baseFilePrefix}.HEIC`
          : dlFilename;
        saveItemsToMacPhotos(
          [
            {
              url: photoItemUrl,
              liveVideoUrl: item.liveVideoUrl || null,
              type: item.type,
              filename: photoFilename,
            },
          ],
          photosBtn
        );
      };

      const shareMobileBtn = document.createElement('button');
      shareMobileBtn.type = 'button';
      shareMobileBtn.className = 'btn-apple-secondary';
      shareMobileBtn.innerHTML = `${ICONS.mobileSave}<span>存到手机</span>`;
      shareMobileBtn.onclick = () => {
        shareOrSaveToMobilePhotos(
          proxyDownloadUrl,
          dlFilename,
          ext,
          shareMobileBtn
        );
      };

      const airDropBtn = document.createElement('button');
      airDropBtn.type = 'button';
      airDropBtn.className = 'btn-airdrop';
      airDropBtn.innerHTML = `${ICONS.airdrop}<span>隔空传送</span>`;
      airDropBtn.onclick = () => {
        triggerAirDrop(
          [{ url: v.url, filename: dlFilename, ext }],
          airDropBtn
        );
      };

      actionsRow.appendChild(dlBtn);
      actionsRow.appendChild(photosBtn);
      actionsRow.appendChild(shareMobileBtn);
      actionsRow.appendChild(airDropBtn);

      footer.appendChild(specRow);
      footer.appendChild(actionsRow);

      card.appendChild(previewBox);
      card.appendChild(footer);
      mediaGrid.appendChild(card);
    });
  }

  function loadHistory() {
    try {
      return JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
    } catch (_) {
      return [];
    }
  }

  function saveToHistory(data) {
    const list = loadHistory().filter((item) => item.id !== data.id);
    list.unshift({
      id: data.id,
      platform: data.platform,
      platformName: data.platformName,
      title: data.title,
      author: data.author,
      cover: data.cover,
      musicUrl: data.musicUrl,
      mediaItems: data.mediaItems,
      savedAt: Date.now(),
    });
    const trimmed = list.slice(0, 12);
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(trimmed));
    } catch (_) {}
    renderHistory();
  }

  function renderHistory() {
    const list = loadHistory().slice(0, 6);
    if (list.length === 0) {
      historySection.classList.add('hidden');
      return;
    }
    historySection.classList.remove('hidden');
    historyCount.textContent = `(${list.length})`;
    historyList.innerHTML = '';

    list.forEach((entry) => {
      const el = document.createElement('div');
      el.className = 'history-item';

      const thumb = document.createElement('img');
      thumb.className = 'history-thumb';
      thumb.referrerPolicy = 'no-referrer';
      thumb.src =
        entry.cover ||
        'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="100%" height="100%" fill="%23e5e5ea"/></svg>';
      thumb.onerror = () => {
        if (entry.cover && !thumb.dataset.proxied) {
          thumb.dataset.proxied = '1';
          thumb.src = buildProxyUrl(entry.cover, 'thumb.jpg', 'inline');
        }
      };

      const meta = document.createElement('div');
      meta.className = 'history-meta';

      const title = document.createElement('div');
      title.className = 'history-title';
      title.textContent = entry.title || entry.id;

      const sub = document.createElement('div');
      sub.className = 'history-sub';
      sub.textContent = `${entry.platformName || ''} · ${entry.mediaItems?.length || 1} 项`;

      meta.appendChild(title);
      meta.appendChild(sub);
      el.appendChild(thumb);
      el.appendChild(meta);

      el.onclick = () => {
        renderResult(entry);
        resultSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
      };

      historyList.appendChild(el);
    });
  }

  clearHistoryBtn.addEventListener('click', () => {
    localStorage.removeItem(HISTORY_KEY);
    renderHistory();
    showToast('已清空最近记录');
  });

  parseForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const raw = urlInput.value.trim();
    if (!raw) {
      showError('请先粘贴分享口令或链接');
      urlInput.focus();
      return;
    }

    hideError();
    setLoading(true);

    try {
      let parsedData = null;

      if (isStaticPagesHost && /tiktok\.com|x\.com|twitter\.com/i.test(raw)) {
        try {
          parsedData = await parseClientSideFallback(raw);
        } catch (_) {}
      }

      if (!parsedData) {
        const preferDomestic =
          /douyin|iesdouyin|xiaohongshu|xhslink|rednote|dewu|poizon|dw4|bilibili|b23\.tv/i.test(
            raw
          );

        if (isStaticPagesHost) {
          if (!macTunnelUrl || !dynamicTunnelUrl) {
            await refreshDynamicTunnelConfig();
          }
          if (preferDomestic) {
            const macAlive = macTunnelUrl
              ? await isBackendReachable(macTunnelUrl, 3500)
              : false;
            if (!macAlive) {
              await refreshDynamicTunnelConfig();
              if (macTunnelUrl) {
                await isBackendReachable(macTunnelUrl, 3500, true);
              }
            }
          }
        }

        let lastBusinessErr = null;
        let lastNetworkErr = null;
        const candidates = getCandidateApiBases(preferDomestic);
        for (const base of candidates) {
          if (isStaticPagesHost && base && base === macTunnelUrl) {
            const alive = await isBackendReachable(base, 3500);
            if (!alive) continue;
          }
          try {
            const ctrl = new AbortController();
            const timer = setTimeout(() => ctrl.abort(), 20000);
            const res = await fetch(`${base}/api/parse`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ input: raw }),
              signal: ctrl.signal,
            });
            clearTimeout(timer);
            const json = await res.json();
            if (!res.ok || !json.ok) {
              const errObj = new Error(
                json.error || '解析失败，请检查链接是否公开有效'
              );
              lastBusinessErr = errObj;
              if (res.status === 400) {
                break;
              }
              continue;
            }
            apiBase = base;
            backendOnline = true;
            parsedData = json.data;
            break;
          } catch (err) {
            lastNetworkErr = err;
          }
        }
        if (!parsedData) {
          parsedData = await parseClientSideFallback(raw).catch(() => {
            throw (
              lastBusinessErr ||
              lastNetworkErr ||
              new Error('解析失败，请检查链接是否公开有效')
            );
          });
        }
      }

      renderResult(parsedData);
      saveToHistory(parsedData);
      showToast('提取完成');
    } catch (err) {
      showError(err.message);
    } finally {
      setLoading(false);
    }
  });

  async function fetchServerStatus() {
    if (isStaticPagesHost) {
      await refreshDynamicTunnelConfig();
    }
    const candidates = getCandidateApiBases(isStaticPagesHost);
    for (const base of candidates) {
      const data = await fetchJsonWithTimeout(
        `${base}/api/status?t=${Date.now()}`,
        { cache: 'no-store' },
        3500
      );
      if (data && data.ok) {
        reachabilityCache.set(base, { ok: true, ts: Date.now() });
        apiBase = base;
        backendOnline = true;
        serverStatus = data;
        if (data.publicUrl && !/trycloudflare\.com/i.test(data.publicUrl)) {
          try {
            localStorage.setItem('puresave_api_base', data.publicUrl);
          } catch (_) {}
        }
        const primaryUrl =
          data.publicUrl || data.lanUrl || window.location.origin;

        modalPublicUrl.value = data.publicUrl || '正在生成公网隧道…';
        modalLanUrl.value = data.lanUrl || window.location.origin;
        qrCodeImg.src = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=8&data=${encodeURIComponent(
          primaryUrl
        )}`;
        break;
      }
    }
  }

  function openMobileModal() {
    fetchServerStatus();
    mobileModal.classList.add('open');
  }

  function closeMobileModal() {
    mobileModal.classList.remove('open');
  }

  mobileAccessBtn.addEventListener('click', openMobileModal);
  closeModalBtn.addEventListener('click', closeMobileModal);
  mobileModal.addEventListener('click', (e) => {
    if (e.target === mobileModal) closeMobileModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && mobileModal.classList.contains('open')) {
      closeMobileModal();
    }
  });

  modalCopyPublicBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(modalPublicUrl.value);
      modalCopyPublicBtn.textContent = '已复制';
      showToast('公网地址已复制');
      setTimeout(() => {
        modalCopyPublicBtn.textContent = '复制';
      }, 1500);
    } catch (_) {}
  });

  modalCopyLanBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(modalLanUrl.value);
      modalCopyLanBtn.textContent = '已复制';
      showToast('局域网地址已复制');
      setTimeout(() => {
        modalCopyLanBtn.textContent = '复制';
      }, 1500);
    } catch (_) {}
  });

  fetchServerStatus();
  renderHistory();
})();
