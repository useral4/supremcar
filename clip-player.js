function createClipPlayer(stage) {
  let version = 0;
  let shown = stage.firstElementChild;
  let animation;
  const mask = matchMedia('(prefers-reduced-motion: reduce)');

  function stop(clear = true) {
    version++;
    animation?.cancel();
    if (clear) {
      shown = null;
      stage.replaceChildren();
    } else if (shown) {
      stage.replaceChildren(shown);
    }
  }

  async function play(path, onError) {
    stop(false);
    const revision = version;
    const clip = serviceClips[path];
    if (!clip) {
      onError?.();
      return;
    }
    const image = new Image();
    image.alt = '';
    image.className = 'service-clip';
    const base = 'assets/clips/' + clip;
    // A new URL restarts the true-colour animated preview on repeated selection.
    image.src = mask.matches ? base + '.webp' : base + '-motion.webp?play=' + (++playSerial);
    try {
      if (mask.matches) await image.decode();
      else if (!image.complete) await new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = reject;
      });
      if (!image.naturalWidth) throw new Error('Empty image');
    } catch {
      if (revision !== version) return;
      image.src = base + '.webp';
      try { await image.decode(); } catch {
        if (revision === version) {
          stop();
          onError?.();
        }
        return;
      }
    }
    if (revision !== version) return;
    const previous = shown;
    shown = image;
    stage.append(image);
    if (!previous || mask.matches) previous?.remove();
    else {
      animation = image.animate([{opacity: 0}, {opacity: 1}], {duration: 160, easing: 'ease-out'});
      animation.finished.then(() => previous.remove(), () => previous.remove());
    }
  }

  return {play, stop};
}

let playSerial = 0;
