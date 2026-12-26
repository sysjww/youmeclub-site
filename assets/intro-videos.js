// YouMeClub companion intro videos: photo click -> that companion's own video.
// Mapping is explicit and whitelisted so a photo can never play another model.
(function () {
  var INTRO_VIDEOS = {
    emma:   { name: 'Emma',   src: 'videos/emma-intro.mp4' },
    sofia:  { name: 'Sofia',  src: 'videos/sofia-intro.mp4' },
    maya:   { name: 'Maya',   src: 'videos/maya-intro.mp4' },
    elena:  { name: 'Elena',  src: 'videos/elena-intro.mp4' },
    rose:   { name: 'Rose',   src: 'videos/rose-intro.mp4' },
    liam:   { name: 'Liam',   src: 'videos/liam-intro.mp4' },
    marcus: { name: 'Marcus', src: 'videos/marcus-intro.mp4' },
    diego:  { name: 'Diego',  src: 'videos/diego-intro.mp4' },
    robert: { name: 'Robert', src: 'videos/robert-intro.mp4' },
    james:  { name: 'James',  src: 'videos/james-intro.mp4' }
  };

  function slugForImage(img) {
    // 1) Nearest card/container: its audio button carries the exact slug.
    var box = img.closest('article, li, section, div');
    for (var depth = 0; box && depth < 6; depth++) {
      var btn = box.querySelector('[data-audio]');
      if (btn && INTRO_VIDEOS[btn.getAttribute('data-audio')]) {
        return btn.getAttribute('data-audio');
      }
      var link = box.querySelector('a[href*="#/companion/"]');
      if (link) {
        var m = link.getAttribute('href').match(/#\/companion\/([a-z]+)/);
        if (m && INTRO_VIDEOS[m[1]]) return m[1];
      }
      box = box.parentElement;
    }
    // 2) Profile page URL: #/companion/<slug>
    var pm = location.hash.match(/#\/companion\/([a-z]+)/);
    if (pm && INTRO_VIDEOS[pm[1]]) return pm[1];
    // 3) Alt text starts with the companion name.
    var alt = (img.getAttribute('alt') || '').toLowerCase();
    for (var slug in INTRO_VIDEOS) {
      if (alt.indexOf(slug) !== -1) return slug;
    }
    return null;
  }

  var overlay = null;
  function closeIntro() {
    if (!overlay) return;
    var v = overlay.querySelector('video');
    if (v) { v.pause(); v.removeAttribute('src'); v.load(); }
    overlay.remove();
    overlay = null;
    document.body.style.overflow = '';
  }

  function openIntro(slug) {
    var item = INTRO_VIDEOS[slug];
    if (!item) return;
    closeIntro();
    overlay = document.createElement('div');
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-label', item.name + ' introduction video');
    overlay.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(10,14,13,.92);display:flex;align-items:center;justify-content:center;padding:20px;box-sizing:border-box';
    overlay.innerHTML =
      '<figure style="margin:0;max-width:min(92vw,480px);width:100%;text-align:center">' +
      '<video src="' + item.src + '" controls autoplay playsinline preload="auto" ' +
      'style="width:100%;max-height:82vh;border-radius:16px;background:#000"></video>' +
      '<figcaption style="color:#f4f0e7;font:600 18px/1.4 system-ui,sans-serif;margin-top:12px">' +
      item.name + ' · AI companion</figcaption>' +
      '<button type="button" data-close-intro style="margin-top:10px;padding:10px 22px;border-radius:999px;border:1px solid #e6bc79;background:transparent;color:#e6bc79;font:600 16px system-ui,sans-serif;cursor:pointer">Close</button>' +
      '</figure>';
    overlay.addEventListener('click', function (e) {
      if (e.target === overlay || e.target.hasAttribute('data-close-intro')) closeIntro();
    });
    document.body.appendChild(overlay);
    document.body.style.overflow = 'hidden';
    var v = overlay.querySelector('video');
    var p = v.play();
    if (p && p.catch) p.catch(function () { /* controls remain for manual play */ });
  }

  document.addEventListener('click', function (e) {
    if (overlay && overlay.contains(e.target)) return;
    if (e.target.closest && e.target.closest('[data-profile-btn], .comp-actions a')) return;
    var photo = e.target.closest ? e.target.closest('.comp-photo') : null;
    var img = e.target.closest ? e.target.closest('img') : null;
    var slug = null;
    if (photo) {
      var m = (photo.getAttribute('href') || '').match(/#\/companion\/([a-z]+)/);
      if (m && INTRO_VIDEOS[m[1]]) slug = m[1];
    }
    if (!slug && img) slug = slugForImage(img);
    if (!slug) return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    openIntro(slug);
  }, true);

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeIntro();
  });

  // Make companion photos visibly clickable (SPA re-renders, so observe).
  function markClickable() {
    document.querySelectorAll('img').forEach(function (img) {
      if (img.dataset.introMarked) return;
      var slug = slugForImage(img);
      if (slug) {
        img.dataset.introMarked = '1';
        img.style.cursor = 'pointer';
        img.title = 'Watch introduction video';
        img.setAttribute('aria-label','Watch introduction video');
        // Clear profile button beside the name (photo itself plays the video).
        var card = img.closest('article, li, section, div');
        for (var d = 0; card && d < 6; d++) {
          var h = card.querySelector('h2, h3, h4');
          if (h && h.textContent.trim().toLowerCase().indexOf(slug) !== -1) {
            if (!card.querySelector('[data-profile-btn="' + slug + '"]')) {
              var a = document.createElement('a');
              a.href = '#/companion/' + slug;
              a.textContent = 'View profile';
              a.setAttribute('data-profile-btn', slug);
              a.style.cssText = 'display:inline-block;margin-left:10px;padding:4px 14px;border-radius:999px;border:1px solid #e6bc79;color:#e6bc79;font:600 14px/1.6 system-ui,sans-serif;text-decoration:none;vertical-align:middle;cursor:pointer';
              h.appendChild(a);
            }
            break;
          }
          card = card.parentElement;
        }
      }
    });
  }
  new MutationObserver(markClickable).observe(document.documentElement, { childList: true, subtree: true });
  markClickable();

  window.YMC_INTRO_VIDEOS = INTRO_VIDEOS;
})();
