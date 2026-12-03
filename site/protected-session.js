(() => {
  const config = globalThis.EPYLLION_LOCKED;
  const storageKey = 'epyllion-unlock:' + config.release;
  const returning = sessionStorage.getItem(storageKey + ':returning');
  sessionStorage.removeItem(storageKey + ':returning');
  // Fetch protected PDFs from the authenticated reader client. Browser download
  // managers and embedded viewers do not always preserve a service-worker client.
  document.addEventListener('click', async event => {
    const link = event.target.closest?.('a[href]');
    if (!link || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const url = new URL(link.href, location.href);
    if (url.origin !== location.origin || !url.pathname.startsWith(config.base) || !url.pathname.toLowerCase().endsWith('.pdf')) return;
    event.preventDefault();
    const download = link.hasAttribute('download');
    const destination = download ? null : window.open('about:blank', '_blank');
    let status = document.getElementById('protected-file-status');
    if (!status) {
      status = document.createElement('div');
      status.id = 'protected-file-status'; status.setAttribute('role', 'status');
      status.style.cssText = 'position:fixed;left:1rem;right:1rem;bottom:1rem;z-index:200;background:#fffdf7;color:#283a34;border:1px solid #94aa8a;border-radius:.4rem;padding:1rem;font-size:16px;box-shadow:0 3px 20px #0002';
      document.body.append(status);
    }
    status.replaceChildren(document.createTextNode('正在準備 PDF…'));
    link.setAttribute('aria-busy', 'true');
    try {
      const response = await fetch(url, {cache: 'no-store'});
      if (!response.ok) throw new Error('PDF unavailable');
      const bytes = new Uint8Array(await response.arrayBuffer());
      if (String.fromCharCode(...bytes.subarray(0, 5)) !== '%PDF-') throw new Error('Invalid PDF');
      const objectURL = URL.createObjectURL(new Blob([bytes], {type: 'application/pdf'}));
      const fallback = document.createElement('a');
      fallback.href = objectURL; fallback.textContent = download ? '下載 PDF' : '開啟 PDF';
      if (download) fallback.download = decodeURIComponent(url.pathname.split('/').pop());
      else { fallback.target = '_blank'; fallback.rel = 'noopener'; }
      status.replaceChildren(document.createTextNode('PDF 已準備完成。若未自動開啟，請按此：'), fallback);
      if (download) fallback.click();
      else if (destination) destination.location.replace(objectURL);
    } catch {
      destination?.close();
      status.textContent = '暫時無法準備 PDF，請重新整理後再試。';
    } finally {
      link.removeAttribute('aria-busy');
    }
  });
  navigator.serviceWorker.addEventListener('message', ({data, ports}) => {
    if (data?.type === 'REQUEST_KEY' && data.release === config.release) {
      ports[0]?.postMessage(sessionStorage.getItem(storageKey));
    }
  });
  if (returning && location.hash) {
    // Reloading the shell may restore its old scroll position instead of the protected anchor.
    window.addEventListener('load', () => {
      try {
        const target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
        if (target) requestAnimationFrame(() => target.scrollIntoView());
      } catch {
        // A malformed fragment does not affect the chapter.
      }
    }, {once: true});
  }
})();
