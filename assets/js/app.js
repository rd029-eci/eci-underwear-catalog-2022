(function () {
  "use strict";

  var PAGE_COUNT = 14;

  function pad(n) { return n < 10 ? "0" + n : "" + n; }
  function fullSrc(n) { return "images/full/page-" + pad(n) + ".jpg"; }
  function thumbSrc(n) { return "images/thumbs/page-" + pad(n) + ".jpg"; }

  var images = [];
  for (var i = 1; i <= PAGE_COUNT; i++) images.push(fullSrc(i));

  var bookEl = document.getElementById("book");
  var bookWrap = document.querySelector(".book-wrap");
  var pageFlip = new St.PageFlip(bookEl, {
    width: 620,
    height: 884,
    size: "stretch",
    minWidth: 300,
    maxWidth: 1100,
    minHeight: 420,
    maxHeight: 1560,
    showCover: true,
    usePortrait: true,
    maxShadowOpacity: 0.5,
    mobileScrollSupport: false,
    useMouseEvents: true
  });

  pageFlip.loadFromImages(images);

  // On first mount the library's canvas can bootstrap at the browser's
  // bare default size (300x150) and only recalculates on a genuine
  // "resize" event. Nudge it once so it settles at its real stretch size
  // even if the window itself never actually gets resized.
  setTimeout(function () { window.dispatchEvent(new Event("resize")); }, 30);

  var pageInput = document.getElementById("page-input");
  var pageSlider = document.getElementById("page-slider");
  var pageTotal = document.getElementById("page-total");
  pageTotal.textContent = PAGE_COUNT;
  pageSlider.max = PAGE_COUNT;
  pageInput.max = PAGE_COUNT;

  function updateIndicator(idx1based) {
    pageInput.value = idx1based;
    pageSlider.value = idx1based;
    var url = new URL(window.location.href);
    url.searchParams.set("page", idx1based);
    history.replaceState(null, "", url);
  }

  // The library always renders the front/back cover as one half of a full
  // double-width spread canvas, leaving the other half blank. We never touch
  // #book's own size (earlier attempts at that got permanently stuck, since
  // the library reads its own last output back as "available space" on the
  // next resize). Instead we clip + shift #book purely at paint time:
  // clip-path removes the blank half without changing layout size, and a
  // matching translateX recenters the remaining visible half.
  var coverShiftPx = 0;
  var coverClip = "";

  function applyTransform() {
    bookEl.style.clipPath = coverClip;
    bookEl.style.transform = "translateX(" + coverShiftPx + "px) scale(" + zoomLevel + ")";
  }

  function updateCoverCrop() {
    var idx = pageFlip.getCurrentPageIndex();
    var isFront = idx === 0;
    var isBack = idx === PAGE_COUNT - 1;

    if (!isFront && !isBack) {
      coverClip = "";
      coverShiftPx = 0;
      applyTransform();
      return;
    }

    var fullWidth = bookEl.getBoundingClientRect().width;
    if (!fullWidth) return;
    var quarter = fullWidth / 4;
    if (isFront) {
      coverClip = "inset(0 0 0 50%)";
      coverShiftPx = -quarter;
    } else {
      coverClip = "inset(0 50% 0 0)";
      coverShiftPx = quarter;
    }
    applyTransform();
  }

  window.addEventListener("resize", updateCoverCrop);

  pageFlip.on("flip", function (e) {
    updateIndicator(e.data + 1);
    // Self-heal: if the canvas ever bootstrapped at its bare 300px default
    // (a timing race on first load), a resize nudge makes the library
    // recompute against its real container size before we measure it.
    if (bookEl.getBoundingClientRect().width <= 300) {
      window.dispatchEvent(new Event("resize"));
    }
    updateCoverCrop();
  });

  document.getElementById("btn-prev").addEventListener("click", function () {
    pageFlip.flipPrev();
  });
  document.getElementById("btn-next").addEventListener("click", function () {
    pageFlip.flipNext();
  });

  pageSlider.addEventListener("input", function () {
    pageFlip.turnToPage(parseInt(pageSlider.value, 10) - 1);
  });
  pageInput.addEventListener("change", function () {
    var v = Math.min(PAGE_COUNT, Math.max(1, parseInt(pageInput.value, 10) || 1));
    pageFlip.turnToPage(v - 1);
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "ArrowLeft") pageFlip.flipPrev();
    if (e.key === "ArrowRight") pageFlip.flipNext();
  });

  // ---- Grid overlay ----
  var gridOverlay = document.getElementById("grid-overlay");
  var gridBody = document.getElementById("grid-body");
  for (var p = 1; p <= PAGE_COUNT; p++) {
    (function (pageNum) {
      var cell = document.createElement("div");
      cell.className = "grid-thumb";
      var img = document.createElement("img");
      img.src = thumbSrc(pageNum);
      img.loading = "lazy";
      var num = document.createElement("div");
      num.className = "num";
      num.textContent = pageNum;
      cell.appendChild(img);
      cell.appendChild(num);
      cell.addEventListener("click", function () {
        pageFlip.turnToPage(pageNum - 1);
        gridOverlay.classList.remove("open");
      });
      gridBody.appendChild(cell);
    })(p);
  }
  document.getElementById("btn-grid").addEventListener("click", function () {
    gridOverlay.classList.add("open");
  });
  document.getElementById("btn-grid-close").addEventListener("click", function () {
    gridOverlay.classList.remove("open");
  });

  // ---- Fullscreen ----
  document.getElementById("btn-fullscreen").addEventListener("click", function () {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen && document.documentElement.requestFullscreen();
    } else {
      document.exitFullscreen && document.exitFullscreen();
    }
  });

  // ---- Zoom ----
  var zoomLevel = 1;
  document.getElementById("btn-zoom-in").addEventListener("click", function () {
    zoomLevel = Math.min(2.2, zoomLevel + 0.2);
    applyTransform();
  });
  document.getElementById("btn-zoom-out").addEventListener("click", function () {
    zoomLevel = Math.max(1, zoomLevel - 0.2);
    applyTransform();
  });

  // ---- Share ----
  var toast = document.getElementById("toast");
  function showToast(msg) {
    toast.textContent = msg;
    toast.classList.add("show");
    setTimeout(function () { toast.classList.remove("show"); }, 1800);
  }
  document.getElementById("btn-share").addEventListener("click", function () {
    var url = window.location.href;
    if (navigator.share) {
      navigator.share({ title: document.title, url: url }).catch(function () {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(url).then(function () {
        showToast("已複製連結");
      });
    }
  });

  // ---- Deep link ----
  var params = new URLSearchParams(window.location.search);
  var startPage = parseInt(params.get("page"), 10);
  if (startPage && startPage >= 1 && startPage <= PAGE_COUNT) {
    setTimeout(function () { pageFlip.turnToPage(startPage - 1); }, 50);
  }

  setTimeout(updateCoverCrop, 60);
})();
