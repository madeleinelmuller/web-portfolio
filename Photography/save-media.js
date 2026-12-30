/* Native file sharing with direct-download fallback; all files stay on this site. */
(() => {
  const prepared = new WeakMap();
  document.addEventListener('click', async (event) => {
    const button = event.target.closest('button.photograph-share');
    if (!button || button.disabled) return;
    const status = button.parentElement.querySelector('.photograph-share-status');
    const download = button.parentElement.querySelector('.photograph-prepared-download');
    const setStatus = (message) => { if (status) status.textContent = message; };
    const resetLabel = button.textContent;
    let file = prepared.get(button);
    try {
      if (!file) {
        button.disabled = true;
        button.textContent = 'Preparing…';
        setStatus('');
        let bytes;
        const parts = button.dataset.parts?.split(',');
        if (parts?.length) {
          const chunks = await Promise.all(parts.map(async (url) => {
            const response = await fetch(url);
            if (!response.ok) throw Error('File unavailable.');
            return response.arrayBuffer();
          }));
          bytes = new Blob(chunks, {type:'video/mp4'});
          if (button.dataset.sha256 && crypto.subtle) {
            const digest = await crypto.subtle.digest('SHA-256', await bytes.arrayBuffer());
            const hex = Array.from(new Uint8Array(digest), x => x.toString(16).padStart(2,'0')).join('');
            if (hex !== button.dataset.sha256) throw Error('File verification failed.');
          }
        } else {
          const response = await fetch(button.dataset.file);
          if (!response.ok) throw Error('File unavailable.');
          bytes = await response.blob();
        }
        const type = button.dataset.name.endsWith('.mp4') ? 'video/mp4' : 'image/jpeg';
        file = new File([bytes], button.dataset.name, {type});
        prepared.set(button, file);
      }
      const payload = {files:[file]};
      if (typeof navigator.share === 'function' && typeof navigator.canShare === 'function' && navigator.canShare(payload)) {
        if (navigator.userActivation && !navigator.userActivation.isActive) {
          button.textContent = 'Open share sheet';
          setStatus('File ready. Tap again to save or share.');
          return;
        }
        button.textContent = 'Open share sheet';
        await navigator.share(payload);
        setStatus('Share sheet closed.');
      } else {
        if (!download.href || download.hidden) {
          download.href = URL.createObjectURL(file);
          download.download = file.name;
        }
        download.hidden = false;
        button.textContent = 'File prepared';
        setStatus('Use the download link. On iPhone, open the downloaded file and choose Save Image or Save Video.');
      }
    } catch (error) {
      if (error.name === 'AbortError') { button.textContent='Open share sheet'; setStatus(''); }
      else {
        if (file && download) {
          if (!download.href || download.hidden) download.href = URL.createObjectURL(file);
          download.download = file.name;
          download.hidden = false;
        }
        button.textContent = file ? 'Try sharing again' : resetLabel;
        setStatus('Could not open the share sheet. Use the download link or try again.');
      }
    } finally { button.disabled = false; }
  });
})();
