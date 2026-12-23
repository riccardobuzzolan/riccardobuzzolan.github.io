(() => {
  "use strict";
  const videos = document.querySelectorAll("video[data-ambient]");
  if (!videos.length) return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  const saveData = navigator.connection && navigator.connection.saveData;

  videos.forEach((video) => {
    if (saveData) return;
    const show = () => video.classList.add("is-ready");
    // Con "riduci animazioni" resta fermo sul primo fotogramma.
    const sync = (visible) => {
      if (visible && !reduce.matches && !document.hidden) {
        video.play().catch(() => {});
      } else {
        video.pause();
      }
    };
    let visible = false;
    video.addEventListener("loadeddata", show, { once: true });
    if (video.readyState >= 2) show();
    new IntersectionObserver(
      (entries) => {
        visible = entries[entries.length - 1].isIntersecting;
        sync(visible);
      },
      { threshold: 0.1 },
    ).observe(video);
    document.addEventListener("visibilitychange", () => sync(visible));
    reduce.addEventListener("change", () => sync(visible));
  });
})();
