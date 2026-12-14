/**
 * Vedant - Web Designer & Developer Portfolio
 * Consolidated Single-Page Interactive Scripts
 */

// ============================================================
// 0. ADAPTIVE PERFORMANCE & SCROLL VISIBILITY CONTROLLER
// ============================================================
(function initPerfController() {
  const root = document.documentElement;
  const cores = typeof navigator.hardwareConcurrency === "number" ? navigator.hardwareConcurrency : 4;
  const mem = typeof navigator.deviceMemory === "number" ? navigator.deviceMemory : 8;
  const isSmallScreen = typeof window !== "undefined" && window.innerWidth <= 960;

  let baseTier = "normal";
  if (cores <= 2 || (mem <= 4 && isSmallScreen) || (cores <= 4 && mem <= 4)) {
    baseTier = "lite";
  } else if (cores <= 4 || mem <= 4 || isSmallScreen) {
    baseTier = "balanced";
  }

  let liveTier = baseTier;
  let slowFrames = 0;
  let fastFrames = 0;
  let isScrolling = false;
  let scrollIdleTimer = null;
  let lastScrollAt = 0;
  let lastScrollY = typeof window !== "undefined" ? (window.pageYOffset || root.scrollTop || 0) : 0;
  let handledLenisFrame = false;
  let nativeScrollRaf = null;
  const fastScrollListeners = [];
  const tierListeners = [];

  if (baseTier === "lite") {
    root.classList.add("perf-adaptive-lite");
  }

  function setLiveTier(nextTier) {
    if (nextTier === liveTier) return;
    liveTier = nextTier;
    // One-way ratchet onto root avoids oscillating layout recalc while saving weak GPUs from backdrop blur stalls
    if (liveTier === "lite" && !root.classList.contains("perf-adaptive-lite")) {
      root.classList.add("perf-adaptive-lite");
    }
    for (let i = 0; i < tierListeners.length; i++) {
      try { tierListeners[i](liveTier); } catch (e) { }
    }
  }

  function recordFrameMs(ms) {
    if (!(ms > 0 && ms < 250)) return;
    if (ms > 28) {
      slowFrames++;
      if (slowFrames >= 4 && liveTier === "normal") {
        setLiveTier("balanced");
        slowFrames = 0;
      } else if (slowFrames >= 5 && liveTier === "balanced") {
        setLiveTier("lite");
        slowFrames = 0;
      }
    } else if (slowFrames > 0) {
      slowFrames--;
    }
  }

  function markScrolling() {
    isScrolling = true;
    lastScrollAt = performance.now();
    if (scrollIdleTimer) clearTimeout(scrollIdleTimer);
    scrollIdleTimer = setTimeout(() => {
      scrollIdleTimer = null;
      isScrolling = false;
    }, 220);
  }

  function runFastScroll(yVal, fromLenis) {
    const y = typeof yVal === "number" ? yVal : (window.pageYOffset || root.scrollTop || 0);
    lastScrollY = y;
    markScrolling();
    if (fromLenis) {
      handledLenisFrame = true;
      requestAnimationFrame(() => { handledLenisFrame = false; });
    }
    for (let i = 0; i < fastScrollListeners.length; i++) {
      try { fastScrollListeners[i](y); } catch (e) { }
    }
  }

  // Coalesce native scroll (when Lenis isn't driving, e.g. mobile touch or scrollbar drag) to once per frame
  window.addEventListener("scroll", () => {
    if (handledLenisFrame || nativeScrollRaf) return;
    nativeScrollRaf = requestAnimationFrame(() => {
      nativeScrollRaf = null;
      if (handledLenisFrame) return;
      runFastScroll(window.pageYOffset || root.scrollTop || 0, false);
    });
  }, { passive: true });

  function registerFastScroll(fn) {
    if (typeof fn === "function") fastScrollListeners.push(fn);
  }

  function onTierChange(fn) {
    if (typeof fn === "function") tierListeners.push(fn);
  }

  function getDprCap() {
    const raw = window.devicePixelRatio || 1;
    if (liveTier === "lite") return 1;
    if (liveTier === "balanced") return Math.min(raw, 1.15);
    return Math.min(raw, 1.35);
  }

  function getParticleScale() {
    if (liveTier === "lite") return 0.48;
    if (liveTier === "balanced") return 0.72;
    return 1.0;
  }

  window.__perfController = {
    get tier() { return liveTier; },
    get baseTier() { return baseTier; },
    get isScrolling() { return isScrolling; },
    get lastScrollAt() { return lastScrollAt; },
    get lastScrollY() { return lastScrollY; },
    recordFrameMs,
    markScrolling,
    dispatchFastScroll: (yVal) => runFastScroll(yVal, true),
    registerFastScroll,
    onTierChange,
    getDprCap,
    getParticleScale
  };
})();

// ============================================================
// 1. PRELOADER & HERO FADE-IN (EXACT 3 SECONDS DURATION)
// ============================================================
function ensureHeroVisible() {
  const hero = document.querySelector(".hero-section");
  if (hero) {
    hero.classList.add("fade-in");
  }
}

// Ensure hero is visible as soon as DOM loads
document.addEventListener("DOMContentLoaded", ensureHeroVisible);

// Hero Cinematic Page-Load Entrance Controller
let heroEntrancePlayed = false;
function playHeroCinematicEntrance() {
  if (heroEntrancePlayed) return;
  heroEntrancePlayed = true;

  const hero = document.querySelector(".hero-section");
  if (!hero) return;

  ensureHeroVisible();
  hero.classList.add("hero-cinematic-active");

  // Synchronized kinetic role switcher start (keeps role visible smoothly, zero blank line gap)
  if (!roleLoopStarted) {
    roleLoopStarted = true;
    setTimeout(scheduleNextRoleMorph, 2200);
  }

  // Softly draw hero name underline swoosh smoothly
  const swooshPath = hero.querySelector(".hero-name-swoosh path");
  if (swooshPath && typeof swooshPath.animate === "function") {
    try {
      swooshPath.animate(
        [{ strokeDashoffset: 240 }, { strokeDashoffset: 0 }],
        { duration: 950, delay: 480, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "both" }
      );
    } catch (e) { }
  }

  // Seamlessly transition to continuous floating animations after entrance sequence completes (2000ms)
  setTimeout(() => {
    hero.classList.add("hero-floating-ready");
    if (typeof window.__onHeroFloatingReady === "function") {
      window.__onHeroFloatingReady();
    }
  }, 2050);
}

window.addEventListener("load", () => {
  ensureHeroVisible();
  const preloader = document.getElementById("preloader");

  // If no preloader or already dismissed, trigger immediately
  if (!preloader || preloader.classList.contains("loaded") || preloader.style.display === "none") {
    window.__preloaderDone = true;
    window.dispatchEvent(new Event("vedantPreloaderDone"));
    playHeroCinematicEntrance();
    return;
  }

  const hidePreloader = () => {
    preloader.classList.add("loaded");
    preloader.style.transition = "opacity 0.6s ease, visibility 0.6s ease";
    preloader.style.opacity = "0";
    preloader.style.visibility = "hidden";
    window.__preloaderDone = true;
    window.dispatchEvent(new Event("vedantPreloaderDone"));

    // Play cinematic hero entrance immediately as the white preloader fades out!
    playHeroCinematicEntrance();

    setTimeout(() => {
      preloader.classList.add("hidden");
      preloader.style.display = "none";
      ensureHeroVisible();
      if (window.AOS) window.AOS.refresh();
    }, 600);
  };

  // Preloader duration: 2.2s for snappy feel, then seamless cinematic reveal
  sessionStorage.removeItem("hasVisited");
  setTimeout(hidePreloader, 2200);
});

// Safety fallback: ensure hero entrance always triggers even on slow network
setTimeout(() => {
  if (!heroEntrancePlayed) {
    playHeroCinematicEntrance();
  }
}, 3200);

// ============================================================
// 2. HERO KINETIC TYPOGRAPHY ROLE ANIMATION (ZERO BLANK GAPS)
// ============================================================
const roles = [
  "Software Development Engineer",
  "Full-Stack Engineer",
  "Backend & Microservices Dev",
  "React & Node.js Specialist"
];
let roleIndex = 0;
let roleLoopStarted = false;
const typingTarget = document.querySelector(".typing-role");

function isHeroDarkLampPaused() {
  return document.documentElement.getAttribute("data-theme") === "dark" && window.__heroDarkLampOn === false;
}

function waitWhileDarkLampOff() {
  if (!isHeroDarkLampPaused()) return Promise.resolve();
  return new Promise((resolve) => {
    const onWake = () => {
      if (!isHeroDarkLampPaused()) {
        window.removeEventListener("vedantLampChanged", onWake);
        window.removeEventListener("vedantThemeChanged", onWake);
        resolve();
      }
    };
    window.addEventListener("vedantLampChanged", onWake);
    window.addEventListener("vedantThemeChanged", onWake);
  });
}

function scheduleNextRoleMorph() {
  if (!typingTarget) return;
  setTimeout(async () => {
    await waitWhileDarkLampOff();
    const nextIdx = (roleIndex + 1) % roles.length;
    if (typeof typingTarget.animate === "function") {
      const outAnim = typingTarget.animate(
        [
          { opacity: 1, transform: "translate3d(0, 0, 0)" },
          { opacity: 0, transform: "translate3d(0, -10px, 0)" }
        ],
        { duration: 240, easing: "cubic-bezier(0.4, 0, 1, 1)", fill: "forwards" }
      );
      outAnim.onfinish = () => {
        roleIndex = nextIdx;
        typingTarget.textContent = roles[roleIndex];
        const inAnim = typingTarget.animate(
          [
            { opacity: 0, transform: "translate3d(0, 12px, 0)" },
            { opacity: 1, transform: "translate3d(0, 0, 0)" }
          ],
          { duration: 420, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "forwards" }
        );
        inAnim.onfinish = scheduleNextRoleMorph;
      };
    } else {
      roleIndex = nextIdx;
      typingTarget.textContent = roles[roleIndex];
      scheduleNextRoleMorph();
    }
  }, 2800);
}

// Kinetic role morphing is synchronized inside playHeroCinematicEntrance()

// ============================================================
// 3. BACKGROUND CANVAS PARTICLES (REMOVED PER DESIGN)
// ============================================================

// ============================================================
// 4. NAVIGATION, SCROLLSPY & ULTRA-SMOOTH SCROLLING
// ============================================================
window.toggleMenu = function () {
  const nav = document.getElementById("navLinks");
  const menuIcon = document.querySelector(".menu-icon");
  if (nav) nav.classList.toggle("show");
  if (menuIcon) menuIcon.classList.toggle("active");
};

// MASTER UNIFIED SMOOTH SCROLL CONTROLLER
// Seamlessly delegates to Lenis inertial momentum or silky native fallback
function smoothScrollTo(target, offset = -70) {
  let targetY = 0;
  if (target instanceof HTMLElement && window.__heroAboutSplitState) {
    if (target.id === "about") {
      target = window.__heroAboutSplitState.mergeY;
      offset = 0;
    } else if (target.id === "services") {
      target = window.__heroAboutSplitState.servicesTopY;
      offset = 0;
    } else if (target.id === "projects") {
      target = window.__heroAboutSplitState.projectsTopY;
      offset = 0;
    }
  }
  if (typeof target === "number") {
    targetY = target;
  } else if (target instanceof HTMLElement) {
    targetY = target.getBoundingClientRect().top + (window.pageYOffset || document.documentElement.scrollTop);
  }

  if (window.lenis) {
    if (typeof target === "number") {
      window.lenis.scrollTo(targetY, {
        duration: 1.15,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t))
      });
    } else {
      window.lenis.scrollTo(target, {
        offset: offset,
        duration: 1.15,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t))
      });
    }
  } else {
    const finalTop = typeof target === "number" ? targetY : (targetY + offset);
    window.scrollTo({
      top: Math.max(0, Math.round(finalTop)),
      behavior: 'smooth'
    });
  }
}



// Scrollspy with Smooth Hide-on-Scroll & Reappear-on-Stop Navigation (Throttled & Non-blocking)
function initScrollspy() {
  const sections = Array.from(document.querySelectorAll("section[id]"));
  const navItems = Array.from(document.querySelectorAll(".nav-links ul li a"));
  const header = document.querySelector(".main-nav");
  const navLinks = document.getElementById("navLinks");

  let sectionBounds = [];
  function cacheSectionBounds() {
    const isDarkMode = document.documentElement.getAttribute("data-theme") === "dark";
    const splitSt = isDarkMode ? window.__heroAboutSplitState : null;
    const curY = window.pageYOffset || document.documentElement.scrollTop || 0;
    sectionBounds = sections.map(sec => {
      const id = sec.getAttribute("id");
      if (id === "home" && splitSt) {
        return { id, top: 0, bottom: splitSt.mergeY };
      }
      if (id === "about" && splitSt) {
        return { id, top: splitSt.mergeY, bottom: splitSt.servicesTopY };
      }
      if (id === "services" && splitSt) {
        return { id, top: splitSt.servicesTopY, bottom: splitSt.projectsTopY || ((splitSt.servicesReleaseY || splitSt.servicesTopY) + sec.offsetHeight) };
      }
      if (id === "projects" && splitSt) {
        return { id, top: splitSt.projectsTopY, bottom: (splitSt.projectsReleaseY || splitSt.projectsTopY) + sec.offsetHeight };
      }
      const docTop = Math.round(sec.getBoundingClientRect().top + curY);
      return {
        id,
        top: docTop,
        bottom: docTop + sec.offsetHeight
      };
    });
  }
  window.__refreshScrollspyBounds = cacheSectionBounds;
  cacheSectionBounds();
  window.addEventListener("resize", cacheSectionBounds, { passive: true });
  window.addEventListener("load", cacheSectionBounds, { passive: true });

  let lastScrollY = window.pageYOffset || document.documentElement.scrollTop;
  let scrollStopTimer = null;
  const scrollThreshold = 70;
  let isTicking = false;
  let lastActiveSecId = null;
  let lastHeaderScrolled = false;
  let lastNavHidden = false;
  let isMobileMenuCached = false;

  function updateScrollState() {
    const currentScrollY = (window.__perfController && typeof window.__perfController.lastScrollY === "number")
      ? window.__perfController.lastScrollY
      : (window.pageYOffset || document.documentElement.scrollTop);
    const scrollPos = currentScrollY + 140;

    // Fast bounds check with dirty guard — avoid mutating nav DOM when active section unchanged
    for (let i = 0; i < sectionBounds.length; i++) {
      const sec = sectionBounds[i];
      if (scrollPos >= sec.top && scrollPos < sec.bottom) {
        if (sec.id !== lastActiveSecId) {
          lastActiveSecId = sec.id;
          for (let j = 0; j < navItems.length; j++) {
            const item = navItems[j];
            const shouldActive = item.getAttribute("href") === `#${sec.id}`;
            item.classList.toggle("active-link", shouldActive);
          }
        }
        break;
      }
    }

    // Sticky & Auto-hide Navbar logic (dirty-checked)
    if (header) {
      const shouldBeScrolled = currentScrollY > 40;
      if (shouldBeScrolled !== lastHeaderScrolled) {
        lastHeaderScrolled = shouldBeScrolled;
        header.classList.toggle("scrolled", shouldBeScrolled);
      }

      isMobileMenuCached = !!(navLinks && navLinks.classList.contains("show"));
      if (!isMobileMenuCached) {
        if (scrollStopTimer) {
          clearTimeout(scrollStopTimer);
        }

        const shouldHide = currentScrollY > scrollThreshold && currentScrollY > lastScrollY;
        if (currentScrollY <= scrollThreshold || currentScrollY < lastScrollY) {
          if (lastNavHidden) {
            lastNavHidden = false;
            header.classList.remove("nav-hidden");
          }
        } else if (shouldHide && !lastNavHidden) {
          lastNavHidden = true;
          header.classList.add("nav-hidden");
        }

        scrollStopTimer = setTimeout(() => {
          scrollStopTimer = null;
          if (lastNavHidden) {
            lastNavHidden = false;
            header.classList.remove("nav-hidden");
          }
        }, 400);
      }
    }

    lastScrollY = Math.max(0, currentScrollY);
    isTicking = false;
  }

  function onScroll() {
    if (!isTicking) {
      isTicking = true;
      requestAnimationFrame(updateScrollState);
    }
  }

  if (window.__perfController) {
    window.__perfController.registerFastScroll(onScroll);
  } else {
    window.addEventListener("scroll", onScroll, { passive: true });
  }
  updateScrollState();
}

// ============================================================
// 4.1 SCROLL-TRIGGERED FADE-IN ENTRANCE OBSERVER
// ============================================================
function initScrollReveal() {
  const aboutSection = document.getElementById("about");
  if (!aboutSection) return;

  const onIntersect = (entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        aboutSection.classList.add("is-revealed");
        aboutSection.classList.add("section-visible");
      }
    });
  };

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(onIntersect, {
      root: null,
      rootMargin: "0px 0px -40px 0px",
      threshold: 0.08
    });
    observer.observe(aboutSection);
  } else {
    aboutSection.classList.add("is-revealed");
  }


}

// Call initScrollReveal when DOM is ready
document.addEventListener("DOMContentLoaded", initScrollReveal);
window.addEventListener("load", () => {
  initScrollReveal();
  // If page was loaded directly on #about anchor, reveal immediately
  if (window.location.hash === "#about") {
    const sec = document.getElementById("about");
    if (sec) sec.classList.add("is-revealed", "section-visible");
  }
});

// Dedicated Hero Mouse Scroll Down Click with visual feedback & silky scroll animation
document.addEventListener("DOMContentLoaded", () => {
  const heroScrollBtn = document.getElementById("heroScrollDown");
  if (heroScrollBtn) {
    heroScrollBtn.addEventListener("click", function (e) {
      e.preventDefault();
      heroScrollBtn.classList.add("is-scrolling");
      setTimeout(() => {
        heroScrollBtn.classList.remove("is-scrolling");
      }, 1200);

      const aboutSection = document.querySelector("#about") || document.querySelector(".about");
      if (aboutSection) {
        smoothScrollTo(aboutSection, -70);
      }
    });
  }
});

// Scrollspy with Smooth Hide-on-Scroll & Reappear-on-Stop Navigation (Throttled & Non-blocking)
// ============================================================
// 5. SOCIAL MEDIA POPUP MODAL
// ============================================================
function initSocialPopup() {
  const letsConnectBtn = document.getElementById("letsConnectBtn");
  const socialPopup = document.getElementById("socialPopup");
  const closeBtn = document.getElementById("closePopup");

  if (letsConnectBtn && socialPopup) {
    letsConnectBtn.addEventListener("click", (e) => {
      e.preventDefault();
      socialPopup.classList.add("active");
      document.body.style.overflow = "hidden";
    });
  }

  function closePopup() {
    if (socialPopup) {
      socialPopup.classList.remove("active");
      document.body.style.overflow = "";
    }
  }

  if (closeBtn) closeBtn.addEventListener("click", closePopup);

  if (socialPopup) {
    socialPopup.addEventListener("click", (e) => {
      if (e.target === socialPopup) closePopup();
    });
  }

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && socialPopup && socialPopup.classList.contains("active")) {
      closePopup();
    }
  });
}

// ============================================================
// 6. CV & BLOG MODALS
// ============================================================
function initCvAndBlogModals() {
  const cvButtons = [document.getElementById("cvButton"), document.getElementById("cvButtonAbout")];
  const cvModal = document.getElementById("cvModal");
  const closeCvModal = document.getElementById("closeCvModal");

  const blogButton = document.getElementById("blogButton");
  const blogModal = document.getElementById("blogModal");
  const closeBlogModal = document.getElementById("closeBlogModal");

  cvButtons.forEach(btn => {
    if (btn) {
      btn.addEventListener("click", () => {
        // Direct native browser download of Vedant_Wagh_Resume.pdf
        showNotificationToast("Resume Download", "Downloading Vedant's resume...");
      });
    }
  });

  if (closeCvModal && cvModal) {
    closeCvModal.addEventListener("click", () => {
      cvModal.style.opacity = "0";
      setTimeout(() => { cvModal.style.display = "none"; }, 250);
    });
  }

  if (blogButton && blogModal) {
    blogButton.addEventListener("click", (e) => {
      e.preventDefault();
      blogModal.style.display = "flex";
      setTimeout(() => { blogModal.style.opacity = "1"; }, 10);
    });
  }

  if (closeBlogModal && blogModal) {
    closeBlogModal.addEventListener("click", () => {
      blogModal.style.opacity = "0";
      setTimeout(() => { blogModal.style.display = "none"; }, 250);
    });
  }

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (cvModal && cvModal.style.display === "flex") {
        cvModal.style.opacity = "0";
        setTimeout(() => { cvModal.style.display = "none"; }, 250);
      }
      if (blogModal && blogModal.style.display === "flex") {
        blogModal.style.opacity = "0";
        setTimeout(() => { blogModal.style.display = "none"; }, 250);
      }
    }
  });
}

// ============================================================
// 7. ABOUT SECTION TABS
// ============================================================
window.showTab = function (tabId) {
  document.querySelectorAll(".tab-btn, .about-tab-btn").forEach(btn => btn.classList.remove("active"));
  document.querySelectorAll(".tab-content").forEach(tab => tab.classList.remove("active"));

  const targetBtns = document.querySelectorAll(`[onclick*="showTab('${tabId}')"]`);
  const targetTab = document.getElementById(tabId);

  targetBtns.forEach(btn => btn.classList.add("active"));
  if (targetTab) targetTab.classList.add("active");
  document.querySelectorAll(`.about-split-clone [data-clone-tab="${tabId}"]`).forEach(tab => tab.classList.add("active"));
  if (typeof window.__heroAboutSplitSync === "function") {
    window.__heroAboutSplitSync();
  }
};

// ============================================================
// 8. SERVICES COUNTDOWN & NOTIFY MODAL
// ============================================================
function initServiceCountdown() {
  const targetDate = new Date("2026-06-01T00:00:00").getTime();

  function updateCountdown() {
    const now = new Date().getTime();
    const distance = targetDate - now;

    if (distance < 0) {
      if (document.getElementById("days")) document.getElementById("days").textContent = "00";
      if (document.getElementById("hours")) document.getElementById("hours").textContent = "00";
      if (document.getElementById("minutes")) document.getElementById("minutes").textContent = "00";
      if (document.getElementById("seconds")) document.getElementById("seconds").textContent = "00";
      return;
    }

    const days = Math.floor(distance / (1000 * 60 * 60 * 24));
    const hours = Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((distance % (1000 * 60)) / 1000);

    const dEl = document.getElementById("days");
    const hEl = document.getElementById("hours");
    const mEl = document.getElementById("minutes");
    const sEl = document.getElementById("seconds");

    if (dEl) dEl.textContent = String(days).padStart(2, "0");
    if (hEl) hEl.textContent = String(hours).padStart(2, "0");
    if (mEl) mEl.textContent = String(minutes).padStart(2, "0");
    if (sEl) sEl.textContent = String(seconds).padStart(2, "0");
  }

  updateCountdown();
  setInterval(updateCountdown, 1000);
}

window.openNotifyForm = function () {
  const modal = document.getElementById("notifyModalOverlay");
  if (modal) {
    modal.classList.add("show");
    document.body.style.overflow = "hidden";
  }
};

window.closeNotifyForm = function () {
  const modal = document.getElementById("notifyModalOverlay");
  if (modal) {
    modal.classList.remove("show");
    document.body.style.overflow = "";
    setTimeout(() => {
      const form = document.getElementById("notifyForm");
      const success = document.getElementById("notifySuccess");
      if (form) {
        form.style.display = "block";
        form.reset();
      }
      if (success) {
        success.classList.remove("show");
      }
    }, 300);
  }
};

window.handleNotifySubmit = function (event) {
  event.preventDefault();
  const emailInput = document.getElementById("notifyEmail");
  const email = emailInput ? emailInput.value.trim() : "";
  const form = document.getElementById("notifyForm");
  const success = document.getElementById("notifySuccess");

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!email || !emailRegex.test(email)) {
    alert("Please enter a valid email address");
    return;
  }

  const emails = JSON.parse(localStorage.getItem("notifyEmails") || "[]");
  emails.push({ email, date: new Date().toISOString() });
  localStorage.setItem("notifyEmails", JSON.stringify(emails));

  if (form) form.style.display = "none";
  if (success) success.classList.add("show");

  setTimeout(() => {
    closeNotifyForm();
  }, 3500);
};

// ============================================================
// 9. PROJECTS STAT COUNTER & 3D TILT
// ============================================================
function initProjectsStats() {
  const counters = document.querySelectorAll(".stat-number");
  if (counters.length === 0) return;

  function animateCounter(el, target) {
    let current = 0;
    const duration = 1200;
    const step = target / (duration / 20);

    const timer = setInterval(() => {
      current += step;
      if (current >= target) {
        const isSatisfaction = el.parentElement.querySelector(".stat-label")?.textContent.includes("Satisfaction");
        el.textContent = target + (isSatisfaction ? "%" : "+");
        clearInterval(timer);
      } else {
        el.textContent = Math.floor(current);
      }
    }, 20);
  }

  const observer = new IntersectionObserver((entries, obs) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const target = parseInt(entry.target.getAttribute("data-count"), 10);
        if (!isNaN(target)) animateCounter(entry.target, target);
        obs.unobserve(entry.target);
      }
    });
  }, { threshold: 0.5 });

  counters.forEach(c => observer.observe(c));
}

// ============================================================
// 9B. ABOUT SECTION METRICS COUNTER (COUNT FROM 0 ON SCROLL)
// ============================================================
function initAboutMetricCounters() {
  const aboutRoot = document.getElementById("about") || document;
  const metricVals = aboutRoot.querySelectorAll(".about-metrics-col .metric-val");
  const metricCards = aboutRoot.querySelectorAll(".about-metric-card");
  if (metricVals.length === 0) return;

  function animateCounter(el, target, suffix) {
    const duration = 1400; // 1.4s smooth counter
    const startTime = performance.now();

    function update(now) {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      // Smooth ease-out cubic deceleration
      const ease = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(target * ease);

      el.textContent = current + suffix;

      if (progress < 1) {
        requestAnimationFrame(update);
      } else {
        el.textContent = target + suffix;
      }
    }

    requestAnimationFrame(update);
  }

  function triggerCard(cardOrVal) {
    const valEl = cardOrVal.classList.contains("metric-val")
      ? cardOrVal
      : cardOrVal.querySelector(".metric-val");
    if (!valEl || valEl.dataset.counted === "true") return;
    valEl.dataset.counted = "true";

    const target = parseInt(valEl.getAttribute("data-count") || valEl.textContent, 10);
    if (isNaN(target)) return;
    const isPct = valEl.getAttribute("data-suffix") === "%" || valEl.textContent.includes("%");
    const suffix = isPct ? "%" : "+";

    animateCounter(valEl, target, suffix);
  }

  // Pre-set to 0+ / 0% initially
  metricVals.forEach(el => {
    const isPct = el.getAttribute("data-suffix") === "%" || el.textContent.includes("%");
    el.textContent = "0" + (isPct ? "%" : "+");
  });

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver((entries, obs) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          triggerCard(entry.target);
          obs.unobserve(entry.target);
        }
      });
    }, {
      threshold: 0.1
    });

    const targets = metricCards.length > 0 ? metricCards : metricVals;
    targets.forEach(t => observer.observe(t));
  } else {
    // Fallback: trigger immediately if no IntersectionObserver
    metricVals.forEach(v => triggerCard(v));
  }
}

function initCardTilt() {
  const cards = document.querySelectorAll(".master-project-card, .project-card");

  cards.forEach(card => {
    card.addEventListener("mousemove", (e) => {
      const rect = card.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      const centerX = rect.width / 2;
      const centerY = rect.height / 2;

      const rotateX = ((y - centerY) / centerY) * -8;
      const rotateY = ((x - centerX) / centerX) * 8;

      card.style.transform = `perspective(1000px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) translateY(-4px)`;
    });

    card.addEventListener("mouseleave", () => {
      card.style.transform = "perspective(1000px) rotateX(0deg) rotateY(0deg) translateY(0)";
    });
  });
}

// ============================================================
// 10. TESTIMONIALS CAROUSEL & STAR RATINGS
// ============================================================
function initTestimonials() {
  const track = document.querySelector(".carousel-track");
  const prevBtn = document.querySelector(".carousel-btn.prev");
  const nextBtn = document.querySelector(".carousel-btn.next");

  // Render Star Ratings
  document.querySelectorAll(".star-rating").forEach(ratingEl => {
    const score = parseInt(ratingEl.getAttribute("data-rating"), 10) || 5;
    ratingEl.innerHTML = "★".repeat(score) + "☆".repeat(5 - score);
  });

  if (!track) return;
  const cards = Array.from(track.children);
  if (cards.length === 0) return;

  const cardWidth = () => (cards[0].getBoundingClientRect().width + 25);
  let autoTimer = null;

  function startAutoScroll() {
    stopAutoScroll();
    autoTimer = setInterval(() => {
      const maxScroll = track.scrollWidth - track.clientWidth;
      if (track.scrollLeft >= maxScroll - 5) {
        track.scrollTo({ left: 0, behavior: "smooth" });
      } else {
        track.scrollBy({ left: cardWidth(), behavior: "smooth" });
      }
    }, 4000);
  }

  function stopAutoScroll() {
    if (autoTimer) {
      clearInterval(autoTimer);
      autoTimer = null;
    }
  }

  startAutoScroll();

  if (nextBtn) {
    nextBtn.addEventListener("click", () => {
      stopAutoScroll();
      const maxScroll = track.scrollWidth - track.clientWidth;
      if (track.scrollLeft >= maxScroll - 5) {
        track.scrollTo({ left: 0, behavior: "smooth" });
      } else {
        track.scrollBy({ left: cardWidth(), behavior: "smooth" });
      }
      setTimeout(startAutoScroll, 5000);
    });
  }

  if (prevBtn) {
    prevBtn.addEventListener("click", () => {
      stopAutoScroll();
      if (track.scrollLeft <= 5) {
        track.scrollTo({ left: track.scrollWidth - track.clientWidth, behavior: "smooth" });
      } else {
        track.scrollBy({ left: -cardWidth(), behavior: "smooth" });
      }
      setTimeout(startAutoScroll, 5000);
    });
  }

  track.addEventListener("mouseenter", stopAutoScroll);
  track.addEventListener("mouseleave", startAutoScroll);

  // Touch Swipe
  let touchStartX = 0;
  track.addEventListener("touchstart", (e) => {
    touchStartX = e.changedTouches[0].screenX;
    stopAutoScroll();
  }, { passive: true });

  track.addEventListener("touchend", (e) => {
    const touchEndX = e.changedTouches[0].screenX;
    const diff = touchStartX - touchEndX;
    if (Math.abs(diff) > 40) {
      if (diff > 0 && nextBtn) nextBtn.click();
      else if (diff < 0 && prevBtn) prevBtn.click();
    }
    startAutoScroll();
  }, { passive: true });

  // Feedback form star picker
  const starContainer = document.getElementById("starRating");
  const ratingInput = document.getElementById("ratingValue");
  if (starContainer && ratingInput) {
    const stars = starContainer.querySelectorAll(".star");

    function highlightStars(score) {
      stars.forEach(s => {
        const val = parseInt(s.getAttribute("data-rating"), 10);
        s.style.color = val <= score ? "#f59e0b" : "#cbd5e1";
      });
    }

    highlightStars(5);

    stars.forEach(star => {
      star.addEventListener("click", () => {
        const selected = parseInt(star.getAttribute("data-rating"), 10);
        ratingInput.value = selected;
        highlightStars(selected);
      });

      star.addEventListener("mouseenter", () => {
        highlightStars(parseInt(star.getAttribute("data-rating"), 10));
      });
    });

    starContainer.addEventListener("mouseleave", () => {
      highlightStars(parseInt(ratingInput.value, 10) || 5);
    });
  }

  // Feedback form submit
  const feedbackForm = document.getElementById("feedbackForm");
  const feedbackSuccess = document.getElementById("successMessage");
  if (feedbackForm) {
    feedbackForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const submitBtn = feedbackForm.querySelector(".submit-btn");
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = `<span>Submitting...</span> <i class="fas fa-spinner fa-spin"></i>`;
      }

      setTimeout(() => {
        feedbackForm.style.display = "none";
        if (feedbackSuccess) feedbackSuccess.style.display = "block";
      }, 1000);
    });
  }
}

// ============================================================
// 11. CONTACT SECTION FORM & MODAL
// ============================================================
function initContactForm() {
  const form = document.getElementById("contactForm");
  const modal = document.getElementById("successModal");

  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();

      const firstName = document.getElementById("firstName")?.value.trim() || "";
      const lastName = document.getElementById("lastName")?.value.trim() || "";
      const email = document.getElementById("email")?.value.trim() || "";
      const phone = document.getElementById("phone")?.value.trim() || "Not provided";
      const subject = document.getElementById("subject")?.value || "General Inquiry";
      const message = document.getElementById("message")?.value.trim() || "";
      const newsletter = document.getElementById("newsletter")?.checked ? "Subscribed" : "No";
      const submitBtn = form.querySelector(".submit-btn");

      if (!firstName || !lastName || !email || !message) {
        showNotificationToast("Form Error", "Please fill in all required fields.");
        return;
      }

      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        showNotificationToast("Invalid Email", "Please enter a valid email address.");
        return;
      }

      const origText = submitBtn.innerHTML;
      submitBtn.disabled = true;
      submitBtn.innerHTML = `<span>Sending...</span> <i class="fas fa-spinner fa-spin"></i>`;

      try {
        const payload = {
          "Sender Name": `${firstName} ${lastName}`,
          "Email Address": email,
          "Phone Number": phone,
          "Subject": subject,
          "Message": message,
          "Newsletter": newsletter,
          "_captcha": "false",
          "_template": "table",
          "_subject": `New Portfolio Message from ${firstName} ${lastName} (${subject})`
        };

        const res = await fetch("https://formsubmit.co/ajax/waghvedant28@gmail.com", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Accept": "application/json"
          },
          body: JSON.stringify(payload)
        });

        submitBtn.disabled = false;
        submitBtn.innerHTML = origText;

        if (modal) {
          modal.classList.add("show");
          document.body.style.overflow = "hidden";
        } else {
          showNotificationToast("Message Sent", "Thank you! Your message has been sent to Vedant.");
        }

        form.reset();
      } catch (err) {
        console.warn("AJAX submit fallback to native submit:", err);
        try {
          form.action = "https://formsubmit.co/waghvedant28@gmail.com";
          form.method = "POST";
          form.submit();
        } catch (e2) {
          submitBtn.disabled = false;
          submitBtn.innerHTML = origText;
          if (modal) {
            modal.classList.add("show");
            document.body.style.overflow = "hidden";
          }
          form.reset();
        }
      }
    });
  }
}

window.closeContactModal = function () {
  const modal = document.getElementById("successModal");
  if (modal) {
    modal.classList.remove("show");
    document.body.style.overflow = "";
  }
};

// ============================================================
// 12. BACK TO TOP BUTTON
// ============================================================
function initBackToTop() {
  const btn = document.getElementById("backToTop");
  if (!btn) return;

  let wasVisible = false;
  const syncBackToTop = (yVal) => {
    const y = typeof yVal === "number" ? yVal : (window.pageYOffset || document.documentElement.scrollTop || 0);
    const show = y > 350;
    if (show !== wasVisible) {
      wasVisible = show;
      btn.classList.toggle("visible", show);
    }
  };

  if (window.__perfController) {
    window.__perfController.registerFastScroll(syncBackToTop);
  } else {
    window.addEventListener("scroll", () => syncBackToTop(), { passive: true });
  }

  btn.addEventListener("click", () => {
    smoothScrollTo(0, 950);
  });
}

// ============================================================
// 13. UTILITY TOAST NOTIFICATION
// ============================================================
function showNotificationToast(title, message) {
  const existing = document.querySelector(".notification-toast");
  if (existing) existing.remove();

  const toast = document.createElement("div");
  toast.className = "notification-toast show";
  toast.innerHTML = `
    <div class="notification-content">
      <div class="notification-icon"><i class="fas fa-info-circle"></i></div>
      <div class="notification-text">
        <div class="notification-title">${title}</div>
        <div class="notification-message">${message}</div>
      </div>
    </div>
  `;

  document.body.appendChild(toast);

  setTimeout(() => {
    toast.classList.remove("show");
    setTimeout(() => toast.remove(), 400);
  }, 4000);
}

// ============================================================
// 14. INITIALIZATION ON DOM READY
// ============================================================
document.addEventListener("DOMContentLoaded", () => {
  ensureHeroVisible();
  if (!roleLoopStarted && typingTarget) {
    roleLoopStarted = true;
    setTimeout(scheduleNextRoleMorph, 2200);
  }
  initScrollspy();
  initSocialPopup();
  initCvAndBlogModals();
  initServiceCountdown();
  initProjectsStats();
  initAboutMetricCounters();
  initCardTilt();
  initTestimonials();
  initContactForm();
  initBackToTop();

  // Set current year in footer
  const yearEl = document.getElementById("currentYear");
  if (yearEl) yearEl.textContent = new Date().getFullYear();
});

// ============================================================
// 15. LENIS ULTRA-SMOOTH INERTIAL SCROLL ENGINE & PARALLAX
// ============================================================
(function initLenisScroll() {
  if (typeof Lenis === "undefined") {
    console.warn("Lenis library loading fallback to native smooth scroll");
    return;
  }

  // Elite 60-120fps inertial scroll engine
  document.documentElement.classList.add("lenis-smooth");
  // Prevent Lenis from toggling `.lenis-scrolling` on <html> mid-scroll (avoids full-DOM style recalcs)
  const rootClassList = document.documentElement.classList;
  const nativeRootToggle = rootClassList.toggle.bind(rootClassList);
  rootClassList.toggle = function (token, force) {
    if (token === "lenis-scrolling") return false;
    return arguments.length > 1 ? nativeRootToggle(token, force) : nativeRootToggle(token);
  };
  const lenis = new Lenis({
    duration: 1.05,
    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    orientation: 'vertical',
    gestureOrientation: 'vertical',
    smoothWheel: true,
    wheelMultiplier: 0.96,
    smoothTouch: false, // native hardware smooth touch for mobile devices
    touchMultiplier: 1.25,
    infinite: false,
  });

  window.lenis = lenis;

  let prevRafTime = 0;
  function raf(time) {
    if (prevRafTime && window.__perfController) {
      window.__perfController.recordFrameMs(time - prevRafTime);
    }
    prevRafTime = time;
    lenis.raf(time);
    requestAnimationFrame(raf);
  }
  requestAnimationFrame(raf);

  // Sync internal scroll handlers cleanly without synthetic Event('scroll') storms or forced AOS reflows
  lenis.on('scroll', ({ scroll }) => {
    if (window.__perfController) {
      window.__perfController.dispatchFastScroll(scroll);
    }
  });

  // Master Unified Anchor Link Handler (Desktop & Mobile)
  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
      const targetId = this.getAttribute('href');
      if (targetId && targetId !== '#' && document.querySelector(targetId)) {
        e.preventDefault();
        const targetEl = document.querySelector(targetId);
        smoothScrollTo(targetEl, -70);

        // Close mobile nav if opened
        const nav = document.getElementById("navLinks");
        const menuIcon = document.querySelector(".menu-icon");
        if (nav && nav.classList.contains("show")) {
          nav.classList.remove("show");
          if (menuIcon) menuIcon.classList.remove("active");
        }
      }
    });
  });

  // Hero floating depth parallax is composed inside initHeroStageSmoothMotion()
  // so scroll parallax, continuous float, mouse depth & spring hover never fight over transform.
})();

// ============================================================
// 16. ULTRA-SMOOTH CODE CARD TYPEWRITER ENGINE (developer.js)
// ============================================================
(function initHeroCodeTypewriter() {
  const roleEl = document.getElementById("codeTypedRole");
  const skillsEl = document.getElementById("codeTypedSkills");
  const mindsetEl = document.getElementById("codeTypedMindset");
  const cmdEl = document.getElementById("termCmdText");
  const statusEl = document.getElementById("heroTerminalStatus");
  const caretEl = document.getElementById("codeCaret");

  if (!roleEl || !skillsEl) return;

  const presets = [
    {
      role: "Full-Stack Engineer",
      skills: '<span class="str">"React"</span>, <span class="str">"Node.js"</span>, <span class="str">"AWS"</span>',
      mindset: "Impact",
      cmd: "app start",
      status: 'ready to build &#8594;'
    },
    {
      role: "Software Dev",
      skills: '<span class="str">"Web"</span>, <span class="str">"Mobile"</span>, <span class="str">"AI"</span>',
      mindset: "Build",
      cmd: "dev server",
      status: 'Compiled in 0.2s <i class="fas fa-check"></i>'
    },
    {
      role: "Backend Dev",
      skills: '<span class="str">"Docker"</span>, <span class="str">"API"</span>, <span class="str">"DB"</span>',
      mindset: "Optimize",
      cmd: "npm run build",
      status: 'Bundle ready <i class="fas fa-check"></i>'
    },
    {
      role: "Cloud & Web",
      skills: '<span class="str">"Next"</span>, <span class="str">"Redis"</span>, <span class="str">"Git"</span>',
      mindset: "Deliver",
      cmd: "git push",
      status: 'Live on cloud <i class="fas fa-check"></i>'
    },
    {
      role: "SDE Intern",
      skills: '<span class="str">"FullStack"</span>, <span class="str">"Cloud"</span>',
      mindset: "Scale",
      cmd: "npm start",
      status: 'Ready on 8080 <i class="fas fa-check"></i>'
    }
  ];

  let currentIdx = 0;
  let isRunning = false;

  const sleep = (ms) => new Promise(res => setTimeout(res, ms));

  async function typeText(el, text, baseSpeed = 48) {
    el.textContent = "";
    for (let i = 0; i < text.length; i++) {
      el.textContent += text[i];
      // Human-like natural micro-jitter
      await sleep(baseSpeed + Math.floor(Math.random() * 22));
    }
  }

  async function deleteText(el, speed = 22) {
    let current = el.textContent;
    while (current.length > 0) {
      current = current.slice(0, -1);
      el.textContent = current;
      await sleep(speed);
    }
  }

  async function startLoop() {
    if (isRunning) return;
    isRunning = true;

    // Small delay before starting first cycle
    await sleep(1000);

    while (isRunning) {
      await waitWhileDarkLampOff();
      const preset = presets[currentIdx];

      // 1. Delete previous role if any
      if (roleEl.textContent.trim().length > 0) {
        await sleep(2600);
        await waitWhileDarkLampOff();
        await deleteText(roleEl, 20);
        await sleep(180);
      }

      await waitWhileDarkLampOff();

      // 2. Cross-fade skills and mindset to the current preset
      if (skillsEl) {
        skillsEl.classList.add("skill-fade");
        await sleep(150);
        skillsEl.innerHTML = preset.skills;
        if (mindsetEl) mindsetEl.innerHTML = preset.mindset;
        skillsEl.classList.remove("skill-fade");
      }

      // 3. Typewrite current role smoothly
      await typeText(roleEl, preset.role, 48);

      // 4. Smoothly update terminal command line
      if (cmdEl) {
        await sleep(150);
        await typeText(cmdEl, preset.cmd, 32);
      }

      // 5. Trigger terminal compiled success status without forced synchronous reflow
      if (statusEl) {
        statusEl.innerHTML = preset.status;
        statusEl.classList.remove("pulse-check");
        requestAnimationFrame(() => {
          statusEl.classList.add("pulse-check");
        });
      }

      // 6. Advance index for next cycle
      currentIdx = (currentIdx + 1) % presets.length;
    }
  }

  // Trigger after preloader completes (3.2s) or right away if page already loaded
  if (document.readyState === "complete") {
    setTimeout(startLoop, 1200);
  } else {
    window.addEventListener("load", () => {
      setTimeout(startLoop, 3200);
    });
  }
})();

// ============================================================
// 17. DYNAMIC RANDOM RGB COLOR SHIMMER ON SERVICE HEADINGS
// ============================================================
(function initRandomServiceHeadingShimmer() {
  const titles = document.querySelectorAll(".service-title-rgb");
  if (titles.length === 0) return;

  function pulseRandomTitle() {
    const randomIndex = Math.floor(Math.random() * titles.length);
    const targetTitle = titles[randomIndex];
    if (targetTitle) {
      targetTitle.style.filter = "drop-shadow(0 2px 14px rgba(37, 99, 235, 0.5))";
      setTimeout(() => {
        targetTitle.style.filter = "none";
      }, 1900);
    }

    const nextInterval = 2400 + Math.random() * 2600;
    setTimeout(pulseRandomTitle, nextInterval);
  }

  setTimeout(pulseRandomTitle, 3000);
})();


// ============================================================
// PIXEL-PERFECT PROJECTS SECTION: FILTERS, TOGGLE & STATS
// ============================================================
function initProjectsInteractions() {
  const filterPills = document.querySelectorAll(".projects-filter-nav .filter-pill");
  const featuredCards = document.querySelectorAll(".featured-project-card");
  const compactCards = document.querySelectorAll(".compact-project-card");
  const toggleBtn = document.getElementById("toggleAllProjectsBtn");
  const toggleText = document.getElementById("toggleProjectsText");
  const toggleArrow = document.getElementById("toggleProjectsArrow");
  const extraCards = document.querySelectorAll(".compact-project-card.extra-project");

  let isExpanded = false;

  // Initial state: hide extra compact cards if in 'all' view
  function updateCardVisibility(currentFilter) {
    if (currentFilter === "all") {
      featuredCards.forEach(c => c.style.display = "");
      compactCards.forEach(c => {
        if (c.classList.contains("extra-project")) {
          c.style.display = isExpanded ? "flex" : "none";
        } else {
          c.style.display = "flex";
        }
      });
      if (toggleBtn) toggleBtn.parentElement.style.display = "flex";
    } else {
      // Filtered view: hide/show based on category
      featuredCards.forEach(c => {
        const cat = c.getAttribute("data-category") || "";
        c.style.display = cat.includes(currentFilter) ? "" : "none";
      });
      compactCards.forEach(c => {
        const cat = c.getAttribute("data-category") || "";
        c.style.display = cat.includes(currentFilter) ? "flex" : "none";
      });
      // In filtered view, hide the View All toggle button
      if (toggleBtn) toggleBtn.parentElement.style.display = "none";
    }
  }

  // Filter Pill Click
  filterPills.forEach(pill => {
    pill.addEventListener("click", () => {
      filterPills.forEach(p => p.classList.remove("active"));
      pill.classList.add("active");
      const filter = pill.getAttribute("data-filter");
      updateCardVisibility(filter);
    });
  });

  // Toggle View All Projects Click
  if (toggleBtn) {
    toggleBtn.addEventListener("click", () => {
      isExpanded = !isExpanded;
      if (isExpanded) {
        extraCards.forEach(c => {
          c.style.display = "flex";
          c.style.opacity = "0";
          c.style.transform = "translateY(15px)";
          setTimeout(() => {
            c.style.transition = "opacity 0.4s ease, transform 0.4s ease";
            c.style.opacity = "1";
            c.style.transform = "translateY(0)";
          }, 50);
        });
        if (toggleText) toggleText.textContent = "Show Less";
        if (toggleArrow) toggleArrow.className = "fas fa-arrow-up";
      } else {
        extraCards.forEach(c => {
          c.style.display = "none";
        });
        if (toggleText) toggleText.textContent = "View All Projects (10+)";
        if (toggleArrow) toggleArrow.className = "fas fa-arrow-right";
        // Smooth scroll back to projects section
        const projSec = document.getElementById("projects");
        if (projSec) {
          projSec.scrollIntoView({ behavior: "smooth" });
        }
      }
    });
  }

  // Set initial visibility
  updateCardVisibility("all");

  // Animate 4 Stats in Bar with Ultra-Smooth requestAnimationFrame
  const statNums = document.querySelectorAll(".projects-stats-bar .stat-num");
  const statsBar = document.querySelector(".projects-stats-bar");

  if (statNums.length > 0 && statsBar && "IntersectionObserver" in window) {
    let hasAnimated = false;

    function runStatsCounter() {
      if (hasAnimated) return;
      hasAnimated = true;

      const duration = 1800; // 1.8 seconds for rich, engaging count
      const startTime = performance.now();

      const items = Array.from(statNums).map(el => {
        const target = parseInt(el.getAttribute("data-count"), 10) || 0;
        const isPct = el.parentElement.querySelector(".stat-lbl")?.textContent?.includes("Satisfaction") ||
          el.nextElementSibling?.textContent?.includes("Satisfaction");
        return { el, target, isPct };
      });

      function update(now) {
        const elapsed = now - startTime;
        const progress = Math.min(1, elapsed / duration);
        // ease-out quart for a very smooth deceleration
        const ease = 1 - Math.pow(1 - progress, 4);

        items.forEach(({ el, target, isPct }) => {
          const current = Math.round(target * ease);
          if (progress >= 1) {
            el.textContent = target + (isPct ? "%" : "+");
          } else {
            el.textContent = current + (isPct ? "%" : "+");
          }
        });

        if (progress < 1) {
          requestAnimationFrame(update);
        }
      }

      requestAnimationFrame(update);
    }

    const statObserver = new IntersectionObserver((entries, obs) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          runStatsCounter();
          obs.unobserve(entry.target);
        }
      });
    }, {
      threshold: 0.25,
      rootMargin: "0px 0px -40px 0px"
    });

    statObserver.observe(statsBar);
  }
}

// Auto-run on DOM ready
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initProjectsInteractions);
} else {
  initProjectsInteractions();
}


// ============================================================
// DYNAMIC SIDE-PREVIEW WINDOW (IMG-ONLY TRIGGER, 60FPS LERP PHYSICS, SMART LOWER-SIDE ALIGNMENT & PIN ZOOM)
// ============================================================
function initDraggableProjectPreview() {
  const modal = document.getElementById("floatingProjectPreview");
  const stage = document.getElementById("floatingImageStage");
  const cornerClose = document.getElementById("floatingCornerClose");
  const modalTitle = document.getElementById("floatingModalTitle");
  const modalImg = document.getElementById("floatingModalImg");
  const modalTag = document.getElementById("floatingModalTag");
  const liveBtn = document.getElementById("floatingLiveBtn");
  const ghBtn = document.getElementById("floatingGithubBtn");
  const timerPill = document.getElementById("previewCountdownPill");
  const timerSec = document.getElementById("previewSecondsCount");
  const pinBadge = document.getElementById("previewPinnedIndicator");
  const zoomToolbar = document.getElementById("previewZoomToolbar");
  const zoomLevelText = document.getElementById("previewZoomLevel");
  const zoomInBtn = document.getElementById("previewZoomIn");
  const zoomOutBtn = document.getElementById("previewZoomOut");
  const zoomResetBtn = document.getElementById("previewZoomReset");

  if (!modal) return;

  let countdownInterval = null;
  let countdownTimeout = null;
  let hoverLeaveTimeout = null;
  let entranceTimeout = null;
  let closeTimeout = null;
  let isPinned = false;
  let currentCard = null;
  let isModalHovered = false;
  let isDragging = false;

  // LERP & RAF Smooth Physics State
  let targetX = 0, targetY = 0;
  let currentX = 0, currentY = 0;
  let targetTiltX = 0, targetTiltY = 0;
  let currentTiltX = 0, currentTiltY = 0;
  let isRafActive = false;
  let rafId = null;

  // Zoom & Pan State (Active when pinned)
  let zoomScale = 1.0;
  let panX = 0;
  let panY = 0;
  let isPanning = false;
  let startPanMouseX = 0;
  let startPanMouseY = 0;
  let initialPanX = 0;
  let initialPanY = 0;

  function applyZoom() {
    if (!modalImg) return;
    modalImg.style.transform = `translate3d(${panX}px, ${panY}px, 0) scale(${zoomScale})`;
    if (zoomLevelText) zoomLevelText.textContent = `${Math.round(zoomScale * 100)}%`;
    if (stage) {
      if (zoomScale > 1.0) {
        stage.classList.add("is-zoomed");
      } else {
        stage.classList.remove("is-zoomed");
      }
    }
  }

  function setZoom(newScale) {
    zoomScale = Math.max(1.0, Math.min(3.5, newScale));
    if (zoomScale === 1.0) {
      panX = 0;
      panY = 0;
    }
    applyZoom();
  }

  function resetZoom() {
    zoomScale = 1.0;
    panX = 0;
    panY = 0;
    applyZoom();
  }

  // Mouse wheel zoom when pinned
  if (stage) {
    stage.addEventListener("wheel", (e) => {
      if (!isPinned) return;
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.25 : -0.25;
      setZoom(zoomScale + delta);
    }, { passive: false });
  }

  // Zoom toolbar buttons
  if (zoomInBtn) zoomInBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    setZoom(zoomScale + 0.35);
  });
  if (zoomOutBtn) zoomOutBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    setZoom(zoomScale - 0.35);
  });
  if (zoomResetBtn) zoomResetBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    resetZoom();
  });

  function lerp(start, end, factor) {
    return start + (end - start) * factor;
  }

  function updateRafLoop() {
    if (!isRafActive) return;

    // 0.12 factor gives velvety-smooth 60fps/120fps glide
    const factor = 0.12;
    currentX = lerp(currentX, targetX, factor);
    currentY = lerp(currentY, targetY, factor);
    currentTiltX = lerp(currentTiltX, targetTiltX, factor);
    currentTiltY = lerp(currentTiltY, targetTiltY, factor);

    modal.style.left = currentX.toFixed(2) + "px";
    modal.style.top = currentY.toFixed(2) + "px";
    modal.style.transform = `perspective(1000px) rotateX(${currentTiltX.toFixed(2)}deg) rotateY(${currentTiltY.toFixed(2)}deg) scale(1.01)`;

    rafId = requestAnimationFrame(updateRafLoop);
  }

  function startRaf() {
    if (!isRafActive) {
      isRafActive = true;
      rafId = requestAnimationFrame(updateRafLoop);
    }
  }

  function stopRaf() {
    isRafActive = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function computeTargetPosition(card, imgTarget, clientX, clientY) {
    if (isPinned || isDragging || isModalHovered) return;
    if (!card) return;

    const cardRect = card.getBoundingClientRect();
    const modalW = modal.offsetWidth || 530;
    const modalH = modal.offsetHeight || 330;

    const roomRight = window.innerWidth - cardRect.right;
    const isRightmost = (roomRight < modalW + 24);

    let baseSideX = 0;
    if (!isRightmost) {
      // Normal left / middle cards: opens to the right
      baseSideX = cardRect.right + 20;
      modal.classList.remove("modal-side-left");
    } else {
      // Last / rightmost card: opens to the left
      baseSideX = cardRect.left - modalW - 20;
      modal.classList.add("modal-side-left");
    }

    // Relative mouse position within the card's image target (-0.5 to +0.5)
    const targetRect = (imgTarget || card).getBoundingClientRect();
    let normX = 0;
    let normY = 0;
    if (clientX !== undefined && clientY !== undefined) {
      normX = Math.min(1, Math.max(0, (clientX - targetRect.left) / targetRect.width)) - 0.5;
      normY = Math.min(1, Math.max(0, (clientY - targetRect.top) / targetRect.height)) - 0.5;
    }

    targetX = baseSideX + (normX * 36);

    if (isRightmost) {
      // User requested: "last wale card pe hover krne ke bad preview us ke thoda niche se ke side mai khulna chaiye dusre card ke uppar nhi ok"
      // Position lower down below Card 2's image so Card 2's preview image is completely clear & unobstructed!
      const lowerBaseY = cardRect.top + Math.min(220, cardRect.height * 0.48);
      targetY = lowerBaseY + (normY * 20);
    } else {
      const pointerY = (clientY !== undefined) ? clientY : (targetRect.top + targetRect.height / 2);
      targetY = (pointerY - modalH * 0.45) + (normY * 26);
    }

    // Clamping within viewport
    targetX = Math.max(12, Math.min(window.innerWidth - modalW - 12, targetX));
    targetY = Math.max(15, Math.min(window.innerHeight - modalH - 15, targetY));

    // Dynamic 3D tilt target
    targetTiltX = (-normY * 9);
    targetTiltY = (normX * 9);
  }

  function openPreview(card, imgTarget, data, e) {
    currentCard = card;
    if (modalTitle) modalTitle.textContent = data.title || "Project Preview";
    if (modalImg) modalImg.src = data.img || "";
    if (modalTag) modalTag.textContent = data.tag || "Full Stack";
    if (liveBtn) liveBtn.href = data.live || "#";
    if (ghBtn) ghBtn.href = data.github || "#";

    // Cancel pending close or entrance timeouts
    if (closeTimeout) { clearTimeout(closeTimeout); closeTimeout = null; }
    if (entranceTimeout) { clearTimeout(entranceTimeout); entranceTimeout = null; }
    if (hoverLeaveTimeout) { clearTimeout(hoverLeaveTimeout); hoverLeaveTimeout = null; }

    // Reset countdown and light green live button
    if (countdownInterval) clearInterval(countdownInterval);
    if (countdownTimeout) clearTimeout(countdownTimeout);

    if (liveBtn) liveBtn.style.display = "none";
    if (timerPill) {
      timerPill.style.display = "inline-flex";
      let secondsLeft = 3;
      if (timerSec) timerSec.textContent = secondsLeft;

      countdownInterval = setInterval(() => {
        secondsLeft--;
        if (secondsLeft > 0) {
          if (timerSec) timerSec.textContent = secondsLeft;
        } else {
          clearInterval(countdownInterval);
        }
      }, 1000);

      countdownTimeout = setTimeout(() => {
        timerPill.style.display = "none";
        if (liveBtn) liveBtn.style.display = "inline-flex";
      }, 3000);
    }

    computeTargetPosition(card, imgTarget, e.clientX, e.clientY);

    // Initial placement at target
    currentX = targetX;
    currentY = targetY;
    currentTiltX = 0;
    currentTiltY = 0;

    stopRaf();

    modal.style.left = currentX.toFixed(2) + "px";
    modal.style.top = currentY.toFixed(2) + "px";
    modal.classList.remove("is-dragging");

    // Buttery-smooth entrance: start slightly scaled down (0.93) and 8px offset, 0 opacity
    modal.style.opacity = "0";
    modal.style.transform = "perspective(1000px) scale(0.93) translate3d(0, 8px, 0)";
    modal.style.transition = "opacity 0.28s cubic-bezier(0.16, 1, 0.3, 1), transform 0.32s cubic-bezier(0.16, 1, 0.3, 1)";
    modal.style.display = "block";

    // Double requestAnimationFrame ensures initial transform is committed before smooth transition
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (modal.style.display !== "none" && !isPinned) {
          modal.style.opacity = "1";
          modal.style.transform = "perspective(1000px) scale(1) translate3d(0, 0, 0)";
        }
      });
    });

    // Seamless handoff to LERP physics after entrance animation completes
    entranceTimeout = setTimeout(() => {
      if (modal.style.display !== "none" && !isPinned) {
        modal.style.transition = "none";
        if (pinBadge) pinBadge.style.display = "none";
        if (zoomToolbar) zoomToolbar.style.display = "none";
        startRaf();
      }
    }, 320);
  }

  function closePreview() {
    if (entranceTimeout) { clearTimeout(entranceTimeout); entranceTimeout = null; }
    if (closeTimeout) { clearTimeout(closeTimeout); closeTimeout = null; }
    if (hoverLeaveTimeout) { clearTimeout(hoverLeaveTimeout); hoverLeaveTimeout = null; }

    stopRaf();

    // Instant, snappy ("rap se") dismissal in 80ms
    modal.style.transition = "opacity 0.08s ease-out, transform 0.08s ease-out";
    modal.style.opacity = "0";
    modal.style.transform = "perspective(1000px) scale(0.96) translate3d(0, 4px, 0)";

    closeTimeout = setTimeout(() => {
      if (modal.style.opacity === "0" && !isPinned) {
        modal.style.display = "none";
        modal.style.transform = "none";
        modal.style.transition = "none";
      }
    }, 80);

    isPinned = false;
    currentCard = null;
    isModalHovered = false;
    resetZoom();
    if (pinBadge) pinBadge.style.display = "none";
    if (zoomToolbar) zoomToolbar.style.display = "none";
    if (stage) stage.classList.remove("is-pinned");
    if (countdownInterval) clearInterval(countdownInterval);
    if (countdownTimeout) clearTimeout(countdownTimeout);
  }

  function setPinned(pinned) {
    isPinned = pinned;
    if (isPinned) {
      stopRaf();
      if (zoomToolbar) zoomToolbar.style.display = "inline-flex";
      if (pinBadge) pinBadge.style.display = "inline-flex";
      modal.style.transform = "perspective(1000px) rotateX(0deg) rotateY(0deg) scale(1)";
      if (stage) stage.classList.add("is-pinned");
      if (hoverLeaveTimeout) clearTimeout(hoverLeaveTimeout);
    } else {
      if (zoomToolbar) zoomToolbar.style.display = "none";
      if (pinBadge) pinBadge.style.display = "none";
      if (stage) stage.classList.remove("is-pinned");
      resetZoom();
    }
  }

  // Corner cross close button
  if (cornerClose) cornerClose.addEventListener("click", (e) => {
    e.stopPropagation();
    closePreview();
  });

  // Double click on preview stage to pin (no text "Pinned" shown)
  function handleDoubleClick(e) {
    e.stopPropagation();
    setPinned(true);
  }
  if (stage) stage.addEventListener("dblclick", handleDoubleClick);
  if (modalImg) modalImg.addEventListener("dblclick", handleDoubleClick);

  // Outside click to dismiss
  document.addEventListener("pointerdown", (e) => {
    if (modal.style.display !== "none" && modal.style.opacity !== "0") {
      const isInsideModal = modal.contains(e.target);
      const isInsideImg = e.target.closest(".card-preview-area, .compact-thumb-wrap");
      if (!isInsideModal && !isInsideImg) {
        closePreview();
      }
    }
  });

  // ATTACH TRIGGERS STRICTLY TO THE CARD IMAGE PORTION
  const allCards = document.querySelectorAll(".featured-project-card, .compact-project-card");
  allCards.forEach(card => {
    const imgTarget = card.querySelector(".card-preview-area") || card.querySelector(".compact-thumb-wrap");
    if (!imgTarget) return;

    // Hover Enter on IMAGE ONLY
    imgTarget.addEventListener("mouseenter", (e) => {
      if (closeTimeout) { clearTimeout(closeTimeout); closeTimeout = null; }
      if (hoverLeaveTimeout) { clearTimeout(hoverLeaveTimeout); hoverLeaveTimeout = null; }
      if (isPinned && modal.style.display !== "none") return;

      const data = {
        title: card.getAttribute("data-title") || card.querySelector("h3, h4")?.textContent || "Project Preview",
        img: card.getAttribute("data-img") || card.querySelector("img")?.src || "",
        live: card.getAttribute("data-live") || card.querySelector(".btn-action.secondary")?.href || "#",
        github: card.getAttribute("data-github") || card.querySelector("a[href*='github']")?.href || "#",
        tag: card.getAttribute("data-tag") || card.querySelector(".category-pill-tag")?.textContent || "Project",
        desc: card.getAttribute("data-desc") || card.querySelector(".card-desc, .compact-desc")?.textContent || ""
      };

      openPreview(card, imgTarget, data, e);
    });

    // Mouse Move on IMAGE ONLY
    imgTarget.addEventListener("mousemove", (e) => {
      if (isPinned || isDragging || isModalHovered) return;
      if (modal.style.display === "none") return;
      computeTargetPosition(card, imgTarget, e.clientX, e.clientY);
    });

    // Hover Leave IMAGE: quick instant dismissal ("rap se hatna chaiye")
    imgTarget.addEventListener("mouseleave", (e) => {
      if (isPinned) return;
      if (modal.style.display === "none") return;

      // If pointer is moving into the floating preview or its hit-bridge, keep open
      const enteringModal = e.relatedTarget && (modal.contains(e.relatedTarget) || e.relatedTarget === modal);
      if (enteringModal) {
        return;
      }

      // Rap se hatna: close immediately!
      closePreview();
    });

    // Double-click on IMAGE pins preview
    imgTarget.addEventListener("dblclick", (e) => {
      e.stopPropagation();
      setPinned(true);
    });
  });

  // When mouse enters modal: keep open and smoothly level out
  modal.addEventListener("mouseenter", () => {
    isModalHovered = true;
    if (closeTimeout) { clearTimeout(closeTimeout); closeTimeout = null; }
    if (hoverLeaveTimeout) { clearTimeout(hoverLeaveTimeout); hoverLeaveTimeout = null; }
    targetTiltX = 0;
    targetTiltY = 0;
  });

  // When mouse leaves modal: quick dismissal
  modal.addEventListener("mouseleave", (e) => {
    isModalHovered = false;
    if (isPinned || modal.style.display === "none") return;

    // Check if moving back onto the card's image area
    const enteringCardImg = e.relatedTarget && e.relatedTarget.closest && (
      e.relatedTarget.closest(".card-preview-area, .compact-thumb-wrap")
    );
    if (enteringCardImg) {
      return;
    }

    closePreview();
  });

  // Draggable logic for user to move anywhere & Pan when zoomed
  let startMouseX = 0;
  let startMouseY = 0;
  let initialModalLeft = 0;
  let initialModalTop = 0;

  function onPointerDown(e) {
    if (e.target.closest(".corner-cross-btn") || e.target.closest(".floating-live-btn-green") || e.target.closest(".floating-gh-mini-btn") || e.target.closest(".preview-zoom-toolbar")) {
      return;
    }

    const clientX = e.clientX || (e.touches && e.touches[0].clientX) || 0;
    const clientY = e.clientY || (e.touches && e.touches[0].clientY) || 0;

    // When pinned and zoomed in, dragging pans the zoomed image!
    if (isPinned && zoomScale > 1.0 && (e.target === modalImg || e.target === stage)) {
      isPanning = true;
      if (stage) stage.classList.add("is-panning");
      startPanMouseX = clientX;
      startPanMouseY = clientY;
      initialPanX = panX;
      initialPanY = panY;
      e.preventDefault();
      return;
    }

    // Otherwise, drag the preview window
    isDragging = true;
    stopRaf();
    modal.classList.add("is-dragging");
    startMouseX = clientX;
    startMouseY = clientY;
    const rect = modal.getBoundingClientRect();
    initialModalLeft = rect.left;
    initialModalTop = rect.top;
    if (stage) stage.style.cursor = "grabbing";
    e.preventDefault();
  }

  function onPointerMove(e) {
    const clientX = e.clientX || (e.touches && e.touches[0].clientX) || 0;
    const clientY = e.clientY || (e.touches && e.touches[0].clientY) || 0;

    if (isPanning) {
      const deltaX = clientX - startPanMouseX;
      const deltaY = clientY - startPanMouseY;
      let nextPanX = initialPanX + deltaX;
      let nextPanY = initialPanY + deltaY;

      const maxPanX = ((zoomScale - 1) * (stage.offsetWidth || 500)) / 2;
      const maxPanY = ((zoomScale - 1) * (stage.offsetHeight || 300)) / 2;
      panX = Math.max(-maxPanX, Math.min(maxPanX, nextPanX));
      panY = Math.max(-maxPanY, Math.min(maxPanY, nextPanY));
      applyZoom();
      return;
    }

    if (isDragging) {
      const deltaX = clientX - startMouseX;
      const deltaY = clientY - startMouseY;

      let newLeft = initialModalLeft + deltaX;
      let newTop = initialModalTop + deltaY;

      const modalW = modal.offsetWidth;
      const modalH = modal.offsetHeight;
      newLeft = Math.max(10, Math.min(newLeft, window.innerWidth - modalW - 10));
      newTop = Math.max(10, Math.min(newTop, window.innerHeight - modalH - 10));

      currentX = newLeft;
      currentY = newTop;
      targetX = newLeft;
      targetY = newTop;
      modal.style.left = newLeft + "px";
      modal.style.top = newTop + "px";
    }
  }

  function onPointerUp() {
    if (isPanning) {
      isPanning = false;
      if (stage) stage.classList.remove("is-panning");
    }
    if (isDragging) {
      isDragging = false;
      modal.classList.remove("is-dragging");
      if (stage) stage.style.cursor = isPinned ? (zoomScale > 1.0 ? "grab" : "default") : "grab";
    }
  }

  if (stage) {
    stage.addEventListener("mousedown", onPointerDown);
    stage.addEventListener("touchstart", onPointerDown, { passive: false });
  }
  window.addEventListener("mousemove", onPointerMove);
  window.addEventListener("mouseup", onPointerUp);
  window.addEventListener("touchmove", onPointerMove, { passive: false });
  window.addEventListener("touchend", onPointerUp);
}

function initHeroFaceShades() {
  const wrap = document.getElementById("heroPersonWrap");
  const img = document.getElementById("heroPersonImg");
  const hitbox = document.getElementById("heroFaceHitbox");
  const shades = document.getElementById("heroShadesOverlay");
  const glintL = document.getElementById("shadesGlintLeft");
  const glintR = document.getElementById("shadesGlintRight");

  if (!wrap || !img || !hitbox || !shades) return;
  if (window.matchMedia("(hover: none)").matches) return;

  // Measured exact eye-bridge coordinates on vedant-suit.png (682x1024)
  const BRIDGE_X = 0.467;
  const BRIDGE_Y = 0.133;
  const SHADES_WIDTH_RATIO = 0.122;
  const HEAD_TILT_DEG = -13.5;

  let progress = 0;
  let target = 0;
  let glintTime = 0;
  let rafId = null;
  let lastTs = 0;

  function syncShadesGeometry() {
    const imgRect = img.getBoundingClientRect();
    const wrapRect = wrap.getBoundingClientRect();
    if (!imgRect.width || !imgRect.height || !wrapRect.width) return;

    const offX = imgRect.left - wrapRect.left;
    const offY = imgRect.top - wrapRect.top;
    const w = imgRect.width;
    const h = imgRect.height;

    // Tight hitbox strictly around Vedant's face/head (never triggers on blazer or lower body)
    hitbox.style.left = `${(offX + w * 0.36).toFixed(1)}px`;
    hitbox.style.top = `${(offY + h * 0.06).toFixed(1)}px`;
    hitbox.style.width = `${(w * 0.23).toFixed(1)}px`;
    hitbox.style.height = `${(h * 0.14).toFixed(1)}px`;

    // Center sunglasses precisely across the nose bridge between both eyes
    const shadesW = w * SHADES_WIDTH_RATIO;
    const shadesH = shadesW * (44 / 120);
    const cx = offX + w * BRIDGE_X;
    const cy = offY + h * BRIDGE_Y;
    shades.style.width = `${shadesW.toFixed(1)}px`;
    shades.style.left = `${(cx - shadesW / 2).toFixed(1)}px`;
    shades.style.top = `${(cy - shadesH / 2).toFixed(1)}px`;
  }

  function easeOutBack(t) {
    const c1 = 1.45;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  }

  function applyShadesFrame(now) {
    if (!lastTs) lastTs = now;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) * 0.001));
    lastTs = now;

    const rate = target > progress ? 3.1 : 4.2;
    if (target > progress) {
      progress = Math.min(1, progress + rate * dt);
    } else if (target < progress) {
      progress = Math.max(0, progress - rate * dt);
    }

    const eased = target >= 1
      ? easeOutBack(progress)
      : progress * progress * (3 - 2 * progress);

    const dy = (1 - eased) * -20;
    const rot = HEAD_TILT_DEG - (1 - eased) * 11;
    const scale = 1.12 - eased * 0.12;
    const alpha = Math.min(1, Math.max(0, progress * 1.45));

    shades.style.opacity = alpha.toFixed(3);
    shades.style.transform = `translate3d(0, ${dy.toFixed(2)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${scale.toFixed(3)})`;

    // Gentle diagonal glass shine sweep once settled onto eyes
    if (progress > 0.78 && target === 1) {
      glintTime = Math.min(1, glintTime + dt * 1.6);
      const sweep = -20 + glintTime * 110;
      if (glintL) glintL.setAttribute("transform", `translate(${sweep.toFixed(1)} 0)`);
      if (glintR) glintR.setAttribute("transform", `translate(${sweep.toFixed(1)} 0)`);
    } else if (progress < 0.4) {
      glintTime = 0;
      if (glintL) glintL.removeAttribute("transform");
      if (glintR) glintR.removeAttribute("transform");
    }

    const needMore = progress !== target || (target === 1 && glintTime < 1);
    if (needMore) {
      rafId = requestAnimationFrame(applyShadesFrame);
    } else {
      rafId = null;
      lastTs = 0;
    }
  }

  function startAnimation() {
    lastTs = 0;
    if (!rafId) {
      rafId = requestAnimationFrame(applyShadesFrame);
    }
  }

  syncShadesGeometry();
  if (!img.complete) {
    img.addEventListener("load", syncShadesGeometry);
  }
  if ("ResizeObserver" in window) {
    const ro = new ResizeObserver(syncShadesGeometry);
    ro.observe(img);
    ro.observe(wrap);
  }
  window.addEventListener("resize", syncShadesGeometry, { passive: true });

  hitbox.addEventListener("mouseenter", () => {
    syncShadesGeometry();
    target = 1;
    startAnimation();
  });

  hitbox.addEventListener("mouseleave", () => {
    target = 0;
    startAnimation();
  });
}

function initAboutDevTypingHover() {
  const stage = document.getElementById("aboutDevStage");
  if (!stage) return;

  const targetSelectors = [
    ".anim-typing-left-shoulder",
    ".anim-typing-right-shoulder",
    ".anim-typing-left-arm",
    ".anim-typing-right-arm",
    ".anim-finger",
    ".anim-finger-thumb",
    ".anim-key-glow-l",
    ".anim-key-glow-r",
    ".anim-glasses-code",
    ".anim-imac-rim-glow",
    ".anim-face-glow",
    ".anim-screen-spill"
  ].join(",");

  let currentRate = 1.0;
  let targetRate = 1.0;
  let rafId = null;

  function applyPlaybackRate(rate) {
    const animatedEls = stage.querySelectorAll(targetSelectors);
    animatedEls.forEach((el) => {
      if (typeof el.getAnimations === "function") {
        el.getAnimations().forEach((anim) => {
          try {
            anim.playbackRate = rate;
          } catch (e) {
            // Ignore read-only or finished animation states
          }
        });
      }
    });
  }

  function stepRate() {
    const diff = targetRate - currentRate;
    if (Math.abs(diff) < 0.01) {
      currentRate = targetRate;
      applyPlaybackRate(currentRate);
      rafId = null;
      return;
    }
    currentRate += diff * 0.1;
    applyPlaybackRate(currentRate);
    rafId = requestAnimationFrame(stepRate);
  }

  function rampTo(rate) {
    targetRate = rate;
    if (!rafId) {
      rafId = requestAnimationFrame(stepRate);
    }
  }

  stage.addEventListener("mouseenter", () => {
    stage.classList.add("is-caught");
    rampTo(2.35);
  });

  stage.addEventListener("mouseleave", () => {
    stage.classList.remove("is-caught");
    rampTo(1.0);
  });
}

function initExperienceTimelineScroll() {
  const list = document.getElementById("expTimelineList");
  const rail = document.getElementById("expProgressRail");
  const fill = rail ? rail.querySelector(".exp-progress-fill") : null;
  const tip = rail ? rail.querySelector(".exp-progress-tip") : null;
  const startNode = document.getElementById("expStartNode");
  const endNode = document.getElementById("expEndNode");
  const checkSvg = endNode ? endNode.querySelector(".timeline-check-svg") : null;
  const checkPath = endNode ? endNode.querySelector(".timeline-check-path") : null;
  const expTab = document.getElementById("experience");

  if (!list || !rail || !fill || !startNode || !endNode) return;

  let hasStarted = false;
  let lineRafId = null;
  let cachedRailHeight = 0;

  function syncRailGeometry() {
    if (!expTab || !expTab.classList.contains("active")) return;
    const listRect = list.getBoundingClientRect();
    const startRect = startNode.getBoundingClientRect();
    const endRect = endNode.getBoundingClientRect();
    if (!startRect.height || !endRect.height) return;

    const topY = (startRect.top + startRect.height / 2) - listRect.top;
    const bottomY = (endRect.top + endRect.height / 2) - listRect.top;
    const leftX = (startRect.left + startRect.width / 2) - listRect.left - 1.25;
    cachedRailHeight = Math.max(40, Math.round(bottomY - topY));

    rail.style.top = `${Math.round(topY)}px`;
    rail.style.left = `${Math.round(leftX)}px`;
    rail.style.height = `${cachedRailHeight}px`;
  }

  function animateCheckDraw() {
    if (checkSvg) checkSvg.style.opacity = "1";
    if (!checkPath) return;

    const drawMs = 550;
    const startTime = performance.now();

    function drawFrame(now) {
      const p = Math.min(1, (now - startTime) / drawMs);
      const ease = 1 - Math.pow(1 - p, 3);
      checkPath.style.strokeDashoffset = (18 * (1 - ease)).toFixed(2);
      if (p < 1) {
        requestAnimationFrame(drawFrame);
      } else {
        checkPath.style.strokeDashoffset = "0";
      }
    }

    requestAnimationFrame(drawFrame);
  }

  function startSlowTimelineAnimation() {
    if (hasStarted) return;
    hasStarted = true;
    syncRailGeometry();

    list.classList.add("is-animating");
    const lineDurationMs = 3000; // Deliberately slow, smooth 3.0s top-to-bottom progression
    const startTime = performance.now();

    function stepLine(now) {
      const p = Math.min(1, (now - startTime) / lineDurationMs);
      // Smooth sine ease-in-out curve for gentle, non-abrupt progression
      const ease = -(Math.cos(Math.PI * p) - 1) / 2;

      fill.style.transform = `scaleY(${ease.toFixed(4)})`;
      if (tip) {
        const tipY = ease * (cachedRailHeight || rail.offsetHeight || 200);
        const fade = p < 0.08 ? p / 0.08 : p > 0.9 ? (1 - p) / 0.1 : 1;
        tip.style.opacity = Math.max(0, Math.min(1, fade)).toFixed(3);
        tip.style.transform = `translate3d(-50%, ${tipY.toFixed(1)}px, 0) translateY(-50%) scale(${(0.75 + 0.35 * fade).toFixed(2)})`;
      }

      if (p < 1) {
        lineRafId = requestAnimationFrame(stepLine);
      } else {
        lineRafId = null;
        fill.style.transform = "scaleY(1)";
        if (tip) tip.style.opacity = "0";
        list.classList.remove("is-animating");
        list.classList.add("is-completed");
        syncRailGeometry();
        animateCheckDraw();
      }
    }

    lineRafId = requestAnimationFrame(stepLine);
  }

  syncRailGeometry();
  window.addEventListener("resize", syncRailGeometry, { passive: true });
  if ("ResizeObserver" in window) {
    const ro = new ResizeObserver(syncRailGeometry);
    ro.observe(list);
    ro.observe(endNode);
  }
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(syncRailGeometry).catch(() => { });
  }

  let listVisible = false;
  const canStartDarkAboutTimeline = () =>
    document.documentElement.getAttribute("data-theme") !== "dark" || window.__heroSplitMerged === true;

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver((entries, obs) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          listVisible = true;
          if (expTab && expTab.classList.contains("active") && canStartDarkAboutTimeline()) {
            startSlowTimelineAnimation();
            obs.unobserve(entry.target);
          }
        } else {
          listVisible = false;
        }
      });
    }, { threshold: 0.25 });
    observer.observe(list);
    window.addEventListener("vedantAboutMerged", () => {
      if (listVisible && !hasStarted && expTab && expTab.classList.contains("active")) {
        syncRailGeometry();
        startSlowTimelineAnimation();
      }
    });
  } else {
    startSlowTimelineAnimation();
  }

  const expBtn = document.querySelector(`[onclick*="showTab('experience')"]`);
  if (expBtn) {
    expBtn.addEventListener("click", () => {
      setTimeout(() => {
        syncRailGeometry();
        if (!hasStarted) {
          startSlowTimelineAnimation();
        }
      }, 50);
    });
  }
}

function initHeroHalftoneDots() {
  const hero = document.getElementById("home");
  const canvas = document.getElementById("heroHalftoneCanvas");
  if (!hero || !canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Airy pastel-violet shades in Light Mode + luminous neon lavender-violet in Dark Mode
  const LIGHT_PALETTE = [
    "rgb(129, 140, 248)",  // #818cf8 soft periwinkle-indigo
    "rgb(139, 92, 246)",   // #8b5cf6 light violet
    "rgb(167, 139, 250)",  // #a78bfa airy lavender
    "rgb(168, 85, 247)",   // #a855f7 luminous orchid
    "rgb(192, 132, 252)",  // #c084fc soft pastel purple
    "rgb(196, 181, 253)"   // #c4b5fd pale lilac mist
  ];

  const DARK_PALETTE = [
    "rgb(212, 212, 216)",  // #d4d4d8 crisp silver white
    "rgb(228, 228, 231)",  // #e4e4e7 pearl white
    "rgb(244, 244, 245)",  // #f4f4f5 soft bright white
    "rgb(250, 250, 250)",  // #fafafa satin white
    "rgb(255, 255, 255)",  // #ffffff pure white
    "rgb(255, 255, 255)"   // #ffffff peak luminous wave crest
  ];

  const MAX_RIPPLES = 7;
  const RIPPLE_LIFE = 1.85;
  const RIPPLE_SPEED = 175;
  const RIPPLE_BAND = 46;
  const CURSOR_RADIUS = 160;

  let width = 0;
  let height = 0;
  let dpr = 1;
  let dots = [];

  // Pre-allocated ring buffer for outward propagating wave ripples
  const ripples = new Array(MAX_RIPPLES).fill(null).map(() => ({
    active: false,
    x: 0,
    y: 0,
    t0: 0,
    strength: 0
  }));
  let rippleHead = 0;

  let elapsed = 0;
  let lastFrameTs = 0;
  let rafId = null;
  let isHeroVisible = true;
  let isTabVisible = !document.hidden;

  // Pointer physics state
  let targetX = -9999;
  let targetY = -9999;
  let smoothX = 0;
  let smoothY = 0;
  let prevRawX = -9999;
  let prevRawY = -9999;
  let curVx = 0;
  let curVy = 0;
  let targetInside = false;
  let hoverEnergy = 0;
  let lastRippleSpawnTs = 0;

  function spawnRipple(x, y, strength) {
    const slot = ripples[rippleHead];
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.t0 = elapsed;
    slot.strength = Math.max(0.35, Math.min(1.0, strength));
    rippleHead = (rippleHead + 1) % MAX_RIPPLES;
  }

  let cachedDots = { light: null, dark: null };
  let idleCacheTimer = null;
  let resizeTimer = null;
  const PI2 = Math.PI * 2;
  const ALPHA_BANDS = 8;
  const BATCH_BUCKETS = 6 * ALPHA_BANDS;
  const batchTriples = Array.from({ length: BATCH_BUCKETS }, () => []);

  function buildGridForMode(darkMode, geom) {
    const { w, h, stepX, stepY, isSmall, marginPad, logoRel, textSafeBox, stageRel } = geom;
    const nextDots = [];
    const lightW = Math.min(w, w > 1280 ? 720 : (w > 768 ? 600 : 350));
    const lightH = Math.min(h, w > 1280 ? 540 : (w > 768 ? 460 : 225));
    const scanW = darkMode ? w : lightW;
    const scanH = darkMode ? h : lightH;

    let row = 0;
    for (let gy = -4; gy <= scanH - 4; gy += stepY, row++) {
      const rowOffset = (row & 1) ? stepX * 0.5 : 0;
      for (let gx = -4 + rowOffset; gx <= scanW - 4; gx += stepX) {
        const xWarp = Math.sin(gy * 0.013 + gx * 0.004) * 3.0 + Math.cos((gx - gy) * 0.009) * 1.4;
        const yWarp = Math.cos(gx * 0.011 - gy * 0.004) * 3.0 + Math.sin((gx + gy) * 0.009) * 1.4;
        let x = gx + xWarp;
        let y = gy + yWarp;

        const u = x / scanW;
        const v = y / scanH;
        if (u < -0.02 || u > 1.0 || v < -0.02 || v > 1.0) continue;

        const cu = Math.max(0, u);
        const cv = Math.max(0, v);
        let mask;
        let extMask = 0;

        if (darkMode) {
          const topSpread = Math.max(0.08, 0.26 - 0.145 * Math.pow(cu, 0.78));
          const leftSpread = Math.max(0.09, 0.26 - 0.135 * Math.pow(cv, 0.72));
          const topArm = Math.exp(-Math.pow(cv / topSpread, 1.52)) * Math.pow(Math.max(0, 1 - cu * 0.92), 0.72);
          const leftArm = Math.exp(-Math.pow(cu / leftSpread, 1.52)) * Math.pow(Math.max(0, 1 - cv * 0.88), 0.54);
          const coreCorner = Math.exp(-(cu * cu * 2.2 + cv * cv * 1.85 + 1.4 * cu * cv));
          mask = 1 - (1 - Math.min(1, topArm)) * (1 - Math.min(1, leftArm)) * (1 - Math.min(1, coreCorner));

          const extTopSpread = Math.max(0.14, 0.44 - 0.22 * Math.pow(cu, 0.74));
          const extLeftSpread = Math.max(0.15, 0.44 - 0.21 * Math.pow(cv, 0.7));
          const extTopArm = Math.exp(-Math.pow(cv / extTopSpread, 1.38)) * Math.pow(Math.max(0, 1 - cu * 0.74), 0.65);
          const extLeftArm = Math.exp(-Math.pow(cu / extLeftSpread, 1.38)) * Math.pow(Math.max(0, 1 - cv * 0.72), 0.5);
          const extCore = Math.exp(-(cu * cu * 1.2 + cv * cv * 1.1 + 0.8 * cu * cv));
          extMask = 1 - (1 - Math.min(1, extTopArm)) * (1 - Math.min(1, extLeftArm)) * (1 - Math.min(1, extCore));
        } else {
          const topSpread = Math.max(0.06, 0.25 - 0.16 * Math.pow(cu, 0.85));
          const leftSpread = Math.max(0.04, 0.20 - 0.13 * Math.pow(cv, 0.85));
          const topArm = Math.exp(-Math.pow(cv / topSpread, 1.6)) * Math.pow(Math.max(0, 1 - cu * 0.96), 0.85);
          const leftArm = Math.exp(-Math.pow(cu / leftSpread, 1.65)) * Math.pow(Math.max(0, 1 - cv * 0.94), 0.78);
          const coreCorner = Math.exp(-(cu * cu * 4.2 + cv * cv * 4.8 + 2.4 * cu * cv));
          mask = 1 - (1 - Math.min(1, topArm)) * (1 - Math.min(1, leftArm)) * (1 - Math.min(1, coreCorner));

          const extTopArm = Math.exp(-Math.pow(cv / 0.42, 1.45)) * Math.pow(Math.max(0, 1 - cu * 0.78), 0.72);
          const extLeftArm = Math.exp(-Math.pow(cu / 0.38, 1.45)) * Math.pow(Math.max(0, 1 - cv * 0.76), 0.68);
          extMask = 1 - (1 - Math.min(1, extTopArm)) * (1 - Math.min(1, extLeftArm));
        }

        const preTextMask = mask;
        if (textSafeBox) {
          if (darkMode) {
            const feather = textSafeBox.pad * 1.35;
            const intoX = Math.max(0, (x - (textSafeBox.left - 4)) / feather);
            const intoY = Math.max(0, (y - (textSafeBox.top - 10)) / feather);
            const outR = !isSmall ? Math.max(0, (textSafeBox.right + 42 - x) / feather) : 1;
            const boxMask = Math.min(1, intoX) * Math.min(1, intoY) * Math.min(1, outR);
            const smoothClear = boxMask * boxMask * (3 - 2 * boxMask);
            mask *= (1 - 0.74 * smoothClear);
          } else {
            const intoX = Math.max(0, (x - textSafeBox.left) / textSafeBox.pad);
            const intoY = Math.max(0, (y - textSafeBox.top) / textSafeBox.pad);
            const boxMask = Math.min(1, intoX) * Math.min(1, intoY);
            const smoothClear = boxMask * boxMask * (3 - 2 * boxMask);
            mask *= (1 - 0.94 * smoothClear);
          }
        }

        let stagePenalty = 1;
        if (darkMode && stageRel) {
          const sdx = (x - stageRel.cx) / stageRel.rx;
          const sdy = (y - stageRel.cy) / stageRel.ry;
          const sd = Math.sqrt(sdx * sdx + sdy * sdy);
          if (sd < 1.25) {
            const ks = Math.max(0, 1 - sd / 1.25);
            const smoothStage = ks * ks * (3 - 2 * ks);
            stagePenalty = 1 - 0.86 * smoothStage;
            mask *= stagePenalty;
          }
        }

        const edgeRight = x > scanW - marginPad ? Math.max(0, (scanW - x) / marginPad) : 1;
        const edgeBottom = y > scanH - marginPad ? Math.max(0, (scanH - y) / marginPad) : 1;
        mask *= edgeRight * edgeBottom;
        extMask *= stagePenalty * edgeRight * edgeBottom;

        const isReserve = mask < 0.03;
        if (isReserve && extMask < 0.045) continue;

        const h1 = Math.abs(Math.sin(gx * 12.9898 + gy * 78.233)) % 1;
        const h2 = Math.abs(Math.cos(gx * 41.231 + gy * 19.873)) % 1;

        const activeMask = isReserve ? extMask : mask;
        if (activeMask < 0.30) {
          const scatter = Math.pow(1 - activeMask / 0.30, 1.3) * 2.2;
          x += Math.cos(h1 * Math.PI * 2) * scatter;
          y += Math.sin(h2 * Math.PI * 2) * scatter;
        }

        const swirl = 0.5 + 0.5 * Math.sin(cu * 11.5 - cv * 8.5 + Math.sin(cu * 3.8 + cv * 4.4) * 1.4);
        let radiusFactor = Math.pow(activeMask, 0.95) * (0.66 + 0.34 * swirl);
        let alphaFactor = Math.pow(activeMask, 0.85);
        let logoMaxAlpha = 0.60;

        if (logoRel) {
          const ldx = (x - logoRel.cx) / logoRel.rx;
          const ldy = (y - logoRel.cy) / logoRel.ry;
          const ld2 = ldx * ldx + ldy * ldy;
          if (ld2 < 1.35) {
            const kLogo = Math.max(0, 1 - Math.sqrt(ld2) / 1.16);
            const smoothK = kLogo * kLogo * (3 - 2 * kLogo);
            radiusFactor *= (1 - 0.30 * smoothK);
            alphaFactor *= (1 - 0.36 * smoothK);
            logoMaxAlpha = 0.60 - 0.16 * smoothK;
          }
        }

        const baseR = darkMode
          ? (0.28 + 0.92 * radiusFactor) * (isSmall ? 0.80 : 1)
          : (0.42 + 1.68 * radiusFactor) * (isSmall ? 0.84 : 1);
        const baseAlpha = isReserve ? 0 : (darkMode ? (0.08 + 0.44 * alphaFactor) : (0.06 + 0.36 * alphaFactor));
        const extAlpha = darkMode ? (0.07 + 0.36 * alphaFactor) : (0.05 + 0.28 * alphaFactor);
        const preTextFinalMask = preTextMask * stagePenalty * edgeRight * edgeBottom;
        const textBoost = isReserve ? 0 : Math.max(0, (Math.pow(preTextFinalMask, 0.85) - alphaFactor) * (darkMode ? 0.38 : 0.28));
        const colorIdx = Math.min(3, Math.floor((swirl * 0.45 + (1 - activeMask) * 0.30 + h1 * 0.25) * 3.6));

        nextDots.push({
          x,
          y,
          nx: cu,
          ny: cv,
          isReserve,
          rawMask: mask,
          baseR,
          baseAlpha,
          extAlpha,
          textBoost,
          maxAlpha: logoMaxAlpha,
          colorIdx,
          phase: cu * 4.8 + cv * 3.6 + h1 * 1.4,
          easeRate: 5.0 + 2.8 * (0.5 + 0.5 * Math.sin(cu * 4.5 + cv * 3.8 + h2 * Math.PI)),
          ox: 0,
          oy: 0,
          sScale: 0,
          sAlpha: 0
        });
      }
    }

    return nextDots;
  }

  let lastGeom = null;

  let cachedCanvasRect = null;

  function buildGrid() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;

    const pc = window.__perfController;
    const scale = pc ? pc.getParticleScale() : 1;
    dpr = pc ? pc.getDprCap() : Math.min(window.devicePixelRatio || 1, 1.35);
    width = w;
    height = h;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const isSmall = w < 440;
    const cRect = canvas.getBoundingClientRect();
    cachedCanvasRect = cRect;
    const logoEl = document.querySelector(".logo");
    const heroLeftEl = document.querySelector(".hero-left");
    const pillEl = document.querySelector(".hero-status-pill");
    const stageEl = document.querySelector(".hero-stage");
    let logoRel = null;
    let textSafeBox = null;
    let stageRel = null;

    if (logoEl && cRect.width) {
      const lRect = logoEl.getBoundingClientRect();
      logoRel = {
        cx: lRect.left - cRect.left + lRect.width * 0.5,
        cy: lRect.top - cRect.top + lRect.height * 0.5,
        rx: lRect.width * 0.65 + 20,
        ry: lRect.height * 0.85 + 16
      };
    }
    if (heroLeftEl && pillEl && cRect.width && !isSmall) {
      const pRect = pillEl.getBoundingClientRect();
      const hlRect = heroLeftEl.getBoundingClientRect();
      textSafeBox = {
        left: hlRect.left - cRect.left - 22,
        right: hlRect.right - cRect.left - 20,
        top: pRect.top - cRect.top - 24,
        pad: 60
      };
    } else if (pillEl && cRect.width && isSmall) {
      const pRect = pillEl.getBoundingClientRect();
      textSafeBox = {
        left: -40,
        right: w + 40,
        top: pRect.top - cRect.top - 10,
        pad: 40
      };
    }
    if (stageEl && cRect.width && !isSmall) {
      const sRect = stageEl.getBoundingClientRect();
      stageRel = {
        cx: sRect.left - cRect.left + sRect.width * 0.5,
        cy: sRect.top - cRect.top + sRect.height * 0.46,
        rx: sRect.width * 0.48,
        ry: sRect.height * 0.45
      };
    }

    const baseStep = isSmall ? 8.2 : 9.4;
    const stepMult = scale < 0.6 ? 1.32 : scale < 0.85 ? 1.15 : 1.0;
    const adjStepX = +(baseStep * stepMult).toFixed(2);
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    lastGeom = {
      w,
      h,
      stepX: adjStepX,
      stepY: adjStepX * 0.866,
      isSmall,
      marginPad: isDark ? 42 : 30,
      logoRel,
      textSafeBox,
      stageRel
    };

    cachedDots.light = null;
    cachedDots.dark = null;
    const activeKey = isDark ? "dark" : "light";
    cachedDots[activeKey] = buildGridForMode(isDark, { ...lastGeom, marginPad: isDark ? 42 : 30 });
    dots = cachedDots[activeKey];

    // Pre-warm the opposite theme's grid only when browser is completely idle & not scrolling
    if (idleCacheTimer) clearTimeout(idleCacheTimer);
    const warmOther = () => {
      const pc = window.__perfController;
      if (!lastGeom || window.__themeVtActive || (pc && pc.isScrolling)) return;
      const otherDark = !isDark;
      const otherKey = otherDark ? "dark" : "light";
      if (!cachedDots[otherKey]) {
        cachedDots[otherKey] = buildGridForMode(otherDark, { ...lastGeom, marginPad: otherDark ? 42 : 30 });
      }
    };
    if (typeof window.requestIdleCallback === "function") {
      idleCacheTimer = window.requestIdleCallback(warmOther, { timeout: 3000 });
    } else {
      idleCacheTimer = setTimeout(warmOther, 2200);
    }
  }

  function handlePointerMove(e) {
    if (!isHeroVisible || !width || !height) return;
    if (document.documentElement.getAttribute("data-theme") === "dark" && window.__heroDarkLampOn === false) {
      if (targetInside) targetInside = false;
      return;
    }
    const scrollY = (window.__perfController && window.__perfController.lastScrollY) || window.pageYOffset || 0;
    if (!cachedCanvasRect) cachedCanvasRect = canvas.getBoundingClientRect();
    const mx = e.clientX - cachedCanvasRect.left;
    const my = (e.clientY + scrollY) - cachedCanvasRect.top;
    const inside = mx >= -36 && mx <= width + 36 && my >= -28 && my <= height + 36;

    if (inside) {
      if (!targetInside) {
        smoothX = mx;
        smoothY = my;
        prevRawX = mx;
        prevRawY = my;
        curVx = 0;
        curVy = 0;
        spawnRipple(mx, my, 0.68);
        lastRippleSpawnTs = performance.now();
      } else {
        const dx = mx - prevRawX;
        const dy = my - prevRawY;
        const dist = Math.hypot(dx, dy);
        curVx = Math.max(-28, Math.min(28, curVx * 0.45 + dx * 0.55));
        curVy = Math.max(-28, Math.min(28, curVy * 0.45 + dy * 0.55));

        const now = performance.now();
        if (dist > 11 && now - lastRippleSpawnTs > 68) {
          spawnRipple(mx, my, Math.min(1.0, 0.42 + dist / 42));
          lastRippleSpawnTs = now;
        }
        prevRawX = mx;
        prevRawY = my;
      }
      targetX = mx;
      targetY = my;
      targetInside = true;
    } else if (targetInside) {
      targetInside = false;
    }
  }

  function clearPointer() {
    targetInside = false;
  }

  function drawHalftoneFrame(dt, advanceElapsed) {
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    const darkPower = isDark ? (typeof window.__heroDarkMotionPower === "number" ? window.__heroDarkMotionPower : 1) : 1;
    const effDt = dt * darkPower;
    if (advanceElapsed) elapsed += effDt;

    const energyRate = targetInside ? 7.8 : 3.6;
    hoverEnergy += ((targetInside && darkPower > 0.05 ? 1 : 0) - hoverEnergy) * (1 - Math.exp(-energyRate * dt));
    const ptrLerp = 1 - Math.exp(-13 * dt);
    smoothX += (targetX - smoothX) * ptrLerp;
    smoothY += (targetY - smoothY) * ptrLerp;
    const vDecay = Math.exp(-6.5 * dt);
    curVx *= vDecay;
    curVy *= vDecay;

    let hasActiveRipples = false;
    for (let r = 0; r < MAX_RIPPLES; r++) {
      const rip = ripples[r];
      if (!rip.active) continue;
      if (elapsed - rip.t0 >= RIPPLE_LIFE) {
        rip.active = false;
      } else {
        hasActiveRipples = true;
      }
    }

    ctx.clearRect(0, 0, width, height);

    const activePalette = isDark ? DARK_PALETTE : LIGHT_PALETTE;
    const modeDim = isDark ? (0.14 + 0.86 * darkPower) : 1;
    const elasticX = typeof window.__heroDotElasticX === "number" ? window.__heroDotElasticX : 0;
    const elasticY = typeof window.__heroDotElasticY === "number" ? window.__heroDotElasticY : 0;
    const stretchRight = Math.max(0, elasticX);
    const compressLeft = Math.max(0, -elasticX);
    const hasHover = hoverEnergy > 0.003;
    const rLimit = isDark ? CURSOR_RADIUS * 1.2 : CURSOR_RADIUS;
    const rLimitSq = rLimit * rLimit;

    for (let b = 0; b < BATCH_BUCKETS; b++) {
      batchTriples[b].length = 0;
    }

    for (let i = 0; i < dots.length; i++) {
      const dot = dots[i];
      if (dot.isReserve && stretchRight <= 0.005) continue;

      let w1, w2, w3, ambient, idleX, idleY;
      if (isDark) {
        w1 = Math.sin(dot.nx * 5.8 - dot.ny * 2.2 - elapsed * 0.98);
        w2 = Math.cos(dot.nx * 2.9 + dot.ny * 4.5 - elapsed * 0.72);
        w3 = Math.sin((dot.nx - dot.ny) * 3.8 + elapsed * 0.46);
        ambient = w1 * 0.50 + w2 * 0.32 + w3 * 0.18;

        idleX = dot.x + Math.sin(dot.nx * 4.2 - dot.ny * 2.1 - elapsed * 0.88 + dot.phase * 0.35) * 2.6;
        idleY = dot.y + Math.cos(dot.nx * 2.6 + dot.ny * 3.8 - elapsed * 0.76 + dot.phase * 0.35) * 3.2;
      } else {
        w1 = Math.sin(dot.nx * 4.8 + dot.ny * 3.2 - elapsed * 0.68);
        w2 = Math.cos(dot.nx * 2.6 - dot.ny * 4.1 + elapsed * 0.50);
        w3 = Math.sin((dot.nx + dot.ny) * 2.1 - elapsed * 0.36);
        ambient = w1 * 0.52 + w2 * 0.32 + w3 * 0.16;

        idleX = dot.x + Math.sin(dot.nx * 3.6 + dot.ny * 2.4 - elapsed * 0.62 + dot.phase) * 0.75;
        idleY = dot.y + Math.cos(dot.nx * 2.2 - dot.ny * 3.4 + elapsed * 0.54 + dot.phase) * 0.75;
      }

      // Elastic rubber-band stretch rightwards/downwards or shrink leftwards linked to hero-left drag
      let elasticRadiusScale = 1;
      let elasticAlphaMult = 1;
      let elasticRevealAlpha = 0;

      if (stretchRight > 0.003) {
        idleX += dot.nx * stretchRight * 185 + dot.ny * stretchRight * 52;
        idleY += dot.ny * (stretchRight * 116 + Math.max(0, elasticY) * 86) + dot.nx * stretchRight * 18;
        elasticRadiusScale = 1 + 0.16 * Math.min(1.2, stretchRight);
        if (dot.isReserve) {
          elasticRevealAlpha = dot.extAlpha * Math.min(1, stretchRight * 1.18);
        } else {
          elasticRevealAlpha = dot.textBoost * Math.min(1, stretchRight * 1.35);
        }
      } else if (compressLeft > 0.008) {
        idleX -= dot.nx * compressLeft * 108;
        idleY -= dot.ny * compressLeft * 78;
        elasticRadiusScale = Math.max(0.4, 1 - 0.48 * compressLeft);
        const radialReach = dot.nx * 0.78 + dot.ny * 0.78;
        const limitReach = 1.32 - compressLeft * 0.74;
        const cutRaw = Math.max(0, Math.min(1, (limitReach - radialReach) / 0.24));
        const cutSmooth = cutRaw * cutRaw * (3 - 2 * cutRaw);
        elasticAlphaMult = (1 - 0.52 * compressLeft) * cutSmooth;
        if (elasticAlphaMult <= 0.02) continue;
      }

      let txOff = 0;
      let tyOff = 0;
      let tScaleBoost = 0;
      let tAlphaBoost = 0;

      if (hasHover) {
        const dx = dot.x - smoothX;
        const dy = dot.y - smoothY;
        const d2 = dx * dx + dy * dy;
        if (d2 < rLimitSq && d2 > 0.01) {
          const dist = Math.sqrt(d2);
          const u = dist / rLimit;
          const falloff = Math.pow(0.5 * (1 + Math.cos(Math.PI * u)), 1.25);
          const ux = dx / dist;
          const uy = dy / dist;
          const coreRamp = Math.sin(Math.min(1, dist / 34) * Math.PI * 0.5);
          const localWave = Math.sin(dist * 0.08 - elapsed * 4.4);
          const crestBias = 0.5 + 0.5 * localWave;
          const influence = falloff * hoverEnergy;

          const push = influence * coreRamp * (2.4 + 1.3 * localWave);
          const waveLiftY = influence * (-1.6 - 1.4 * localWave);
          txOff += ux * push + curVx * influence * 0.09;
          tyOff += uy * push + waveLiftY + curVy * influence * 0.09;
          tScaleBoost += influence * (0.14 + 0.28 * crestBias);
          tAlphaBoost += influence * (0.09 + 0.14 * crestBias);
        }
      }

      if (hasActiveRipples) {
        for (let r = 0; r < MAX_RIPPLES; r++) {
          const rip = ripples[r];
          if (!rip.active) continue;
          const age = elapsed - rip.t0;
          const waveR = age * RIPPLE_SPEED;
          const dx = dot.x - rip.x;
          const dy = dot.y - rip.y;
          const rd = Math.hypot(dx, dy);
          const delta = rd - waveR;
          if (Math.abs(delta) < 105) {
            const band = Math.exp(-(delta * delta) / (2 * RIPPLE_BAND * RIPPLE_BAND));
            const fade = Math.pow(1 - age / RIPPLE_LIFE, 1.5);
            const env = band * rip.strength * fade;
            const waveCrest = Math.cos(delta * 0.08);
            if (rd > 0.1) {
              const ringRamp = Math.sin(Math.min(1, rd / 28) * Math.PI * 0.5);
              const lift = (1.8 * waveCrest + 0.9) * env * ringRamp;
              txOff += (dx / rd) * lift;
              tyOff += (dy / rd) * lift - 1.2 * env * (0.5 + 0.5 * waveCrest);
            }
            tScaleBoost += 0.24 * env * (0.45 + 0.55 * waveCrest);
            tAlphaBoost += 0.15 * env;
          }
        }
      }

      const k = 1 - Math.exp(-dot.easeRate * dt);
      dot.ox += (txOff - dot.ox) * k;
      dot.oy += (tyOff - dot.oy) * k;
      dot.sScale += (tScaleBoost - dot.sScale) * k;
      dot.sAlpha += (tAlphaBoost - dot.sAlpha) * k;

      const drawX = idleX + dot.ox;
      const drawY = idleY + dot.oy;
      const radius = Math.max(0.24, dot.baseR * (isDark ? 1.08 : 1) * elasticRadiusScale * (1 + 0.18 * ambient + dot.sScale));
      const lumSrc = (dot.baseAlpha * elasticAlphaMult + elasticRevealAlpha) * (0.88 + 0.16 * ambient) * (isDark ? 1.52 : 1) + dot.sAlpha * (isDark ? 1.35 : 1);
      const maxA = isDark ? Math.min(0.84, (dot.maxAlpha || 0.60) + 0.24) : (dot.maxAlpha || 0.60);
      const alpha = Math.min(maxA, lumSrc);
      if (alpha <= 0.018) continue;

      const bucket = Math.min(5, dot.colorIdx + (dot.sAlpha > 0.10 ? 2 : ambient > 0.20 ? 1 : 0));
      const aBand = Math.min(ALPHA_BANDS - 1, Math.max(0, Math.round((alpha / 0.85) * (ALPHA_BANDS - 1))));
      const tri = batchTriples[bucket * ALPHA_BANDS + aBand];
      tri.push(drawX, drawY, radius);
    }

    const pc = window.__perfController;
    const useRectFast = pc && (pc.tier !== "normal" || pc.isScrolling);
    const dotSizeBoost = pc && pc.tier === "lite" ? 1.24 : (pc && pc.tier === "balanced" ? 1.12 : 1);

    for (let c = 0; c < 6; c++) {
      ctx.fillStyle = activePalette[c];
      for (let ab = 0; ab < ALPHA_BANDS; ab++) {
        const tri = batchTriples[c * ALPHA_BANDS + ab];
        if (!tri.length) continue;
        ctx.globalAlpha = Math.max(0.02, (ab / (ALPHA_BANDS - 1)) * 0.85 * modeDim);
        ctx.beginPath();
        if (useRectFast) {
          for (let j = 0; j < tri.length; j += 3) {
            const r = tri[j + 2] * dotSizeBoost;
            ctx.rect(tri[j] - r, tri[j + 1] - r, r * 2, r * 2);
          }
        } else {
          for (let j = 0; j < tri.length; j += 3) {
            const x = tri[j];
            const y = tri[j + 1];
            const r = tri[j + 2];
            ctx.moveTo(x + r, y);
            ctx.arc(x, y, r, 0, PI2);
          }
        }
        ctx.fill();
      }
    }

    ctx.globalAlpha = 1;
  }

  let frameSkip = false;
  let dotDragTick = 0;
  function renderFrame(ts) {
    if (!isHeroVisible || !isTabVisible || window.__themeVtActive || window.__heroSplitMerged) {
      rafId = null;
      lastFrameTs = 0;
      return;
    }

    const pc = window.__perfController;
    const hasElasticDrag = Math.abs(window.__heroDotElasticX || 0) > 0.002 || Math.abs(window.__heroDotElasticY || 0) > 0.002;
    const isDraggingLamp = Boolean(window.__heroLampDragging);
    if (isDraggingLamp) {
      dotDragTick = (dotDragTick + 1) % 4;
      if (dotDragTick !== 0) {
        rafId = requestAnimationFrame(renderFrame);
        return;
      }
      frameSkip = false;
    } else {
      dotDragTick = 0;
      const throttleBg = pc && (pc.isScrolling || pc.tier === "lite") && !targetInside && !hasElasticDrag;
      if (throttleBg) {
        frameSkip = !frameSkip;
        if (frameSkip) {
          rafId = requestAnimationFrame(renderFrame);
          return;
        }
      } else {
        frameSkip = false;
      }
    }

    if (!lastFrameTs) lastFrameTs = ts;
    const dt = Math.min(0.065, Math.max(0.001, (ts - lastFrameTs) * 0.001));
    lastFrameTs = ts;

    drawHalftoneFrame(dt, true);

    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    const darkPower = isDark ? (typeof window.__heroDarkMotionPower === "number" ? window.__heroDarkMotionPower : 1) : 1;
    if (isDark && window.__heroDarkLampOn === false && darkPower <= 0.002 && hoverEnergy <= 0.003 && !hasElasticDrag) {
      rafId = null;
      lastFrameTs = 0;
      return;
    }
    rafId = requestAnimationFrame(renderFrame);
  }

  function startLoop() {
    if (!rafId && isHeroVisible && isTabVisible && !window.__themeVtActive && !window.__heroSplitMerged) {
      lastFrameTs = 0;
      rafId = requestAnimationFrame(renderFrame);
    }
  }

  buildGrid();
  startLoop();

  function debouncedResizeRebuild() {
    if (window.__themeVtActive) return;
    if (resizeTimer) clearTimeout(resizeTimer);
    resizeTimer = setTimeout(buildGrid, 140);
  }

  if ("ResizeObserver" in window) {
    const ro = new ResizeObserver(debouncedResizeRebuild);
    ro.observe(canvas);
  } else {
    window.addEventListener("resize", debouncedResizeRebuild, { passive: true });
  }

  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        isHeroVisible = entry.isIntersecting;
        if (isHeroVisible) {
          startLoop();
        } else {
          clearPointer();
        }
      });
    }, { threshold: 0.01 });
    io.observe(hero);
  }

  window.addEventListener("vedantThemeChanged", (e) => {
    const nextDark = !!(e && e.detail && e.detail.isDark);
    const nextKey = nextDark ? "dark" : "light";
    if (cachedDots[nextKey]) {
      dots = cachedDots[nextKey];
    } else if (lastGeom) {
      cachedDots[nextKey] = buildGridForMode(nextDark, { ...lastGeom, marginPad: nextDark ? 42 : 30 });
      dots = cachedDots[nextKey];
    }
    drawHalftoneFrame(0.016, false);
  });

  window.addEventListener("vedantThemeSettled", () => {
    startLoop();
  });

  window.addEventListener("vedantLampChanged", () => {
    startLoop();
  });

  window.addEventListener("vedantHeroElasticWake", () => {
    startLoop();
  });

  window.addEventListener("vedantHeroSplitExpose", () => {
    startLoop();
  });

  window.addEventListener("mousemove", handlePointerMove, { passive: true });
  document.addEventListener("mouseleave", clearPointer);
  window.addEventListener("blur", clearPointer);
  document.addEventListener("visibilitychange", () => {
    isTabVisible = !document.hidden;
    if (isTabVisible) {
      startLoop();
    }
  });
}

function initHeroStatsCounting() {
  const row = document.querySelector(".hero-stats-row");
  if (!row) return;
  const nums = Array.from(row.querySelectorAll(".stat-number"));
  if (!nums.length) return;

  const items = nums.map((el, idx) => {
    const raw = (el.textContent || "").trim();
    const match = raw.match(/^(\d+)(.*)$/);
    const target = match ? parseInt(match[1], 10) : 0;
    const suffix = match ? match[2] : "";
    const mid = target >= 100
      ? Math.round(target * 0.76)
      : target >= 10
        ? Math.floor(target * 0.5)
        : Math.max(1, target - 1);
    const fastMs = target >= 100 ? 720 : target <= 3 ? 340 : 440;
    const slowMs = target >= 100 ? 2050 : target <= 3 ? 1350 : 2100;

    el.dataset.targetVal = String(target);
    el.dataset.suffixVal = suffix;
    el.textContent = "0" + suffix;

    return {
      el,
      target,
      suffix,
      mid,
      fastMs,
      slowMs,
      totalMs: fastMs + slowMs,
      delayMs: idx * 110
    };
  });

  function playDropShake(el) {
    const duration = 740;
    const start = performance.now();

    function stepDrop(now) {
      const u = Math.min(1, (now - start) / duration);
      let y = 0;
      let x = 0;
      let rot = 0;
      let sx = 1;
      let sy = 1;

      if (u < 0.18) {
        // Lift & drop onto baseline
        const p = u / 0.18;
        y = -11 * (1 - p * p);
        const lift = 1 - p;
        sx = 1 + 0.06 * lift;
        sy = 1 + 0.10 * lift;
      } else {
        // Smooth elastic squash, bounce, and settle shake
        const s = (u - 0.18) / 0.82;
        const decay = Math.exp(-4.8 * s);
        const impactSquash = Math.exp(-15 * s);
        y = -Math.abs(Math.sin(s * Math.PI * 2.5)) * 5.2 * decay;
        x = Math.sin(s * Math.PI * 6.0) * 4.2 * decay;
        rot = Math.sin(s * Math.PI * 5.0) * 5.0 * decay;
        sx = 1 + 0.10 * impactSquash;
        sy = 1 - 0.11 * impactSquash;
      }

      el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;

      if (u < 1) {
        requestAnimationFrame(stepDrop);
      } else {
        el.style.transform = "";
      }
    }

    requestAnimationFrame(stepDrop);
  }

  function runSingleStat(cfg) {
    setTimeout(() => {
      const start = performance.now();
      let lastShown = -1;

      function tick(now) {
        const elapsed = now - start;
        if (elapsed >= cfg.totalMs) {
          cfg.el.textContent = cfg.target + cfg.suffix;
          cfg.el.dataset.statLanded = "true";
          playDropShake(cfg.el);
          return;
        }

        let rawVal;
        if (elapsed <= cfg.fastMs) {
          const p1 = elapsed / cfg.fastMs;
          rawVal = cfg.mid * Math.sin(p1 * Math.PI * 0.5);
        } else {
          const p2 = (elapsed - cfg.fastMs) / cfg.slowMs;
          // Smooth progressive deceleration toward final number (~0.3s -> 0.7s final tick)
          const easeSlow = 1 - Math.pow(1 - p2, 1.50);
          rawVal = cfg.mid + (cfg.target - cfg.mid) * easeSlow;
        }

        const displayVal = Math.min(cfg.target - 1, Math.floor(rawVal));
        if (displayVal !== lastShown) {
          cfg.el.textContent = displayVal + cfg.suffix;
          lastShown = displayVal;
        }

        requestAnimationFrame(tick);
      }

      requestAnimationFrame(tick);
    }, cfg.delayMs);
  }

  let hasTriggered = false;
  let rowVisible = true;
  let pollTimerId = null;
  const heroEl = document.querySelector(".hero-section");
  const pre = document.getElementById("preloader");

  if ("IntersectionObserver" in window) {
    new IntersectionObserver((entries) => {
      rowVisible = entries.some((e) => e.isIntersecting);
      if (rowVisible && !hasTriggered) scheduleCheck(80);
    }, { threshold: 0.05 }).observe(row);
  }

  function tryTrigger() {
    if (hasTriggered) return true;
    const preDone = window.__preloaderDone || !pre || pre.classList.contains("loaded") || pre.classList.contains("hidden");
    const entranceActive = !heroEl || heroEl.classList.contains("hero-cinematic-active");
    if (!preDone || !entranceActive || !rowVisible) return false;
    hasTriggered = true;
    if (pollTimerId) { clearTimeout(pollTimerId); pollTimerId = null; }
    items.forEach(runSingleStat);
    return true;
  }

  const startCheckAt = performance.now();
  function scheduleCheck(delay = 280) {
    if (hasTriggered || pollTimerId) return;
    if (performance.now() - startCheckAt > 8000) return;
    pollTimerId = setTimeout(() => {
      pollTimerId = null;
      if (!tryTrigger()) {
        scheduleCheck(280);
      }
    }, delay);
  }

  if (!tryTrigger()) {
    window.addEventListener("vedantPreloaderDone", () => scheduleCheck(420), { once: true });
    scheduleCheck(420);
  }
}

function initThemeToggle() {
  const btn = document.getElementById("themeToggleBtn");
  if (!btn || btn.dataset.themeBound === "1") return;
  btn.dataset.themeBound = "1";
  const root = document.documentElement;
  const thumb = btn.querySelector(".theme-toggle-thumb");
  const wrap = document.getElementById("themeToggleWrap");
  const nudge = document.getElementById("darkModeNudge");
  let isTransitioning = false;
  let nudgeTimer = null;

  function syncNudge(isDark) {
    if (!nudge || !wrap) return;
    if (nudgeTimer) {
      clearTimeout(nudgeTimer);
      nudgeTimer = null;
    }
    const y = window.pageYOffset || document.documentElement.scrollTop || 0;
    if (isDark || y > 120) {
      nudge.classList.remove("nudge-visible");
      wrap.classList.remove("nudge-active");
    } else {
      nudgeTimer = setTimeout(() => {
        const curY = window.pageYOffset || document.documentElement.scrollTop || 0;
        if (root.getAttribute("data-theme") !== "dark" && curY <= 120) {
          nudge.classList.add("nudge-visible");
          wrap.classList.add("nudge-active");
        }
      }, 420);
    }
  }

  let lastNudgeScrollHidden = false;
  window.addEventListener("scroll", () => {
    if (!nudge || !wrap || root.getAttribute("data-theme") === "dark") return;
    const y = window.pageYOffset || document.documentElement.scrollTop || 0;
    const shouldHide = y > 120;
    if (shouldHide !== lastNudgeScrollHidden) {
      lastNudgeScrollHidden = shouldHide;
      if (shouldHide) {
        nudge.classList.remove("nudge-visible");
        wrap.classList.remove("nudge-active");
      } else {
        nudge.classList.add("nudge-visible");
        wrap.classList.add("nudge-active");
      }
    }
  }, { passive: true });

  function applyThemeState(isDark) {
    if (isDark) {
      root.setAttribute("data-theme", "dark");
      root.style.backgroundColor = "#000000";
    } else {
      root.removeAttribute("data-theme");
      root.style.removeProperty("background-color");
    }
    btn.setAttribute("aria-pressed", isDark ? "true" : "false");
    btn.setAttribute("aria-label", isDark ? "Switch to Light Mode" : "Switch to Dark Mode");
    syncNudge(isDark);
    try {
      localStorage.setItem("vedant-theme", isDark ? "dark" : "light");
    } catch (e) { }
    window.dispatchEvent(new CustomEvent("vedantThemeChanged", { detail: { isDark } }));
  }

  // Sync UI state with early-loaded attribute
  applyThemeState(root.getAttribute("data-theme") === "dark");

  if (nudge) {
    nudge.addEventListener("click", () => btn.click());
  }

  btn.addEventListener("click", (e) => {
    if (isTransitioning) return;
    const nextDark = root.getAttribute("data-theme") !== "dark";

    const rect = btn.getBoundingClientRect();
    const cx = e && e.clientX ? e.clientX : rect.left + rect.width / 2;
    const cy = e && e.clientY ? e.clientY : rect.top + rect.height / 2;
    const endRadius = Math.hypot(
      Math.max(cx, window.innerWidth - cx),
      Math.max(cy, window.innerHeight - cy)
    );

    if (thumb && typeof thumb.animate === "function") {
      const fromX = nextDark ? "0px" : "28px";
      const toX = nextDark ? "28px" : "0px";
      thumb.animate(
        [{ transform: `translateX(${fromX})` }, { transform: `translateX(${toX})` }],
        { duration: 360, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
      );
    }

    if (typeof document.startViewTransition === "function") {
      isTransitioning = true;
      window.__themeVtActive = true;
      root.classList.add("vt-active");

      const transition = document.startViewTransition(() => {
        applyThemeState(nextDark);
      });

      transition.ready
        .then(() => {
          document.documentElement.animate(
            {
              clipPath: [
                `circle(0px at ${cx.toFixed(1)}px ${cy.toFixed(1)}px)`,
                `circle(${endRadius.toFixed(1)}px at ${cx.toFixed(1)}px ${cy.toFixed(1)}px)`
              ]
            },
            {
              duration: 500,
              easing: "cubic-bezier(0.22, 1, 0.36, 1)",
              pseudoElement: "::view-transition-new(root)"
            }
          );
        })
        .catch(() => { })
        .finally(() => {
          transition.finished.finally(() => {
            root.classList.remove("vt-active");
            window.__themeVtActive = false;
            isTransitioning = false;
            requestAnimationFrame(() => {
              window.dispatchEvent(new CustomEvent("vedantThemeSettled", { detail: { isDark: nextDark } }));
            });
          });
        });
    } else {
      isTransitioning = true;
      root.classList.add("theme-transitioning");
      applyThemeState(nextDark);
      setTimeout(() => {
        root.classList.remove("theme-transitioning");
        isTransitioning = false;
        window.dispatchEvent(new CustomEvent("vedantThemeSettled", { detail: { isDark: nextDark } }));
      }, 450);
    }
  });
}

function initHeroRisingBg() {
  const canvas = document.getElementById("heroRisingBgCanvas");
  const hero = document.getElementById("home");
  if (!canvas || !hero) return;
  const ctx = canvas.getContext("2d", { alpha: true });
  if (!ctx) return;

  // Pre-rendered soft glow sprites for 60fps zero-blur-cost bokeh & starlight halos
  function createGlowSprite(innerRgba, midRgba, outerRgba) {
    const s = document.createElement("canvas");
    s.width = 64;
    s.height = 64;
    const sCtx = s.getContext("2d");
    const g = sCtx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, innerRgba);
    g.addColorStop(0.35, midRgba);
    g.addColorStop(0.75, outerRgba);
    g.addColorStop(1, "rgba(0,0,0,0)");
    sCtx.fillStyle = g;
    sCtx.fillRect(0, 0, 64, 64);
    return s;
  }

  const darkGlowSprite = createGlowSprite(
    "rgba(255, 255, 255, 0.9)",
    "rgba(228, 228, 231, 0.35)",
    "rgba(161, 161, 170, 0.08)"
  );
  const lightGlowSprite = createGlowSprite(
    "rgba(147, 197, 253, 0.65)",
    "rgba(167, 139, 250, 0.25)",
    "rgba(191, 219, 254, 0.06)"
  );

  // Pre-rendered vertical streak sprites (zero createLinearGradient allocations per frame)
  function createStreakSprite(topRgba, midRgba) {
    const s = document.createElement("canvas");
    s.width = 4;
    s.height = 128;
    const sCtx = s.getContext("2d");
    const g = sCtx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, topRgba);
    g.addColorStop(0.38, midRgba);
    g.addColorStop(1, "rgba(0,0,0,0)");
    sCtx.fillStyle = g;
    sCtx.fillRect(0, 0, 4, 128);
    return s;
  }

  const darkStreakSprite = createStreakSprite("rgba(255, 255, 255, 1)", "rgba(228, 228, 231, 0.45)");
  const lightStreakSprite = createStreakSprite("rgba(96, 165, 250, 1)", "rgba(167, 139, 250, 0.4)");

  const DARK_MOTES = ["#ffffff", "#f4f4f5", "#e4e4e7", "#d4d4d8"];
  const LIGHT_MOTES = ["#93c5fd", "#a5b4fc", "#c4b5fd", "#7dd3fc"];

  let w = 0;
  let h = 0;
  let dpr = 1;
  let orbs = [];
  let streaks = [];
  let motes = [];
  let rafId = null;
  let lastTs = 0;
  let elapsed = 0;
  let isVisible = true;
  let isTabVisible = !document.hidden;

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  let mistGradCache = null;

  function buildParticles() {
    const cw = canvas.clientWidth;
    const ch = canvas.clientHeight;
    if (!cw || !ch) return;

    const pc = window.__perfController;
    const pScale = pc ? pc.getParticleScale() : 1;
    dpr = pc ? pc.getDprCap() : Math.min(window.devicePixelRatio || 1, 1.35);
    w = cw;
    h = ch;
    canvas.width = Math.round(cw * dpr);
    canvas.height = Math.round(ch * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const g = ctx.createLinearGradient(0, h, 0, h * 0.68);
    g.addColorStop(0, "rgba(255, 255, 255, 0.042)");
    g.addColorStop(0.55, "rgba(255, 255, 255, 0.012)");
    g.addColorStop(1, "rgba(0, 0, 0, 0)");
    mistGradCache = g;

    const isMobile = cw < 640;
    const orbCount = Math.max(5, Math.round((isMobile ? 8 : 16) * pScale));
    const streakCount = Math.max(6, Math.round((isMobile ? 9 : 20) * pScale));
    const moteCount = Math.max(16, Math.round((isMobile ? 26 : 58) * pScale));

    orbs = Array.from({ length: orbCount }, () => ({
      x: rand(0, w),
      y: rand(-40, h + 40),
      r: rand(isMobile ? 18 : 24, isMobile ? 42 : 64),
      vy: rand(16, 36),
      amp: rand(8, 24),
      freq: rand(0.35, 0.8),
      phase: rand(0, Math.PI * 2),
      alpha: rand(0.055, 0.13)
    }));

    streaks = Array.from({ length: streakCount }, () => ({
      x: rand(0, w),
      y: rand(-80, h + 80),
      len: rand(44, 118),
      width: rand(1.0, 1.85),
      vy: rand(42, 92),
      amp: rand(3, 9),
      freq: rand(0.5, 1.1),
      phase: rand(0, Math.PI * 2),
      alpha: rand(0.14, 0.38)
    }));

    motes = Array.from({ length: moteCount }, () => ({
      x: rand(0, w),
      y: rand(-20, h + 20),
      r: rand(0.85, 2.35),
      vy: rand(22, 64),
      amp: rand(6, 18),
      freq: rand(0.6, 1.45),
      phase: rand(0, Math.PI * 2),
      twinkleRate: rand(1.4, 3.0),
      baseAlpha: rand(0.24, 0.72),
      colorIdx: Math.floor(Math.random() * 4)
    }));
  }

  function edgeEnvelope(y, padBottom, padTop) {
    const enter = Math.min(1, Math.max(0, (h + padBottom - y) / Math.max(40, h * 0.16)));
    const exit = Math.min(1, Math.max(0, (y + padTop) / Math.max(40, h * 0.16)));
    const s1 = enter * enter * (3 - 2 * enter);
    const s2 = exit * exit * (3 - 2 * exit);
    return s1 * s2;
  }

  let risingSkip = false;
  let risingDragTick = 0;
  function drawFrame(ts) {
    rafId = null;
    if (!isVisible || !isTabVisible || !w || !h || window.__themeVtActive || (window.__heroSplitMerged && !window.__themeSnapOnce)) {
      lastTs = 0;
      return;
    }

    const pc = window.__perfController;
    if (!window.__themeSnapOnce && window.__heroLampDragging) {
      risingDragTick = (risingDragTick + 1) % 4;
      if (risingDragTick !== 2) {
        rafId = requestAnimationFrame(drawFrame);
        return;
      }
      risingSkip = false;
    } else {
      risingDragTick = 0;
      if (!window.__themeSnapOnce && pc && (pc.isScrolling || pc.tier === "lite")) {
        risingSkip = !risingSkip;
        if (risingSkip) {
          rafId = requestAnimationFrame(drawFrame);
          return;
        }
      } else {
        risingSkip = false;
      }
    }

    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.065, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    const darkPower = isDark ? (typeof window.__heroDarkMotionPower === "number" ? window.__heroDarkMotionPower : 1) : 1;
    const effDt = dt * darkPower;
    if (!window.__themeSnapOnce) elapsed += effDt;

    const glowSprite = isDark ? darkGlowSprite : lightGlowSprite;
    const streakSprite = isDark ? darkStreakSprite : lightStreakSprite;
    const palette = isDark ? DARK_MOTES : LIGHT_MOTES;
    const modeOpacityScale = isDark ? darkPower : 0.42;

    ctx.clearRect(0, 0, w, h);

    // Subtle rising horizon mist near bottom edge in Dark Mode (cached LinearGradient)
    if (isDark && darkPower > 0.004 && mistGradCache) {
      ctx.globalAlpha = darkPower;
      ctx.fillStyle = mistGradCache;
      ctx.fillRect(0, h * 0.68, w, h * 0.32);
      ctx.globalAlpha = 1;
    }

    // Layer 1: Ethereal bokeh orbs rising gently bottom-to-top
    for (let i = 0; i < orbs.length; i++) {
      const o = orbs[i];
      o.y -= o.vy * effDt;
      if (o.y < -o.r - 20) {
        o.y = h + o.r + 20;
        o.x = rand(0, w);
      }
      const x = o.x + Math.sin(elapsed * o.freq + o.phase) * o.amp;
      const env = edgeEnvelope(o.y, o.r, o.r);
      const a = o.alpha * env * modeOpacityScale;
      if (a <= 0.004) continue;
      ctx.globalAlpha = a;
      ctx.drawImage(glowSprite, x - o.r, o.y - o.r, o.r * 2, o.r * 2);
    }

    // Layer 2: Silky ascending light wisps rising smoothly from bottom to top (cached sprite)
    for (let i = 0; i < streaks.length; i++) {
      const s = streaks[i];
      if (!window.__themeSnapOnce) {
        s.y -= s.vy * effDt;
        if (s.y < -s.len - 20) {
          s.y = h + 20;
          s.x = rand(0, w);
        }
      }
      const x = s.x + Math.sin(elapsed * s.freq + s.phase) * s.amp;
      const env = edgeEnvelope(s.y, 20, s.len);
      const a = s.alpha * env * modeOpacityScale;
      if (a <= 0.008) continue;

      ctx.globalAlpha = a;
      ctx.drawImage(streakSprite, x - s.width * 0.5, s.y, s.width, s.len);
    }

    // Layer 3: Ascending starlight motes with gentle twinkle & edge envelopes
    for (let i = 0; i < motes.length; i++) {
      const m = motes[i];
      m.y -= m.vy * effDt;
      if (m.y < -18) {
        m.y = h + 18;
        m.x = rand(0, w);
      }
      const x = m.x + Math.sin(elapsed * m.freq + m.phase) * m.amp;
      const env = edgeEnvelope(m.y, 18, 18);
      const twinkle = 0.68 + 0.32 * Math.sin(elapsed * m.twinkleRate + m.phase);
      const a = m.baseAlpha * env * twinkle * modeOpacityScale;
      if (a <= 0.01) continue;

      if (m.r > 1.55) {
        const haloR = m.r * 5.2;
        ctx.globalAlpha = a * 0.42;
        ctx.drawImage(glowSprite, x - haloR, m.y - haloR, haloR * 2, haloR * 2);
      }

      ctx.globalAlpha = a;
      ctx.fillStyle = palette[m.colorIdx];
      ctx.beginPath();
      ctx.arc(x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalAlpha = 1;
    if (!window.__themeSnapOnce && !window.__themeVtActive) {
      if (isDark && window.__heroDarkLampOn === false && darkPower <= 0.002) {
        rafId = null;
        lastTs = 0;
        return;
      }
      rafId = requestAnimationFrame(drawFrame);
    }
  }

  function start() {
    if (!rafId && isVisible && isTabVisible && !window.__themeVtActive && !window.__heroSplitMerged) {
      lastTs = 0;
      rafId = requestAnimationFrame(drawFrame);
    }
  }

  buildParticles();
  start();

  let risingResizeTimer = null;
  function debouncedRisingRebuild() {
    if (window.__themeVtActive) return;
    if (risingResizeTimer) clearTimeout(risingResizeTimer);
    risingResizeTimer = setTimeout(buildParticles, 140);
  }

  if ("ResizeObserver" in window) {
    new ResizeObserver(debouncedRisingRebuild).observe(canvas);
  } else {
    window.addEventListener("resize", debouncedRisingRebuild, { passive: true });
  }

  window.addEventListener("vedantThemeChanged", () => {
    const prevVt = window.__themeVtActive;
    window.__themeVtActive = false;
    window.__themeSnapOnce = true;
    drawFrame(lastTs || performance.now());
    window.__themeSnapOnce = false;
    window.__themeVtActive = prevVt;
  });

  window.addEventListener("vedantThemeSettled", () => {
    start();
  });

  window.addEventListener("vedantLampChanged", () => {
    start();
  });

  window.addEventListener("vedantHeroSplitExpose", () => {
    start();
  });

  if ("IntersectionObserver" in window) {
    new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        isVisible = entry.isIntersecting;
        if (isVisible) start();
      });
    }, { threshold: 0.01 }).observe(hero);
  }

  document.addEventListener("visibilitychange", () => {
    isTabVisible = !document.hidden;
    if (isTabVisible) start();
  });
}

function initHeroStageSmoothMotion() {
  const heroSection = document.getElementById("home") || document.querySelector(".hero-section");
  const heroStage = document.querySelector(".hero-stage");
  if (!heroSection || !heroStage) return;

  const cardSpecs = [
    { sel: ".card-code", ampX: 2.8, ampY: 6.4, speedX: 0.61, speedY: 0.91, phase: 0.15, depth: 8.5, scrollSpeed: 0.018, hoverLift: -5, hoverScale: 1.026 },
    { sel: ".card-rocket", ampX: 3.4, ampY: 7.4, speedX: 0.67, speedY: 1.03, phase: 1.32, depth: 10.5, scrollSpeed: 0.028, hoverLift: -6, hoverScale: 1.032 },
    { sel: ".card-performance", ampX: 3.6, ampY: 6.8, speedX: 0.72, speedY: 0.89, phase: 2.54, depth: 9.5, scrollSpeed: -0.026, hoverLift: -6, hoverScale: 1.032 },
    { sel: ".card-ideas", ampX: 3.4, ampY: 7.6, speedX: 0.64, speedY: 0.97, phase: 3.71, depth: 11.0, scrollSpeed: 0.024, hoverLift: -6, hoverScale: 1.032 },
    { sel: ".card-deploy", ampX: 3.1, ampY: 7.2, speedX: 0.69, speedY: 1.07, phase: 4.86, depth: 9.0, scrollSpeed: -0.022, hoverLift: -6, hoverScale: 1.032 }
  ];

  const items = [];
  for (let i = 0; i < cardSpecs.length; i++) {
    const spec = cardSpecs[i];
    const el = heroStage.querySelector(spec.sel);
    if (!el) continue;
    const item = {
      el,
      isCard: true,
      ampX: spec.ampX,
      ampY: spec.ampY,
      speedX: spec.speedX,
      speedY: spec.speedY,
      phase: spec.phase,
      depth: spec.depth,
      scrollSpeed: spec.scrollSpeed,
      hoverLift: spec.hoverLift,
      hoverScale: spec.hoverScale,
      hovered: false,
      hoverMix: 0,
      lastTx: "",
      lastScale: ""
    };
    el.addEventListener("mouseenter", () => { item.hovered = true; startLoop(); });
    el.addEventListener("mouseleave", () => { item.hovered = false; startLoop(); });
    items.push(item);
  }

  const doodleEl = heroStage.querySelector(".hero-doodle-note");
  const doodleDashPath = doodleEl ? doodleEl.querySelector(".doodle-arrow path:first-child") : null;
  let doodleItem = null;
  if (doodleEl) {
    doodleItem = {
      el: doodleEl,
      ampX: 2.4,
      ampY: 5.4,
      speedX: 0.63,
      speedY: 0.94,
      phase: 0.85,
      depth: 7.5,
      scrollSpeed: 0.015,
      lastTx: "",
      lastRot: ""
    };
  }

  const techArcEl = document.getElementById("heroTechArc") || heroStage.querySelector(".hero-tech-arc");
  const techTrackEl = document.getElementById("heroTechTrack") || heroStage.querySelector(".hero-tech-track");
  const origOrbEls = Array.from((techTrackEl || heroStage).querySelectorAll(".tech-orb:not(.tech-orb-clone)"));
  const origOrbCount = origOrbEls.length;
  let allOrbEls = origOrbEls;

  if (techTrackEl && origOrbCount > 0 && !techTrackEl.querySelector(".tech-orb-clone")) {
    // Repeat 3 identical sets after the centered original set for wrap-free right-to-left flow
    for (let s = 0; s < 3; s++) {
      for (let k = 0; k < origOrbCount; k++) {
        const clone = origOrbEls[k].cloneNode(true);
        clone.classList.add("tech-orb-clone");
        clone.setAttribute("aria-hidden", "true");
        clone.removeAttribute("id");
        techTrackEl.appendChild(clone);
      }
    }
    allOrbEls = Array.from(techTrackEl.querySelectorAll(".tech-orb"));
  }

  const orbItems = allOrbEls.map((el, idx) => {
    const origIdx = origOrbCount > 0 ? (idx % origOrbCount) : idx;
    const orb = {
      el,
      ampX: 0,
      ampY: 5.2,
      speedY: 1.32,
      phase: origIdx * 0.72,
      depth: 4.5,
      hoverLift: -6.5,
      hoverScale: 1.15,
      hovered: false,
      hoverMix: 0,
      lastTx: "",
      lastScale: ""
    };
    el.addEventListener("mouseenter", () => { orb.hovered = true; startLoop(); });
    el.addEventListener("mouseleave", () => { orb.hovered = false; startLoop(); });
    return orb;
  });

  let techSetWidth = 0;
  let techCenterLeft = 0;
  let techScrollPx = 0;
  let techHoverSpeed = 1;
  let techArcHovered = false;
  let lastTechTrackX = null;

  function measureTechTrack() {
    if (!techArcEl || !techTrackEl || !origOrbCount) return;
    const first0 = allOrbEls[0];
    const last0 = allOrbEls[origOrbCount - 1];
    const first1 = allOrbEls[origOrbCount];
    if (!first0 || !last0 || !first1) return;
    const spanFive = (last0.offsetLeft + last0.offsetWidth) - first0.offsetLeft;
    const stride = first1.offsetLeft - first0.offsetLeft;
    if (stride > 20) {
      const prevStride = techSetWidth;
      techSetWidth = stride;
      if (prevStride > 20 && prevStride !== stride && techScrollPx > 0) {
        techScrollPx *= stride / prevStride;
      }
    }
    techCenterLeft = Math.max(0, (techArcEl.clientWidth - spanFive) * 0.5);
    const applyX = Math.round((techCenterLeft - techScrollPx) * 100) / 100;
    techTrackEl.style.transform = `translate3d(${applyX.toFixed(2)}px, 0, 0)`;
    lastTechTrackX = applyX;
  }

  if (techArcEl) {
    techArcEl.addEventListener("mouseenter", () => { techArcHovered = true; startLoop(); });
    techArcEl.addEventListener("mouseleave", () => { techArcHovered = false; startLoop(); });
  }
  measureTechTrack();
  if (techArcEl && "ResizeObserver" in window) {
    const techRo = new ResizeObserver(measureTechTrack);
    techRo.observe(techArcEl);
  }
  window.addEventListener("resize", measureTechTrack, { passive: true });

  const auraEl = heroStage.querySelector(".hero-aura-blob");
  const personWrapEl = heroStage.querySelector(".hero-person-wrap");
  const tiltSparkFront = document.getElementById("heroTiltSparkFront");
  const tiltSparkBack = document.getElementById("heroTiltSparkBack");
  const tiltFrontBloom = heroStage.querySelector(".hero-tilt-arc-front-bloom");
  const tiltFrontGlow = heroStage.querySelector(".hero-tilt-arc-front-glow");
  const orbitSweepEl = document.getElementById("heroOrbitAmbientSweep");
  const orbitParticle1 = document.getElementById("heroOrbitParticle1");
  const orbitParticle2 = document.getElementById("heroOrbitParticle2");
  const orbitHaloEl = heroStage.querySelector(".hero-circle-rim-halo");
  const orbitBaseEl = heroStage.querySelector(".hero-orbit-base");
  const liveDotEl = heroStage.querySelector(".card-live-dot");

  // Studio Floor Lamp, Flexible Articulated Arm, Drag Physics, Volumetric Beam & Podium State
  const lampSystemEl = document.getElementById("heroLampSystem");
  const lampSvgEl = heroStage.querySelector(".hero-lamp-fixture-svg") || heroStage.querySelector(".hero-lamp-svg");
  const lampToggleBtn = document.getElementById("heroLampToggleBtn");
  const lampToggleLabel = document.getElementById("heroLampToggleLabel");
  const lampHandCue = document.getElementById("heroLampHandCue");
  const lampHeadHitbox = document.getElementById("heroLampHeadHitbox");
  const lampPullCord = document.getElementById("heroLampPullCord");
  const lampArmPath = document.getElementById("heroLampArmPath");
  const lampArmHighlight = document.getElementById("heroLampArmHighlight");
  const lampBeamGroup = document.getElementById("heroLampBeamGroup");
  const lampBeamPivot = document.getElementById("heroLampBeamPivot");
  const lampConeScaler = document.getElementById("heroLampConeScaler");
  const lampBulbMouth = document.getElementById("heroLampBulbMouth");
  const lampAmbientHalo = document.getElementById("heroLampAmbientHalo");
  const lampFeatherPoly = document.getElementById("heroLampFeatherPoly");
  const lampBeamOuterPoly = document.getElementById("heroLampBeamOuterPoly");
  const lampBeamCorePoly = document.getElementById("heroLampBeamCorePoly");
  const lampBeamOuterGrad = document.getElementById("lampBeamOuterGrad");
  const lampBeamCoreGrad = document.getElementById("lampBeamCoreGrad");
  const lampBeamSideFadeMask = document.getElementById("lampBeamSideFadeMask");
  const lampShaft1 = document.getElementById("heroLampShaft1") || heroStage.querySelector(".hero-lamp-shaft-1");
  const lampShaft2 = document.getElementById("heroLampShaft2") || heroStage.querySelector(".hero-lamp-shaft-2");
  const lampMotesLayer = document.getElementById("heroLampMotesLayer");
  const podiumGlowLayer = document.getElementById("heroPodiumGlowLayer");
  const podiumTopSpotGrad = document.getElementById("podiumTopSpotlightGrad");
  const personWarmRim = document.getElementById("heroPersonWarmRim");

  let lampIsOn = false;
  let targetLamp = 0;
  let lampIntensity = 0;
  let animPower = 0;
  let animFrom = 0;
  let animStartTs = performance.now();
  let animDuration = 1550;
  let lastBeamApplied = -1;

  // Flexible Boom Lamp Kinematics (Crisp White Studio Overhead Spot (414, 38))
  const DEFAULT_LAMP_X = 414;
  const DEFAULT_LAMP_Y = 38;
  let targetLampX = DEFAULT_LAMP_X;
  let targetLampY = DEFAULT_LAMP_Y;
  let curLampX = DEFAULT_LAMP_X;
  let curLampY = DEFAULT_LAMP_Y;
  let curLampRot = 21.5;
  let lampVelX = 0;
  let swingTilt = 0;
  let cordPullTarget = 0;
  let cordPullCur = 0;
  let isDraggingLamp = false;
  let dragPointerId = null;
  let dragOffsetX = 0;
  let dragOffsetY = 0;
  let downClientX = 0;
  let downClientY = 0;
  let dragMovedDistance = 0;
  let lastGeomKey = "";
  let lastBeamScaleStr = "";
  let lastSpotCx = 50;
  let cachedInvCtm = null;
  let moteFrameTick = 0;
  let lastOrbitHaloOp = "";
  let lastOrbitBaseOp = "";
  let cachedStageRect = null;

  // Build 16 pure white floating dust motes strictly inside the local spotlight cone
  const lampMotes = [];
  if (lampMotesLayer) {
    const svgNs = "http://www.w3.org/2000/svg";
    for (let i = 0; i < 16; i++) {
      const t = 0.14 + (i / 15) * 0.78;
      const u = ((i * 0.6180339887) % 1) * 1.46 - 0.73;
      const cxBase = u * (16 + 114 * t);
      const cyBase = 24 + 480 * t;
      const r = 0.9 + (i % 4) * 0.38;
      const circle = document.createElementNS(svgNs, "circle");
      circle.setAttribute("cx", cxBase.toFixed(1));
      circle.setAttribute("cy", cyBase.toFixed(1));
      circle.setAttribute("r", r.toFixed(2));
      circle.setAttribute("fill", i % 2 === 0 ? "#ffffff" : "#e4e4e7");
      circle.setAttribute("fill-opacity", "0");
      lampMotesLayer.appendChild(circle);
      lampMotes.push({
        el: circle,
        t,
        u,
        cxBase,
        cyBase,
        r,
        speed: 7 + (i % 5) * 2.2,
        drift: 4.5 + (i % 3) * 2.4,
        phase: i * 1.17,
        maxOp: 0.24 + (i % 4) * 0.09
      });
    }
  }

  function refreshLampInvCtm() {
    if (!lampSvgEl) {
      cachedInvCtm = null;
      return null;
    }
    const ctm = lampSvgEl.getScreenCTM();
    cachedInvCtm = ctm ? ctm.inverse() : null;
    return cachedInvCtm;
  }

  function clientToLampSvg(clientX, clientY) {
    if (!lampSvgEl) return { x: curLampX, y: curLampY };
    const inv = cachedInvCtm || refreshLampInvCtm();
    if (inv) {
      return {
        x: inv.a * clientX + inv.c * clientY + inv.e,
        y: inv.b * clientX + inv.d * clientY + inv.f
      };
    }
    const rect = lampSvgEl.getBoundingClientRect();
    if (!rect.width || !rect.height) return { x: curLampX, y: curLampY };
    return {
      x: ((clientX - rect.left) / rect.width) * 700,
      y: ((clientY - rect.top) / rect.height) * 630
    };
  }

  function updateLampGeometry(cx, cy, deg, cordSwingDeg, cordDipY) {
    const geomKey = `${cx.toFixed(2)},${cy.toFixed(2)},${deg.toFixed(2)},${cordSwingDeg.toFixed(2)},${cordDipY.toFixed(2)}`;
    if (geomKey === lastGeomKey) return;
    lastGeomKey = geomKey;

    const rad = (deg * Math.PI) / 180;
    const cosR = Math.cos(rad);
    const sinR = Math.sin(rad);

    // Local to world transform helper
    const neckX = cx + 42 * sinR;
    const neckY = cy - 42 * cosR;

    const headCssTf = `translate3d(${cx.toFixed(2)}px, ${cy.toFixed(2)}px, 0) rotate(${deg.toFixed(2)}deg)`;
    if (lampHeadHitbox) {
      lampHeadHitbox.style.transform = headCssTf;
      if (!isDraggingLamp) {
        lampHeadHitbox.setAttribute("transform", `translate(${cx.toFixed(2)}, ${cy.toFixed(2)}) rotate(${deg.toFixed(2)})`);
      }
    }
    if (lampBeamPivot) {
      lampBeamPivot.style.transform = headCssTf;
    }

    // Flexible cubic Bezier gooseneck from fixed stem top (644, 214) to swivel neck
    if (lampArmPath && lampArmHighlight) {
      const ctrl1Y = Math.max(-16, Math.min(185, neckY - 42));
      const pullRight = Math.max(24, (644 - neckX) * 0.44);
      const ctrl2X = neckX + pullRight + sinR * 26;
      const ctrl2Y = Math.max(-26, neckY - cosR * 54);
      const armD = `M 644 598 L 644 214 C 644 ${ctrl1Y.toFixed(1)}, ${ctrl2X.toFixed(1)} ${ctrl2Y.toFixed(1)}, ${neckX.toFixed(2)} ${neckY.toFixed(2)}`;
      const hiD = `M 643 598 L 643 214 C 643 ${(ctrl1Y + 1).toFixed(1)}, ${ctrl2X.toFixed(1)} ${(ctrl2Y + 1).toFixed(1)}, ${(neckX + 1).toFixed(2)} ${(neckY + 1).toFixed(2)}`;
      lampArmPath.setAttribute("d", armD);
      lampArmHighlight.setAttribute("d", hiD);
    }

    // Pull cord hangs vertically with gravity from dome rim and swings on drag inertia
    if (lampPullCord) {
      const cordX = cx + 38 * cosR - 16 * sinR;
      const cordY = cy + 38 * sinR + 16 * cosR + cordDipY;
      lampPullCord.style.transform = `translate3d(${cordX.toFixed(2)}px, ${cordY.toFixed(2)}px, 0) rotate(${cordSwingDeg.toFixed(2)}deg)`;
    }

    // Spotlight forward unit ray: (-sinR, cosR) projected down to floor plane (~578) inside unified pivot frame
    const mCx = cx - 16 * sinR;
    const mCy = cy + 16 * cosR;
    const dirY = Math.max(0.45, cosR);
    const beamLen = Math.max(260, Math.min(720, (578 - mCy) / dirY));
    const hitX = mCx - sinR * beamLen;

    if (lampConeScaler) {
      const scaleYStr = (beamLen / 580).toFixed(4);
      if (scaleYStr !== lastBeamScaleStr) {
        lastBeamScaleStr = scaleYStr;
        lampConeScaler.style.transform = `scaleY(${scaleYStr})`;
      }
    }

    // Shift podium floor light pool smoothly toward spotlight direction
    if (podiumTopSpotGrad) {
      const spotCx = 50 + Math.max(-22, Math.min(22, (hitX - 318) * 0.14));
      if (Math.abs(spotCx - lastSpotCx) > 1.0) {
        lastSpotCx = spotCx;
        podiumTopSpotGrad.setAttribute("cx", `${spotCx.toFixed(1)}%`);
      }
    }
  }

  function syncLampUiState() {
    window.__heroDarkLampOn = lampIsOn;
    window.__heroDarkMotionPower = document.documentElement.getAttribute("data-theme") === "dark" ? animPower : 1;
    document.documentElement.classList.toggle("hero-lamp-off", !lampIsOn && animPower < 0.08);
    if (lampSystemEl) lampSystemEl.setAttribute("data-lamp", lampIsOn ? "on" : "off");
    if (lampToggleBtn) lampToggleBtn.setAttribute("aria-pressed", lampIsOn ? "true" : "false");
    if (lampToggleLabel) lampToggleLabel.textContent = lampIsOn ? "Light ON" : "Light OFF";
  }

  function toggleStudioLamp() {
    lampIsOn = !lampIsOn;
    targetLamp = lampIsOn ? 1 : 0;
    animFrom = animPower;
    animStartTs = performance.now();
    animDuration = lampIsOn ? 1550 : 1750;
    try {
      localStorage.setItem("vedant-lamp", lampIsOn ? "on" : "off");
    } catch (e) { }
    syncLampUiState();
    cordPullTarget = 8;
    setTimeout(() => { cordPullTarget = 0; }, 160);
    window.dispatchEvent(new CustomEvent("vedantLampChanged", { detail: { isOn: lampIsOn } }));
    startLoop();
  }

  syncLampUiState();
  if (!lampIsOn) {
    if (lampBeamGroup) lampBeamGroup.style.opacity = "0";
    if (lampBulbMouth) lampBulbMouth.style.opacity = "0.08";
    if (podiumGlowLayer) podiumGlowLayer.style.opacity = "0";
  }
  if (lampBeamPivot) lampBeamPivot.removeAttribute("transform");
  if (lampPullCord) lampPullCord.removeAttribute("transform");
  updateLampGeometry(curLampX, curLampY, curLampRot, 0, 0);

  if (lampToggleBtn) lampToggleBtn.addEventListener("click", toggleStudioLamp);
  if (lampPullCord) lampPullCord.addEventListener("click", toggleStudioLamp);
  if (lampHandCue) lampHandCue.addEventListener("click", () => { if (!lampIsOn) toggleStudioLamp(); });

  // Smooth Flexible Lamp Dome Pointer Dragging (Click toggles ON/OFF, Drag aims freely anywhere)
  if (lampHeadHitbox) {
    lampHeadHitbox.addEventListener("pointerdown", (e) => {
      if (e.button !== undefined && e.button !== 0 && e.pointerType === "mouse") return;
      e.preventDefault();
      isDraggingLamp = true;
      window.__heroLampDragging = true;
      dragPointerId = e.pointerId;
      dragMovedDistance = 0;
      downClientX = e.clientX;
      downClientY = e.clientY;
      refreshLampInvCtm();
      const svgPt = clientToLampSvg(e.clientX, e.clientY);
      dragOffsetX = svgPt.x - curLampX;
      dragOffsetY = svgPt.y - curLampY;
      if (lampSystemEl) lampSystemEl.classList.add("is-lamp-dragging");
      heroStage.classList.add("is-lamp-dragging");
      try { lampHeadHitbox.setPointerCapture(e.pointerId); } catch (err) { }
      startLoop();
    });

    const onLampPointerMove = (e) => {
      if (!isDraggingLamp) return;
      if (dragPointerId !== null && e.pointerId !== undefined && e.pointerId !== dragPointerId) return;
      const dist = Math.hypot(e.clientX - downClientX, e.clientY - downClientY);
      if (dist > dragMovedDistance) dragMovedDistance = dist;
      const svgPt = clientToLampSvg(e.clientX, e.clientY);
      targetLampX = Math.max(45, Math.min(615, svgPt.x - dragOffsetX));
      targetLampY = Math.max(8, Math.min(340, svgPt.y - dragOffsetY));
    };

    const endLampDrag = (e) => {
      if (!isDraggingLamp) return;
      if (dragPointerId !== null && e && e.pointerId !== undefined && e.pointerId !== dragPointerId) return;
      isDraggingLamp = false;
      window.__heroLampDragging = false;
      dragPointerId = null;
      cachedInvCtm = null;
      if (lampSystemEl) lampSystemEl.classList.remove("is-lamp-dragging");
      heroStage.classList.remove("is-lamp-dragging");
      if (lampHeadHitbox) {
        lampHeadHitbox.setAttribute("transform", `translate(${curLampX.toFixed(2)}, ${curLampY.toFixed(2)}) rotate(${curLampRot.toFixed(2)})`);
      }
      try { if (e && e.pointerId !== undefined) lampHeadHitbox.releasePointerCapture(e.pointerId); } catch (err) { }
      if (!e || (e.type !== "pointercancel" && e.type !== "lostpointercapture" && dragMovedDistance < 6)) {
        toggleStudioLamp();
      }
    };

    window.addEventListener("pointermove", onLampPointerMove, { passive: true });
    window.addEventListener("pointerup", endLampDrag);
    window.addEventListener("pointercancel", endLampDrag);
    lampHeadHitbox.addEventListener("lostpointercapture", endLampDrag);

    // Double-click lamp dome to glide smoothly back to elevated home rest pose
    lampHeadHitbox.addEventListener("dblclick", () => {
      targetLampX = DEFAULT_LAMP_X;
      targetLampY = DEFAULT_LAMP_Y;
      startLoop();
    });
  }

  let inViewport = true;
  let tabVisible = !document.hidden;
  let rafId = null;
  let lastTs = 0;
  let elapsed = 0;
  let readySince = heroSection.classList.contains("hero-floating-ready") ? performance.now() : 0;

  let targetMouseX = 0;
  let targetMouseY = 0;
  let curMouseX = 0;
  let curMouseY = 0;
  let targetScrollY = window.pageYOffset || document.documentElement.scrollTop || 0;
  let curScrollY = targetScrollY;

  window.__onHeroFloatingReady = function () {
    if (!readySince) readySince = performance.now();
    startLoop();
  };

  setTimeout(() => {
    if (!readySince) {
      readySince = performance.now();
      startLoop();
    }
  }, 2150);

  function refreshStageRect() {
    cachedStageRect = heroStage.getBoundingClientRect();
    return cachedStageRect;
  }

  heroSection.addEventListener("mousemove", (e) => {
    if (window.innerWidth <= 960 || isDraggingLamp) return;
    const rect = cachedStageRect || refreshStageRect();
    if (!rect.width || !rect.height) return;
    const nx = ((e.clientX - (rect.left + rect.width * 0.5)) / (rect.width * 0.5));
    const ny = ((e.clientY - (rect.top + rect.height * 0.5)) / (rect.height * 0.5));
    targetMouseX = Math.max(-1, Math.min(1, nx));
    targetMouseY = Math.max(-1, Math.min(1, ny));
  }, { passive: true });

  heroSection.addEventListener("mouseleave", () => {
    targetMouseX = 0;
    targetMouseY = 0;
  }, { passive: true });

  let cachedIsDesktop = window.innerWidth > 960;
  let cachedVh = window.innerHeight || 900;
  window.addEventListener("resize", () => {
    cachedIsDesktop = window.innerWidth > 960;
    cachedVh = window.innerHeight || 900;
    cachedInvCtm = null;
    cachedStageRect = null;
  }, { passive: true });

  if (window.__perfController) {
    window.__perfController.registerFastScroll((y) => {
      targetScrollY = y;
    });
  } else {
    window.addEventListener("scroll", () => {
      targetScrollY = window.pageYOffset || document.documentElement.scrollTop || 0;
    }, { passive: true });
  }

  function organicWave(t, speed, phase) {
    return Math.sin(t * speed + phase) * 0.78 + Math.sin(t * speed * 1.618 + phase * 0.71) * 0.22;
  }

  let stageSkip = false;
  function stepFrame(ts) {
    rafId = null;
    if (!inViewport || !tabVisible || (window.__heroSplitMerged && !window.__themeVtActive)) {
      lastTs = 0;
      return;
    }

    if (window.__themeVtActive) {
      lastTs = ts;
      rafId = requestAnimationFrame(stepFrame);
      return;
    }

    const pc = window.__perfController;
    if (pc && (pc.isScrolling || pc.tier === "lite") && !isDraggingLamp) {
      stageSkip = !stageSkip;
      if (stageSkip) {
        rafId = requestAnimationFrame(stepFrame);
        return;
      }
    } else {
      stageSkip = false;
    }

    if (!lastTs) lastTs = ts;
    const rawDt = (ts - lastTs) * 0.001;
    lastTs = ts;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

    const isDarkTheme = document.documentElement.getAttribute("data-theme") === "dark";
    if (isDarkTheme && lampSystemEl) {
      // Track 1: Lamp light turns ON/OFF crisply (~0.45-0.55s)
      const lampK = targetLamp > lampIntensity ? 7.2 : 6.6;
      lampIntensity += (targetLamp - lampIntensity) * (1 - Math.exp(-lampK * dt));
      if (Math.abs(targetLamp - lampIntensity) < 0.0015) lampIntensity = targetLamp;

      // Track 2: All animations spool ON/OFF smoothly over ~1.55s-1.75s flywheel momentum curve
      const elapsedAnim = Math.max(0, ts - animStartTs);
      const u = animDuration > 0 ? Math.min(1, elapsedAnim / animDuration) : 1;
      const ease = 0.5 - 0.5 * Math.cos(Math.PI * u);
      animPower = animFrom + (targetLamp - animFrom) * ease;
      if (u >= 1) animPower = targetLamp;

      const shouldCaretPause = !lampIsOn && animPower < 0.08;
      if (document.documentElement.classList.contains("hero-lamp-off") !== shouldCaretPause) {
        document.documentElement.classList.toggle("hero-lamp-off", shouldCaretPause);
      }
    }

    const stagePower = isDarkTheme ? animPower : 1;
    window.__heroDarkMotionPower = stagePower;
    elapsed += dt * stagePower;

    // Gentle 950ms easeInOutSine ramp from 0px after entrance completes
    let baseRamp = 0;
    if (readySince) {
      const rampP = Math.min(1, Math.max(0, (ts - readySince) / 950));
      baseRamp = 0.5 - 0.5 * Math.cos(rampP * Math.PI);
    }
    const ramp = baseRamp * stagePower;

    const isDesktop = cachedIsDesktop;
    const mobileAmp = isDesktop ? 1 : 0.45;
    const mouseAlpha = 1 - Math.exp(-5.5 * dt);
    curMouseX += ((isDesktop && stagePower > 0.04 ? targetMouseX : 0) - curMouseX) * mouseAlpha;
    curMouseY += ((isDesktop && stagePower > 0.04 ? targetMouseY : 0) - curMouseY) * mouseAlpha;

    const scrollAlpha = 1 - Math.exp(-10 * dt);
    curScrollY += (targetScrollY - curScrollY) * scrollAlpha;
    const clampedSy = isDesktop && curScrollY < cachedVh * 1.15 ? Math.min(260, curScrollY) : 0;

    const springHover = 1 - Math.exp(-11.5 * dt);
    let hasActiveHover = false;

    // 1. Floating Hero Cards (slowly settle level when Dark Mode Lamp is OFF; resume smoothly when ON)
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      it.hoverMix += ((it.hovered ? 1 : 0) - it.hoverMix) * springHover;
      if (it.hovered || it.hoverMix > 0.004) hasActiveHover = true;
      const waveMult = ramp * mobileAmp * (1 - it.hoverMix * 0.65);

      const floatX = organicWave(elapsed, it.speedX, it.phase * 1.3) * it.ampX * waveMult;
      const floatY = organicWave(elapsed, it.speedY, it.phase) * it.ampY * waveMult;
      const mouseX = curMouseX * it.depth * ramp;
      const mouseY = curMouseY * (it.depth * 0.72) * ramp;
      const scrollY = clampedSy * it.scrollSpeed;
      const liftY = it.hoverLift * it.hoverMix * (isDesktop ? 1 : 0.6);

      const txStr = `${(floatX + mouseX).toFixed(2)}px ${(floatY + mouseY + scrollY + liftY).toFixed(2)}px`;
      if (txStr !== it.lastTx) {
        it.el.style.translate = txStr;
        it.lastTx = txStr;
      }

      if (isDesktop) {
        const sStr = (1 + (it.hoverScale - 1) * it.hoverMix).toFixed(4);
        if (sStr !== it.lastScale) {
          it.el.style.scale = sStr;
          it.lastScale = sStr;
        }
      } else if (it.lastScale !== "") {
        it.el.style.scale = "";
        it.lastScale = "";
      }
    }

    // 2. Handwritten Doodle Note & Flowing Dash Ink
    if (doodleItem && isDesktop) {
      const dw = organicWave(elapsed, doodleItem.speedY, doodleItem.phase) * doodleItem.ampY * ramp;
      const dx = organicWave(elapsed, doodleItem.speedX, doodleItem.phase + 0.6) * doodleItem.ampX * ramp;
      const mx = curMouseX * doodleItem.depth * ramp;
      const my = curMouseY * (doodleItem.depth * 0.72) * ramp + clampedSy * doodleItem.scrollSpeed;
      const rot = (Math.sin(elapsed * 0.85 + 0.4) * 1.5 * ramp).toFixed(2);
      const dStr = `${(dx + mx).toFixed(2)}px ${(dw + my).toFixed(2)}px`;
      if (dStr !== doodleItem.lastTx) {
        doodleItem.el.style.translate = dStr;
        doodleItem.lastTx = dStr;
      }
      if (rot !== doodleItem.lastRot) {
        doodleItem.el.style.rotate = `${rot}deg`;
        doodleItem.lastRot = rot;
      }
      if (doodleDashPath) {
        doodleDashPath.style.strokeDashoffset = (-(elapsed * 5.2) % 12).toFixed(2);
      }
    }

    // 3. Bottom Tech Stack Seamless Right-to-Left Marquee + Flowing Wave + Soft Hover Brake
    if (techTrackEl) {
      if (!techSetWidth) measureTechTrack();
      const speedBrakeAlpha = 1 - Math.exp(-(techArcHovered ? 9.5 : 5.5) * dt);
      techHoverSpeed += ((techArcHovered ? 0 : 1) - techHoverSpeed) * speedBrakeAlpha;
      const baseScrollSpeed = cachedIsDesktop ? 36 : 30;
      techScrollPx += baseScrollSpeed * ramp * techHoverSpeed * dt;
      if (techSetWidth > 20) {
        if (techScrollPx >= techSetWidth * 2) {
          techScrollPx = techSetWidth + ((techScrollPx - techSetWidth) % techSetWidth);
        }
        const trackX = techCenterLeft - techScrollPx;
        const roundedX = Math.round(trackX * 100) / 100;
        if (roundedX !== lastTechTrackX) {
          techTrackEl.style.transform = `translate3d(${roundedX.toFixed(2)}px, 0, 0)`;
          lastTechTrackX = roundedX;
        }
      }
    }

    for (let i = 0; i < orbItems.length; i++) {
      const orb = orbItems[i];
      orb.hoverMix += ((orb.hovered ? 1 : 0) - orb.hoverMix) * springHover;
      if (orb.hovered || orb.hoverMix > 0.004) hasActiveHover = true;
      const waveMult = ramp * mobileAmp * (1 - orb.hoverMix * 0.72);
      const oy = Math.sin(elapsed * orb.speedY + orb.phase) * orb.ampY * waveMult + curMouseY * (orb.depth * 0.6) * ramp + orb.hoverLift * orb.hoverMix;

      const oTx = `0px ${oy.toFixed(2)}px`;
      if (oTx !== orb.lastTx) {
        orb.el.style.translate = oTx;
        orb.lastTx = oTx;
      }
      const oScale = (1 + (orb.hoverScale - 1) * orb.hoverMix).toFixed(4);
      if (oScale !== orb.lastScale) {
        orb.el.style.scale = oScale;
        orb.lastScale = oScale;
      }
    }

    // 4. Backdrop Aura (Light Mode only) & Portrait Subtle Parallax
    if (auraEl && isDesktop && !isDarkTheme) {
      auraEl.style.translate = `${(-curMouseX * 9 * ramp).toFixed(2)}px ${(-curMouseY * 7 * ramp).toFixed(2)}px`;
    }
    if (personWrapEl && isDesktop) {
      personWrapEl.style.translate = `${(curMouseX * 3.0 * ramp).toFixed(2)}px ${(curMouseY * 2.0 * ramp).toFixed(2)}px`;
    }

    // 4b. 3D Tilted Luminous Orbital Ring & Front/Back Depth-Occluded Light Comet (Light Mode only)
    if (!isDarkTheme && (tiltSparkFront || tiltSparkBack || tiltFrontBloom)) {
      const tiltAngle = (elapsed * 1.15) % (Math.PI * 2);
      const sinTilt = Math.sin(tiltAngle);
      const cosTilt = Math.cos(tiltAngle);
      const sparkX = 355 + 212 * cosTilt;
      const sparkY = 352 + 64 * sinTilt;
      const sparkTransform = `translate(${sparkX.toFixed(2)} ${sparkY.toFixed(2)})`;
      const frontSparkVis = Math.max(0, Math.min(1, (sinTilt + 0.12) / 0.24)) * (0.4 + 0.6 * ramp);
      const backSparkVis = Math.max(0, Math.min(1, (-sinTilt + 0.12) / 0.24)) * (0.4 + 0.6 * ramp);

      if (tiltSparkFront) {
        tiltSparkFront.setAttribute("transform", sparkTransform);
        tiltSparkFront.style.opacity = frontSparkVis.toFixed(3);
      }
      if (tiltSparkBack) {
        tiltSparkBack.setAttribute("transform", sparkTransform);
        tiltSparkBack.style.opacity = backSparkVis.toFixed(3);
      }
      if (tiltFrontBloom && tiltFrontGlow) {
        const surge = 0.5 + 0.5 * sinTilt;
        tiltFrontBloom.style.opacity = (0.09 + surge * 0.07).toFixed(3);
        tiltFrontGlow.style.opacity = (0.24 + surge * 0.12).toFixed(3);
      }
    }

    // 5. Orbit SVG Shimmer Sweep, Smoothly Orbiting Dots & Subtle Halo Breath
    if (!isDraggingLamp) {
      const orbitBlend = Math.min(1, elapsed / 1.4);
      if (orbitSweepEl) {
        const sweepDeg = (-90 + elapsed * 24) % 360;
        orbitSweepEl.setAttribute("transform", `rotate(${sweepDeg.toFixed(2)} 355 275)`);
      }
      const particleDeg = (elapsed * 19.5 - 18) % 360;
      if (orbitParticle1) {
        orbitParticle1.setAttribute("transform", `rotate(${particleDeg.toFixed(2)} 355 275)`);
      }
      if (orbitParticle2) {
        orbitParticle2.setAttribute("transform", `rotate(${particleDeg.toFixed(2)} 355 275)`);
      }
      if (orbitHaloEl) {
        if (isDarkTheme) {
          const haloMin = 0.08 + lampIntensity * 0.14;
          const haloAmp = 0.06 + lampIntensity * 0.09;
          const nextHaloOp = (haloMin + (0.5 + 0.5 * Math.sin(elapsed * 1.4)) * haloAmp * orbitBlend).toFixed(3);
          if (nextHaloOp !== lastOrbitHaloOp) {
            lastOrbitHaloOp = nextHaloOp;
            orbitHaloEl.style.setProperty("opacity", nextHaloOp, "important");
          }
        } else if (lastOrbitHaloOp || orbitHaloEl.style.opacity) {
          lastOrbitHaloOp = "";
          orbitHaloEl.style.removeProperty("opacity");
        }
      }
      if (orbitBaseEl) {
        if (isDarkTheme) {
          const nextBaseOp = (0.14 + lampIntensity * 0.30).toFixed(3);
          if (nextBaseOp !== lastOrbitBaseOp) {
            lastOrbitBaseOp = nextBaseOp;
            orbitBaseEl.style.setProperty("stroke-opacity", nextBaseOp, "important");
          }
        } else if (lastOrbitBaseOp || orbitBaseEl.style.strokeOpacity) {
          lastOrbitBaseOp = "";
          orbitBaseEl.style.removeProperty("stroke-opacity");
        }
      }
    }

    // 5b. Smooth Flexible Boom Spring Physics, Pure White Spotlight ON/OFF & Dust Motes
    let isLampMoving = false;
    if (isDarkTheme && lampSystemEl) {
      const moveK = isDraggingLamp ? 36 : 11.5;
      const moveAlpha = 1 - Math.exp(-moveK * dt);
      const prevX = curLampX;
      curLampX += (targetLampX - curLampX) * moveAlpha;
      curLampY += (targetLampY - curLampY) * moveAlpha;
      const instantVx = (curLampX - prevX) / Math.max(0.004, dt);
      lampVelX += (instantVx - lampVelX) * (1 - Math.exp(-14 * dt));

      const idleFloatY = isDraggingLamp ? 0 : Math.sin(elapsed * 1.05) * 1.8 * ramp;
      const aimTargetX = 305 + (curLampX - 305) * 0.12;
      const aimDx = aimTargetX - curLampX;
      const aimDy = Math.max(140, 310 - curLampY);
      const naturalDeg = Math.max(-44, Math.min(48, (Math.atan2(-aimDx, aimDy) * 180) / Math.PI));
      const inertiaDeg = Math.max(-8, Math.min(8, lampVelX * 0.007));
      swingTilt += (inertiaDeg - swingTilt) * (1 - Math.exp(-11 * dt));
      const targetRot = naturalDeg + swingTilt * 0.42;
      const rotK = isDraggingLamp ? 20 : 12;
      curLampRot += (targetRot - curLampRot) * (1 - Math.exp(-rotK * dt));
      cordPullCur += (cordPullTarget - cordPullCur) * (1 - Math.exp(-18 * dt));

      if (Math.hypot(targetLampX - curLampX, targetLampY - curLampY) > 0.05 || Math.abs(swingTilt) > 0.05 || Math.abs(targetRot - curLampRot) > 0.05 || Math.abs(cordPullTarget - cordPullCur) > 0.05) {
        isLampMoving = true;
      }

      const isLampHoverOrDrag = isDraggingLamp || isLampMoving;
      if (!(pc && pc.isScrolling && !isLampHoverOrDrag)) {
        updateLampGeometry(curLampX, curLampY + idleFloatY, curLampRot, swingTilt, cordPullCur);

        if (lampIntensity > 0.002) {
          const beamPulse = isDraggingLamp ? 1 : (0.93 + 0.07 * Math.sin(elapsed * 1.35));
          const litVal = (lampIntensity * beamPulse).toFixed(3);
          if (lampBeamGroup && lampBeamGroup.style.opacity !== litVal) lampBeamGroup.style.opacity = litVal;
          const mouthVal = (0.08 + lampIntensity * 0.92).toFixed(3);
          if (lampBulbMouth && lampBulbMouth.style.opacity !== mouthVal) lampBulbMouth.style.opacity = mouthVal;
          if (podiumGlowLayer) {
            const podVal = (lampIntensity * (isDraggingLamp ? 1 : (0.94 + 0.06 * Math.sin(elapsed * 1.1)))).toFixed(3);
            if (podiumGlowLayer.style.opacity !== podVal) podiumGlowLayer.style.opacity = podVal;
          }
          if (personWarmRim && personWarmRim.style.opacity !== "0") personWarmRim.style.opacity = "0";

          moteFrameTick = (moteFrameTick + 1) % 3;
          if (!isDraggingLamp) {
            if (lampShaft1) {
              const s1 = (0.28 + 0.18 * (0.5 + 0.5 * Math.sin(elapsed * 0.95))).toFixed(2);
              if (lampShaft1.style.opacity !== s1) lampShaft1.style.opacity = s1;
            }
            if (lampShaft2) {
              const s2 = (0.18 + 0.14 * (0.5 + 0.5 * Math.cos(elapsed * 1.15))).toFixed(2);
              if (lampShaft2.style.opacity !== s2) lampShaft2.style.opacity = s2;
            }
            for (let i = 0; i < lampMotes.length; i++) {
              const m = lampMotes[i];
              const cyOff = ((elapsed * m.speed + m.phase * 14) % 44) - 22;
              const cxOff = Math.sin(elapsed * 0.85 + m.phase) * m.drift;
              m.el.setAttribute("transform", `translate(${cxOff.toFixed(1)} ${cyOff.toFixed(1)})`);
              const twinkle = 0.55 + 0.45 * Math.sin(elapsed * 1.9 + m.phase * 1.4);
              m.el.setAttribute("fill-opacity", (lampIntensity * m.maxOp * twinkle).toFixed(3));
            }
          }
          lastBeamApplied = lampIntensity;
        } else if (lastBeamApplied !== 0) {
          lastBeamApplied = 0;
          if (lampBeamGroup) lampBeamGroup.style.opacity = "0";
          if (lampBulbMouth) lampBulbMouth.style.opacity = "0.08";
          if (podiumGlowLayer) podiumGlowLayer.style.opacity = "0";
        }
      }
    }

    // 6. Modern Technologies Emerald Live Pulse
    if (liveDotEl) {
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 3.1);
      liveDotEl.style.scale = (0.9 + pulse * 0.22 * stagePower).toFixed(3);
      liveDotEl.style.opacity = (0.45 + (0.31 + pulse * 0.24) * stagePower).toFixed(3);
    }

    if (isDarkTheme && !lampIsOn && lampIntensity <= 0.002 && animPower <= 0.002 && !isDraggingLamp && !isLampMoving && !hasActiveHover) {
      lastTs = 0;
      return;
    }

    rafId = requestAnimationFrame(stepFrame);
  }

  function startLoop() {
    if (!rafId && inViewport && tabVisible && !window.__heroSplitMerged) {
      lastTs = 0;
      rafId = requestAnimationFrame(stepFrame);
    }
  }

  window.addEventListener("vedantThemeChanged", () => {
    window.__heroDarkMotionPower = document.documentElement.getAttribute("data-theme") === "dark" ? animPower : 1;
    measureTechTrack();
    startLoop();
  });

  window.addEventListener("vedantThemeSettled", () => {
    measureTechTrack();
    startLoop();
  });

  window.addEventListener("vedantHeroSplitExpose", () => {
    startLoop();
  });

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver((entries) => {
      inViewport = !!(entries[0] && entries[0].isIntersecting);
      if (inViewport) startLoop();
    }, { threshold: 0.02 });
    observer.observe(heroSection);
  }

  document.addEventListener("visibilitychange", () => {
    tabVisible = !document.hidden;
    if (tabVisible) startLoop();
  });

  startLoop();
}

function initHeroLeftFlexibleDrag() {
  const heroLeft = document.querySelector(".hero-left");
  if (!heroLeft) return;

  window.__heroDotElasticX = 0;
  window.__heroDotElasticY = 0;

  let curX = 0;
  let curY = 0;
  let velX = 0;
  let velY = 0;
  let targetX = 0;
  let targetY = 0;
  let isDragging = false;
  let pointerId = null;
  let startClientX = 0;
  let startClientY = 0;
  let startOffsetX = 0;
  let startOffsetY = 0;
  let rafId = null;
  let lastTs = 0;

  // Damped spring parameters tuned for a buttery 2.2s - 2.6s return glide on release
  const OMEGA = 2.02;
  const ZETA = 0.87;
  const K_SPRING = OMEGA * OMEGA;
  const D_SPRING = 2 * ZETA * OMEGA;

  function publishElastic() {
    window.__heroDotElasticX = curX >= 0
      ? Math.min(1.28, curX / 235)
      : Math.max(-1.0, curX / 130);
    window.__heroDotElasticY = Math.max(-0.8, Math.min(1.0, curY / 130));
  }

  function applyLeftTransforms() {
    const rotDeg = Math.max(-2.4, Math.min(2.4, velX * 0.0035 + curX * 0.0055));
    const scaleVal = 1 + Math.min(0.014, Math.hypot(curX, curY) * 0.000048);
    heroLeft.style.translate = `${curX.toFixed(2)}px ${curY.toFixed(2)}px`;
    heroLeft.style.rotate = `${rotDeg.toFixed(3)}deg`;
    heroLeft.style.scale = scaleVal.toFixed(4);
    publishElastic();
  }

  function stepSpring(ts) {
    rafId = null;
    if (!lastTs) lastTs = ts;
    const rawDt = (ts - lastTs) * 0.001;
    lastTs = ts;
    const dt = Math.min(0.04, Math.max(0.001, rawDt));

    if (isDragging) {
      const prevX = curX;
      const prevY = curY;
      const dragAlpha = 1 - Math.exp(-20 * dt);
      curX += (targetX - curX) * dragAlpha;
      curY += (targetY - curY) * dragAlpha;
      velX = (curX - prevX) / dt;
      velY = (curY - prevY) / dt;
    } else {
      // Sub-step twice per frame for crisp 2nd-order stability across all refresh rates
      const subDt = dt * 0.5;
      for (let s = 0; s < 2; s++) {
        const ax = -K_SPRING * curX - D_SPRING * velX;
        const ay = -K_SPRING * curY - D_SPRING * velY;
        velX += ax * subDt;
        velY += ay * subDt;
        curX += velX * subDt;
        curY += velY * subDt;
      }
    }

    if (!isDragging && Math.hypot(curX, curY) < 0.35 && Math.hypot(velX, velY) < 1.6) {
      curX = 0;
      curY = 0;
      velX = 0;
      velY = 0;
      heroLeft.style.translate = "";
      heroLeft.style.rotate = "";
      heroLeft.style.scale = "";
      heroLeft.classList.remove("hero-left-active-drag");
      window.__heroDotElasticX = 0;
      window.__heroDotElasticY = 0;
      lastTs = 0;
      return;
    }

    applyLeftTransforms();
    rafId = requestAnimationFrame(stepSpring);
  }

  function startSpringLoop() {
    window.dispatchEvent(new Event("vedantHeroElasticWake"));
    if (!rafId) {
      lastTs = 0;
      rafId = requestAnimationFrame(stepSpring);
    }
  }

  heroLeft.addEventListener("dragstart", (e) => {
    e.preventDefault();
  });

  heroLeft.addEventListener("pointerdown", (e) => {
    if (window.innerWidth <= 960 && e.pointerType === "touch") return;
    if (e.button !== undefined && e.button !== 0 && e.pointerType === "mouse") return;
    if (e.target && e.target.closest("a, button, input, textarea, select")) return;

    e.preventDefault();
    if (window.getSelection) {
      try { window.getSelection().removeAllRanges(); } catch (err) { }
    }
    isDragging = true;
    pointerId = e.pointerId;
    startClientX = e.clientX;
    startClientY = e.clientY;
    startOffsetX = curX;
    startOffsetY = curY;
    targetX = curX;
    targetY = curY;

    heroLeft.classList.add("hero-left-active-drag");
    document.body.classList.add("hero-left-dragging");
    try { heroLeft.setPointerCapture(e.pointerId); } catch (err) { }
    startSpringLoop();
  });

  window.addEventListener("pointermove", (e) => {
    if (!isDragging) return;
    if (pointerId !== null && e.pointerId !== undefined && e.pointerId !== pointerId) return;
    const rawX = startOffsetX + (e.clientX - startClientX);
    const rawY = startOffsetY + (e.clientY - startClientY);
    targetX = Math.max(-165, Math.min(390, rawX));
    targetY = Math.max(-85, Math.min(155, rawY));
  }, { passive: true });

  function finishDrag(e) {
    if (!isDragging) return;
    if (pointerId !== null && e.pointerId !== undefined && e.pointerId !== pointerId) return;
    isDragging = false;
    pointerId = null;
    targetX = 0;
    targetY = 0;
    document.body.classList.remove("hero-left-dragging");
    try { if (e.pointerId !== undefined) heroLeft.releasePointerCapture(e.pointerId); } catch (err) { }
    // Cap wild fling velocity so 2-3s return always stays elegant
    velX = Math.max(-320, Math.min(320, velX));
    velY = Math.max(-240, Math.min(240, velY));
    startSpringLoop();
  }

  window.addEventListener("pointerup", finishDrag);
  window.addEventListener("pointercancel", finishDrag);
}

function initHeroAboutSplitMerge() {
  const runway = document.getElementById("heroAboutRunway");
  const pinStage = document.getElementById("heroPinStage");
  const aboutPinStage = document.getElementById("aboutPinStage");
  const postSpacer = document.getElementById("aboutPostSpacer");
  const servicesPinStage = document.getElementById("servicesPinStage");
  const servicesSpacer = document.getElementById("servicesPostSpacer");
  const servicesSection = document.getElementById("services");
  const projectsPinStage = document.getElementById("projectsPinStage");
  const projectsSpacer = document.getElementById("projectsPostSpacer");
  const projectsSection = document.getElementById("projects");
  const heroSection = document.getElementById("home");
  const aboutSection = document.getElementById("about");
  const curtains = document.getElementById("aboutSplitCurtains");
  const leftCurtain = document.getElementById("aboutSplitLeft");
  const rightCurtain = document.getElementById("aboutSplitRight");
  const leftSheet = document.getElementById("aboutSplitSheetLeft");
  const rightSheet = document.getElementById("aboutSplitSheetRight");
  if (!runway || !pinStage || !aboutPinStage || !heroSection || !aboutSection || !curtains || !leftCurtain || !rightCurtain || !leftSheet || !rightSheet) {
    return;
  }

  function buildStaticAboutClone(suffix) {
    const clone = aboutSection.cloneNode(true);
    clone.removeAttribute("id");
    clone.classList.remove("about-split-hidden", "scroll-reveal");
    clone.classList.add("about-split-clone", "is-revealed", "section-visible");
    clone.setAttribute("aria-hidden", "true");

    clone.querySelectorAll(".tab-content[id]").forEach((tc) => {
      tc.setAttribute("data-clone-tab", tc.getAttribute("id"));
    });

    const svgIdMap = {};
    clone.querySelectorAll("svg [id]").forEach((el) => {
      const oldId = el.getAttribute("id");
      if (!oldId) return;
      const newId = `${oldId}_${suffix}`;
      svgIdMap[oldId] = newId;
      el.setAttribute("id", newId);
    });
    clone.querySelectorAll("[id]").forEach((el) => {
      if (!el.closest("svg")) el.removeAttribute("id");
    });
    clone.querySelectorAll("svg [clip-path], svg [fill], svg [stroke]").forEach((el) => {
      ["clip-path", "fill", "stroke"].forEach((attr) => {
        const val = el.getAttribute(attr);
        if (!val || !val.includes("url(#")) return;
        const m = val.match(/url\(#([^)]+)\)/);
        if (m && svgIdMap[m[1]]) {
          el.setAttribute(attr, val.replace(`#${m[1]}`, `#${svgIdMap[m[1]]}`));
        }
      });
    });

    clone.querySelectorAll("[data-aos]").forEach((el) => {
      el.removeAttribute("data-aos");
      el.removeAttribute("data-aos-delay");
      el.removeAttribute("data-aos-duration");
    });

    clone.querySelectorAll(".metric-val").forEach((m) => {
      const cnt = m.getAttribute("data-count");
      const suf = m.getAttribute("data-suffix") || "";
      if (cnt !== null) m.textContent = cnt + suf;
    });

    return clone;
  }

  if (!leftSheet.hasChildNodes()) {
    leftSheet.appendChild(buildStaticAboutClone("splL"));
  }
  if (!rightSheet.hasChildNodes()) {
    rightSheet.appendChild(buildStaticAboutClone("splR"));
  }

  let aboutMetricsFinalized = false;
  function finalizeAboutMetrics() {
    if (aboutMetricsFinalized) return;
    aboutMetricsFinalized = true;
    aboutSection.querySelectorAll(".metric-val").forEach((m) => {
      const cnt = m.getAttribute("data-count");
      const suf = m.getAttribute("data-suffix") || "";
      if (cnt !== null) {
        m.dataset.counted = "true";
        m.textContent = cnt + suf;
      }
    });
  }

  let heroHoldDist = 360;
  let splitStartY = 360;
  let splitDist = 720;
  let mergeY = 1080;
  let aboutHoldDist = 380;
  let preAboutScroll = 0;
  let servicesStartRiseY = 1460;
  let servicesTopY = 2360;
  let servicesHoldDist = 405;
  let preServicesScroll = 0;
  let servicesReleaseY = 2765;
  let servicesRevealY = 1865;
  let projectsStartRiseY = 2765;
  let projectsTopY = 3665;
  let projectsHoldDist = 560;
  let preProjectsScroll = 0;
  let projectsReleaseY = 4225;

  const isDarkMode = () => document.documentElement.getAttribute("data-theme") === "dark";

  let lastHeroPinVis = "";
  let lastSrvPinVis = "";
  let lastProjPinVis = "";
  let lastAboutPinVis = "";
  let lastCurtainsVis = "";
  let lastCurtainsOp = "";

  function clearLightModeRunwayState() {
    if (animRaf) {
      cancelAnimationFrame(animRaf);
      animRaf = null;
    }
    if (servicesSettleTimer) {
      clearTimeout(servicesSettleTimer);
      servicesSettleTimer = null;
    }
    wasMerged = null;
    lastHeroPinVis = "";
    lastSrvPinVis = "";
    lastProjPinVis = "";
    lastAboutPinVis = "";
    lastHeroIdle = null;
    lastAboutIdle = null;
    lastSrvIdle = null;
    lastProjIdle = null;
    lastCurtainsVis = "";
    lastCurtainsOp = "";
    window.__heroSplitMerged = false;
    servicesCardsActive = false;
    window.__heroAboutSplitState = null;

    pinStage.style.removeProperty("--hero-sticky-top");
    pinStage.style.visibility = "";
    pinStage.classList.remove("stage-idle");
    aboutPinStage.style.removeProperty("--about-merge-pull");
    aboutPinStage.classList.remove("about-split-hidden", "stage-idle");
    aboutPinStage.style.visibility = "";
    if (servicesPinStage) {
      servicesPinStage.style.visibility = "";
      servicesPinStage.classList.remove("stage-idle");
    }
    if (projectsPinStage) {
      projectsPinStage.style.visibility = "";
      projectsPinStage.classList.remove("stage-idle");
    }
    aboutSection.classList.add("is-revealed", "section-visible");
    if (postSpacer) postSpacer.style.removeProperty("--about-post-spacer");
    if (servicesSpacer) servicesSpacer.style.removeProperty("--services-post-spacer");
    if (projectsSpacer) projectsSpacer.style.removeProperty("--projects-post-spacer");
    if (servicesSection) {
      servicesSection.classList.remove("services-cards-entered", "services-cards-settled");
    }
    curtains.style.visibility = "hidden";
    curtains.style.opacity = "0";
    applyAboutInnerY(0);
    applyServicesInnerY(0);
    applyProjectsInnerY(0);
  }

  let cachedVh = window.innerHeight || 900;
  let lastRoW = window.innerWidth || 1440;
  let lastPinH = 0;
  let lastAboutH = 0;
  let lastSrvH = 0;

  function recalcLayout() {
    if (!isDarkMode()) {
      clearLightModeRunwayState();
      if (typeof window.__refreshScrollspyBounds === "function") {
        window.__refreshScrollspyBounds();
      }
      return;
    }
    const vh = window.innerHeight || 900;
    cachedVh = vh;
    lastRoW = window.innerWidth || 1440;
    const pinH = Math.max(vh, pinStage.offsetHeight || vh);
    lastPinH = pinH;
    const stickyTop = Math.min(0, vh - pinH);
    const preHeroScroll = Math.max(0, pinH - vh);
    heroHoldDist = vh > 700
      ? Math.round(Math.max(300, Math.min(440, vh * 0.42)))
      : Math.round(Math.max(220, vh * 0.36));
    splitDist = Math.round(Math.max(520, Math.min(820, vh * 0.80)));
    splitStartY = preHeroScroll + heroHoldDist;
    mergeY = splitStartY + splitDist;

    const pullPx = mergeY - pinH;
    pinStage.style.setProperty("--hero-sticky-top", `${stickyTop}px`);
    aboutPinStage.style.setProperty("--about-merge-pull", `${pullPx}px`);

    const aboutH = Math.max(vh, aboutSection.offsetHeight || vh);
    lastAboutH = aboutH;
    preAboutScroll = Math.max(0, aboutH - vh);
    aboutHoldDist = vh > 700
      ? Math.round(Math.max(320, Math.min(440, vh * 0.42)))
      : Math.round(Math.max(240, vh * 0.36));
    if (postSpacer) {
      postSpacer.style.setProperty("--about-post-spacer", `${aboutHoldDist + preAboutScroll}px`);
    }

    servicesStartRiseY = mergeY + aboutHoldDist + preAboutScroll;
    servicesTopY = servicesStartRiseY + vh;
    servicesRevealY = servicesStartRiseY + Math.round(vh * 0.46);

    const srvH = servicesSection ? Math.max(vh, servicesSection.offsetHeight || vh) : vh;
    lastSrvH = srvH;
    preServicesScroll = Math.max(0, srvH - vh);
    servicesHoldDist = vh > 700
      ? Math.round(Math.max(740, Math.min(1020, vh * 0.96)))
      : Math.round(Math.max(540, vh * 0.72));
    servicesReleaseY = servicesTopY + servicesHoldDist + preServicesScroll;
    if (servicesSpacer) {
      servicesSpacer.style.setProperty("--services-post-spacer", `${servicesHoldDist + preServicesScroll}px`);
    }

    projectsStartRiseY = servicesReleaseY;
    projectsTopY = projectsStartRiseY + vh;
    const projH = projectsSection ? Math.max(vh, projectsSection.offsetHeight || vh) : vh;
    preProjectsScroll = Math.max(0, projH - vh);
    projectsHoldDist = vh > 700
      ? Math.round(Math.max(520, Math.min(720, vh * 0.68)))
      : Math.round(Math.max(360, vh * 0.52));
    projectsReleaseY = projectsTopY + projectsHoldDist + preProjectsScroll;
    if (projectsSpacer) {
      projectsSpacer.style.setProperty("--projects-post-spacer", `${projectsHoldDist + preProjectsScroll}px`);
    }

    window.__heroAboutSplitState = {
      heroHoldDist,
      splitStartY,
      splitDist,
      mergeY,
      aboutHoldDist,
      preAboutScroll,
      servicesStartRiseY,
      servicesTopY,
      servicesRevealY,
      servicesHoldDist,
      preServicesScroll,
      servicesReleaseY,
      projectsStartRiseY,
      projectsTopY,
      projectsHoldDist,
      preProjectsScroll,
      projectsReleaseY
    };
    if (typeof window.__refreshScrollspyBounds === "function") {
      window.__refreshScrollspyBounds();
    }
  }

  let wasMerged = null;
  let targetP = 0;
  let visualP = 0;
  let prevTargetP = 0;
  let targetInnerY = 0;
  let curInnerY = 0;
  let lastAppliedInnerY = -1;
  let targetSrvInnerY = 0;
  let curSrvInnerY = 0;
  let lastAppliedSrvInnerY = -1;
  let targetProjInnerY = 0;
  let curProjInnerY = 0;
  let lastAppliedProjInnerY = -1;
  let servicesCardsActive = false;
  let servicesSettleTimer = null;
  let animRaf = null;
  let lastStepTs = 0;
  window.__heroSplitMerged = false;

  function applyAboutInnerY(innerY) {
    const rounded = Math.round(innerY * 10) / 10;
    if (rounded !== lastAppliedInnerY) {
      aboutSection.style.transform = rounded > 0.05 ? `translate3d(0, ${(-rounded).toFixed(1)}px, 0)` : "";
      lastAppliedInnerY = rounded;
    }
  }

  function applyServicesInnerY(srvY) {
    if (!servicesSection) return;
    const rounded = Math.round(srvY * 10) / 10;
    if (rounded !== lastAppliedSrvInnerY) {
      servicesSection.style.transform = rounded > 0.05 ? `translate3d(0, ${(-rounded).toFixed(1)}px, 0)` : "";
      lastAppliedSrvInnerY = rounded;
    }
  }

  function applyProjectsInnerY(projY) {
    if (!projectsSection) return;
    const rounded = Math.round(projY * 10) / 10;
    if (rounded !== lastAppliedProjInnerY) {
      projectsSection.style.transform = rounded > 0.05 ? `translate3d(0, ${(-rounded).toFixed(1)}px, 0)` : "";
      lastAppliedProjInnerY = rounded;
    }
  }

  function syncServicesCardsEntrance(y) {
    if (!servicesSection) return;
    if (y >= servicesRevealY) {
      if (!servicesCardsActive) {
        servicesCardsActive = true;
        servicesSection.classList.add("services-cards-entered");
        if (servicesSettleTimer) clearTimeout(servicesSettleTimer);
        servicesSettleTimer = setTimeout(() => {
          if (servicesCardsActive) {
            servicesSection.classList.add("services-cards-settled");
          }
        }, 1520);
      }
    } else if (y < servicesStartRiseY - 80 && servicesCardsActive) {
      servicesCardsActive = false;
      if (servicesSettleTimer) {
        clearTimeout(servicesSettleTimer);
        servicesSettleTimer = null;
      }
      servicesSection.classList.remove("services-cards-entered", "services-cards-settled");
    }
  }

  let lastHeroIdle = null;
  let lastAboutIdle = null;
  let lastSrvIdle = null;
  let lastProjIdle = null;

  function applyVisualState(p, innerY, srvInnerY, projInnerY, y) {
    syncServicesCardsEntrance(y);
    applyServicesInnerY(srvInnerY);
    applyProjectsInnerY(projInnerY);
    const nextHeroHidden = targetP >= 1 && p >= 0.997 && y >= mergeY + 60;
    const nextHeroVis = nextHeroHidden ? "hidden" : "visible";
    if (nextHeroVis !== lastHeroPinVis) {
      lastHeroPinVis = nextHeroVis;
      pinStage.style.visibility = nextHeroVis;
    }
    if (nextHeroHidden !== lastHeroIdle) {
      lastHeroIdle = nextHeroHidden;
      pinStage.classList.toggle("stage-idle", nextHeroHidden);
    }
    if (servicesPinStage) {
      const nextSrvVis = (y < servicesStartRiseY - 320 || y >= projectsTopY + 36) ? "hidden" : "visible";
      if (nextSrvVis !== lastSrvPinVis) {
        lastSrvPinVis = nextSrvVis;
        servicesPinStage.style.visibility = nextSrvVis;
      }
      const nextSrvIdle = y < servicesStartRiseY - 24 || y >= projectsTopY + 36;
      if (nextSrvIdle !== lastSrvIdle) {
        lastSrvIdle = nextSrvIdle;
        servicesPinStage.classList.toggle("stage-idle", nextSrvIdle);
      }
    }
    if (projectsPinStage) {
      const nextProjVis = (y < projectsStartRiseY - 320 || y >= projectsReleaseY + cachedVh + 36) ? "hidden" : "visible";
      if (nextProjVis !== lastProjPinVis) {
        lastProjPinVis = nextProjVis;
        projectsPinStage.style.visibility = nextProjVis;
      }
      const nextProjIdle = y < projectsStartRiseY - 24 || y >= projectsReleaseY + cachedVh + 36;
      if (nextProjIdle !== lastProjIdle) {
        lastProjIdle = nextProjIdle;
        projectsPinStage.classList.toggle("stage-idle", nextProjIdle);
      }
    }

    if (targetP >= 1 && p >= 0.997) {
      const nextAboutHidden = y >= servicesTopY + 36;
      const nextAboutVis = nextAboutHidden ? "hidden" : "visible";
      if (nextAboutVis !== lastAboutPinVis) {
        lastAboutPinVis = nextAboutVis;
        aboutPinStage.style.visibility = nextAboutVis;
      }
      if (nextAboutHidden !== lastAboutIdle) {
        lastAboutIdle = nextAboutHidden;
        aboutPinStage.classList.toggle("stage-idle", nextAboutHidden);
      }
      if (wasMerged !== true) {
        wasMerged = true;
        window.__heroSplitMerged = true;
        window.dispatchEvent(new Event("vedantAboutMerged"));
        aboutPinStage.classList.remove("about-split-hidden");
        aboutSection.classList.add("is-revealed", "section-visible");
        finalizeAboutMetrics();
        if (lastCurtainsVis !== "hidden") {
          lastCurtainsVis = "hidden";
          curtains.style.visibility = "hidden";
        }
        if (lastCurtainsOp !== "0") {
          lastCurtainsOp = "0";
          curtains.style.opacity = "0";
        }
        leftCurtain.style.transform = "translate3d(0%, 0, 0)";
        rightCurtain.style.transform = "translate3d(0%, 0, 0)";
      }
      applyAboutInnerY(innerY);
      return;
    }

    if (wasMerged === true || window.__heroSplitMerged) {
      window.__heroSplitMerged = false;
      aboutPinStage.classList.add("about-split-hidden");
      window.dispatchEvent(new Event("vedantHeroSplitExpose"));
    }
    if (wasMerged !== false) {
      wasMerged = false;
      aboutPinStage.classList.add("about-split-hidden");
    }
    if (lastAboutIdle !== true) {
      lastAboutIdle = true;
      aboutPinStage.classList.add("stage-idle");
    }
    const nextPreAboutVis = p >= 0.72 ? "visible" : "hidden";
    if (lastAboutPinVis !== nextPreAboutVis) {
      lastAboutPinVis = nextPreAboutVis;
      aboutPinStage.style.visibility = nextPreAboutVis;
    }
    applyAboutInnerY(0);

    if (p <= 0.001) {
      if (y > 40) {
        if (lastCurtainsVis !== "visible") { lastCurtainsVis = "visible"; curtains.style.visibility = "visible"; }
        if (lastCurtainsOp !== "0.001") { lastCurtainsOp = "0.001"; curtains.style.opacity = "0.001"; }
        leftCurtain.style.transform = "translate3d(-101%, 0, 0)";
        rightCurtain.style.transform = "translate3d(101%, 0, 0)";
      } else {
        if (lastCurtainsVis !== "hidden") { lastCurtainsVis = "hidden"; curtains.style.visibility = "hidden"; }
        if (lastCurtainsOp !== "0") { lastCurtainsOp = "0"; curtains.style.opacity = "0"; }
        leftCurtain.style.transform = "translate3d(-100%, 0, 0)";
        rightCurtain.style.transform = "translate3d(100%, 0, 0)";
      }
      return;
    }

    const eased = 1 - Math.pow(1 - p, 1.42);
    const shift = (1 - eased) * 100;
    const fadeIn = p < 0.08 ? Math.max(0.01, p / 0.08).toFixed(3) : "1.000";
    if (lastCurtainsVis !== "visible") { lastCurtainsVis = "visible"; curtains.style.visibility = "visible"; }
    if (fadeIn !== lastCurtainsOp) { lastCurtainsOp = fadeIn; curtains.style.opacity = fadeIn; }
    leftCurtain.style.transform = `translate3d(-${shift.toFixed(3)}%, 0, 0)`;
    rightCurtain.style.transform = `translate3d(${shift.toFixed(3)}%, 0, 0)`;
  }

  function stepSmoothSplit(ts) {
    animRaf = null;
    if (!lastStepTs) lastStepTs = ts;
    const dt = Math.min(0.045, Math.max(0.001, (ts - lastStepTs) * 0.001));
    lastStepTs = ts;

    const k = 1 - Math.exp(-15.5 * dt);
    visualP += (targetP - visualP) * k;
    if (Math.abs(targetP - visualP) < 0.0012) {
      visualP = targetP;
    }

    const kInner = 1 - Math.exp(-17 * dt);
    curInnerY += (targetInnerY - curInnerY) * kInner;
    if (Math.abs(targetInnerY - curInnerY) < 0.4) {
      curInnerY = targetInnerY;
    }
    curSrvInnerY += (targetSrvInnerY - curSrvInnerY) * kInner;
    if (Math.abs(targetSrvInnerY - curSrvInnerY) < 0.4) {
      curSrvInnerY = targetSrvInnerY;
    }
    curProjInnerY += (targetProjInnerY - curProjInnerY) * kInner;
    if (Math.abs(targetProjInnerY - curProjInnerY) < 0.4) {
      curProjInnerY = targetProjInnerY;
    }

    const curY = (window.__perfController && typeof window.__perfController.lastScrollY === "number")
      ? window.__perfController.lastScrollY
      : (window.pageYOffset || document.documentElement.scrollTop || 0);
    applyVisualState(visualP, curInnerY, curSrvInnerY, curProjInnerY, curY);

    if (
      Math.abs(targetP - visualP) >= 0.0012 ||
      Math.abs(targetInnerY - curInnerY) >= 0.4 ||
      Math.abs(targetSrvInnerY - curSrvInnerY) >= 0.4 ||
      Math.abs(targetProjInnerY - curProjInnerY) >= 0.4
    ) {
      animRaf = requestAnimationFrame(stepSmoothSplit);
    } else {
      lastStepTs = 0;
    }
  }

  function handleScrollOrSync(instant, yOverride) {
    if (!isDarkMode()) {
      if (animRaf) {
        cancelAnimationFrame(animRaf);
        animRaf = null;
      }
      return;
    }
    const y = typeof yOverride === "number" ? yOverride : (window.pageYOffset || document.documentElement.scrollTop || 0);
    const nextTargetP = splitDist > 0 ? Math.max(0, Math.min(1, (y - splitStartY) / splitDist)) : 1;
    const nextInnerY = preAboutScroll > 0
      ? Math.max(0, Math.min(preAboutScroll, y - (mergeY + aboutHoldDist)))
      : 0;
    const nextSrvInnerY = preServicesScroll > 0
      ? Math.max(0, Math.min(preServicesScroll, y - (servicesTopY + servicesHoldDist)))
      : 0;
    const nextProjInnerY = preProjectsScroll > 0
      ? Math.max(0, Math.min(preProjectsScroll, y - (projectsTopY + projectsHoldDist)))
      : 0;
    const jumpDelta = Math.abs(nextTargetP - prevTargetP);
    const innerJump = Math.abs(nextInnerY - targetInnerY);
    const srvJump = Math.abs(nextSrvInnerY - targetSrvInnerY);
    const projJump = Math.abs(nextProjInnerY - targetProjInnerY);
    prevTargetP = nextTargetP;
    targetP = nextTargetP;
    targetInnerY = nextInnerY;
    targetSrvInnerY = nextSrvInnerY;
    targetProjInnerY = nextProjInnerY;

    if (instant || jumpDelta > 0.35 || innerJump > 260 || srvJump > 260 || projJump > 260) {
      if (animRaf) {
        cancelAnimationFrame(animRaf);
        animRaf = null;
      }
      lastStepTs = 0;
      visualP = targetP;
      curInnerY = targetInnerY;
      curSrvInnerY = targetSrvInnerY;
      curProjInnerY = targetProjInnerY;
      applyVisualState(visualP, curInnerY, curSrvInnerY, curProjInnerY, y);
      return;
    }

    applyVisualState(visualP, curInnerY, curSrvInnerY, curProjInnerY, y);
    if (
      (Math.abs(targetP - visualP) >= 0.0012 ||
        Math.abs(targetInnerY - curInnerY) >= 0.4 ||
        Math.abs(targetSrvInnerY - curSrvInnerY) >= 0.4 ||
        Math.abs(targetProjInnerY - curProjInnerY) >= 0.4) &&
      !animRaf
    ) {
      lastStepTs = 0;
      animRaf = requestAnimationFrame(stepSmoothSplit);
    }
  }

  recalcLayout();
  handleScrollOrSync(true);

  if (window.__perfController) {
    window.__perfController.registerFastScroll((y) => handleScrollOrSync(false, y));
  } else {
    window.addEventListener("scroll", () => handleScrollOrSync(false), { passive: true });
  }
  window.addEventListener("resize", () => {
    recalcLayout();
    handleScrollOrSync(true);
  }, { passive: true });

  window.addEventListener("vedantThemeChanged", (e) => {
    if (!(e && e.detail && e.detail.isDark)) {
      clearLightModeRunwayState();
    }
  });

  window.addEventListener("vedantThemeSettled", () => {
    recalcLayout();
    handleScrollOrSync(true);
  });

  if ("ResizeObserver" in window) {
    let roRaf = null;
    const ro = new ResizeObserver(() => {
      const pc = window.__perfController;
      if (window.__themeVtActive || !isDarkMode() || (pc && pc.isScrolling) || roRaf) return;
      roRaf = requestAnimationFrame(() => {
        roRaf = null;
        if (window.__themeVtActive || !isDarkMode()) return;
        const curW = window.innerWidth || 1440;
        const curPinH = pinStage.offsetHeight || cachedVh;
        const curAboutH = aboutSection.offsetHeight || cachedVh;
        const curSrvH = servicesSection ? (servicesSection.offsetHeight || cachedVh) : cachedVh;
        if (
          Math.abs(curW - lastRoW) < 2 &&
          Math.abs(curPinH - lastPinH) < 24 &&
          Math.abs(curAboutH - lastAboutH) < 24 &&
          Math.abs(curSrvH - lastSrvH) < 48
        ) {
          return;
        }
        recalcLayout();
        handleScrollOrSync(true);
      });
    });
    ro.observe(pinStage);
    ro.observe(aboutSection);
    if (servicesSection) ro.observe(servicesSection);
  }

  window.__heroAboutSplitSync = () => {
    recalcLayout();
    handleScrollOrSync(true);
  };
}

/* ================================================================ */
/* DARK-MODE ONLY SERVICES: SILKY 60FPS DOT WAVE + SPOTLIGHT + TYPING */
/* ================================================================ */
function initServicesDarkWave() {
  const section = document.getElementById("services");
  const canvas = document.getElementById("servicesWaveCanvas");
  if (!section || !canvas) return;
  const ctx = canvas.getContext("2d", { alpha: true });
  if (!ctx) return;

  const isDark = () => document.documentElement.getAttribute("data-theme") === "dark";

  let width = 0;
  let height = 0;
  let dpr = 1;
  let rafId = null;
  let inView = false;
  let lastTs = 0;
  let phase = 0;

  // Interactive cursor wave state (zero layout thrash)
  let secRect = null;
  let targetMx = -9999;
  let targetMy = -9999;
  let curMx = -9999;
  let curMy = -9999;
  let prevTargetMx = -9999;
  let prevTargetMy = -9999;
  let hoverTarget = 0;
  let hoverPower = 0;
  let rippleEnergy = 0;

  // Pre-allocated typed buffers for 0 GC overhead across 3 spread silk wave ribbons
  const TOP_COLS = 88;
  const TOP_ROWS = 22;
  const TOP_COUNT = TOP_COLS * TOP_ROWS;
  const MID_COLS = 92;
  const MID_ROWS = 20;
  const MID_COUNT = MID_COLS * MID_ROWS;
  const BOT_COLS = 104;
  const BOT_ROWS = 22;
  const BOT_COUNT = BOT_COLS * BOT_ROWS;

  const topU = new Float32Array(TOP_COUNT);
  const topV = new Float32Array(TOP_COUNT);
  const topFade = new Float32Array(TOP_COUNT);
  let k = 0;
  for (let r = 0; r < TOP_ROWS; r++) {
    const v = r / (TOP_ROWS - 1);
    const vEdge = Math.sin(v * Math.PI);
    for (let c = 0; c < TOP_COLS; c++) {
      const u = c / (TOP_COLS - 1);
      const uEdge = Math.min(1, u / 0.18) * Math.min(1, (1.03 - u) / 0.1);
      topU[k] = u;
      topV[k] = v;
      topFade[k] = Math.max(0, vEdge * uEdge);
      k++;
    }
  }

  const midU = new Float32Array(MID_COUNT);
  const midV = new Float32Array(MID_COUNT);
  const midFade = new Float32Array(MID_COUNT);
  k = 0;
  for (let r = 0; r < MID_ROWS; r++) {
    const v = r / (MID_ROWS - 1);
    const vEdge = Math.sin(v * Math.PI);
    for (let c = 0; c < MID_COLS; c++) {
      const u = c / (MID_COLS - 1);
      const uEdge = Math.min(1, (u + 0.02) / 0.14) * Math.min(1, (1.02 - u) / 0.14);
      midU[k] = u;
      midV[k] = v;
      midFade[k] = Math.max(0, vEdge * uEdge);
      k++;
    }
  }

  const botU = new Float32Array(BOT_COUNT);
  const botV = new Float32Array(BOT_COUNT);
  const botFade = new Float32Array(BOT_COUNT);
  k = 0;
  for (let r = 0; r < BOT_ROWS; r++) {
    const v = r / (BOT_ROWS - 1);
    const vEdge = Math.sin(v * Math.PI);
    for (let c = 0; c < BOT_COLS; c++) {
      const u = c / (BOT_COLS - 1);
      const uEdge = Math.min(1, (u + 0.04) / 0.12) * Math.min(1, (1.04 - u) / 0.12);
      botU[k] = u;
      botV[k] = v;
      botFade[k] = Math.max(0, (0.36 + 0.64 * vEdge) * uEdge);
      k++;
    }
  }

  const BUCKET_ALPHAS = [0.18, 0.36, 0.64, 0.94];
  const CAP = 2800;
  const bucketX = [new Float32Array(CAP), new Float32Array(CAP), new Float32Array(CAP), new Float32Array(CAP)];
  const bucketY = [new Float32Array(CAP), new Float32Array(CAP), new Float32Array(CAP), new Float32Array(CAP)];
  const bucketS = [new Float32Array(CAP), new Float32Array(CAP), new Float32Array(CAP), new Float32Array(CAP)];
  const bucketN = new Int32Array(4);

  function resize() {
    const rect = section.getBoundingClientRect();
    secRect = rect;
    const w = Math.max(1, Math.round(rect.width || window.innerWidth));
    const h = Math.max(1, Math.round(rect.height || window.innerHeight));
    const pc = window.__perfController;
    const nextDpr = pc ? pc.getDprCap() : Math.min(window.devicePixelRatio || 1, 1.35);
    if (w === width && h === height && nextDpr === dpr) return;
    width = w;
    height = h;
    dpr = nextDpr;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }

  const INTERACT_R = 205;
  const INTERACT_R2 = INTERACT_R * INTERACT_R;
  const INV_R2 = 1 / INTERACT_R2;

  function pushDot(x, y, sz, alpha, p) {
    if (hoverPower > 0.015) {
      const dx = x - curMx;
      const dy = y - curMy;
      if (dx > -INTERACT_R && dx < INTERACT_R && dy > -INTERACT_R && dy < INTERACT_R) {
        const d2 = dx * dx + dy * dy;
        if (d2 < INTERACT_R2) {
          let fall = 1 - d2 * INV_R2;
          fall = fall * fall * hoverPower;
          const dist = Math.sqrt(d2) || 0.001;
          const invD = 1 / dist;
          const nx = dx * invD;
          const ny = dy * invD;
          const ripple = Math.sin(dist * 0.055 - p * 4.8) * (10 + 6 * rippleEnergy) * fall;
          const push = (28 + 16 * rippleEnergy) * fall + ripple;
          const swirl = 14 * fall;
          x += nx * push - ny * swirl;
          y += ny * push + nx * swirl;
          sz += 1.35 * fall;
          alpha += 0.52 * fall;
        }
      }
    }
    if (alpha < 0.07) return;
    if (alpha > 1) alpha = 1;
    const bi = alpha < 0.24 ? 0 : alpha < 0.44 ? 1 : alpha < 0.68 ? 2 : 3;
    const idx = bucketN[bi];
    if (idx >= CAP) return;
    bucketX[bi][idx] = x;
    bucketY[bi][idx] = y;
    bucketS[bi][idx] = sz;
    bucketN[bi] = idx + 1;
  }

  function drawFrame(p) {
    if (!width || !height) resize();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    bucketN[0] = bucketN[1] = bucketN[2] = bucketN[3] = 0;

    const pc = window.__perfController;
    const isLite = !!(pc && (pc.tier === "lite" || (pc.tier === "balanced" && pc.isScrolling)));
    const stepInc = isLite ? 2 : 1;
    const sizeScale = isLite ? 1.24 : 1;

    // 1. Upper Wide Sweeping Silk Ribbon
    const topStartX = width * 0.08;
    const topSpanX = width * 0.96;
    for (let i = 0; i < TOP_COUNT; i += stepInc) {
      const fade = topFade[i];
      if (fade <= 0.04) continue;
      const u = topU[i];
      const v = topV[i];
      const wave1 = Math.sin(u * 4.4 - p * 0.88 + v * 2.15);
      const wave2 = Math.cos(u * 6.9 + v * 3.0 - p * 0.54);
      const depth = wave1 * 0.65 + wave2 * 0.35;
      const x = topStartX + u * topSpanX + v * 52 - wave2 * 14;
      const baseY = height * (0.04 + u * 0.34) + (v - 0.5) * (height * 0.22);
      const y = baseY + depth * (height * 0.062);
      const ridge = Math.max(0, 0.52 + 0.48 * wave1);
      const alpha = fade * (0.24 + 0.7 * (ridge * Math.sqrt(ridge)));
      const size = (1.2 + ridge * 1.15) * sizeScale;
      pushDot(x, y, size, alpha, p);
    }

    // 2. Mid-Canvas Merging Silk Wave
    const midStartX = -width * 0.02;
    const midSpanX = width * 1.04;
    for (let i = 0; i < MID_COUNT; i += stepInc) {
      const fade = midFade[i];
      if (fade <= 0.04) continue;
      const u = midU[i];
      const v = midV[i];
      const w1 = Math.sin(u * 4.6 + p * 0.72 + v * 2.05);
      const w2 = Math.cos(u * 7.2 - p * 0.44 + v * 2.9);
      const flow = w1 * 0.62 + w2 * 0.38;
      const arch = Math.sin(u * Math.PI * 1.15 - 0.25);
      const x = midStartX + u * midSpanX + w2 * 12;
      const baseY = height * (0.56 - arch * 0.15 - u * 0.08) + (v - 0.5) * (height * 0.28);
      const y = baseY + flow * (height * 0.058);
      const crest = Math.max(0, 0.5 + 0.5 * w1);
      const alpha = fade * (0.16 + 0.54 * (crest * Math.sqrt(crest)));
      const size = (1.1 + crest * 1.05) * sizeScale;
      pushDot(x, y, size, alpha, p);
    }

    // 3. Bottom Panorama Rolling Silk Waves
    const botStartX = -width * 0.03;
    const botSpanX = width * 1.06;
    for (let i = 0; i < BOT_COUNT; i += stepInc) {
      const fade = botFade[i];
      if (fade <= 0.04) continue;
      const u = botU[i];
      const v = botV[i];
      const wA = Math.sin(u * 5.0 + p * 0.82 - v * 1.95);
      const wB = Math.cos(u * 8.2 - p * 0.5 + v * 2.8);
      const swell = wA * 0.66 + wB * 0.34;
      const bowl = Math.pow(Math.sin(u * Math.PI), 0.75);
      const x = botStartX + u * botSpanX + wB * 12;
      const baseY = height * (0.935 - bowl * 0.1) + (v - 0.5) * (height * 0.175);
      const y = baseY + swell * (height * 0.055);
      const crest = Math.max(0, 0.52 + 0.48 * wA);
      const alpha = fade * (0.26 + 0.7 * (crest * Math.sqrt(crest)));
      const size = (1.25 + crest * 1.2) * sizeScale;
      pushDot(x, y, size, alpha, p);
    }

    // Flush 4 opacity batches (minimal GPU state changes)
    let totalDrawn = 0;
    for (let b = 0; b < 4; b++) {
      const count = bucketN[b];
      if (!count) continue;
      totalDrawn += count;
      ctx.fillStyle = `rgba(255, 255, 255, ${BUCKET_ALPHAS[b]})`;
      ctx.beginPath();
      const xs = bucketX[b], ys = bucketY[b], ss = bucketS[b];
      for (let j = 0; j < count; j++) {
        const s = ss[j];
        ctx.rect(xs[j] - s * 0.5, ys[j] - s * 0.5, s, s);
      }
      ctx.fill();
    }

    window.__servicesWaveState = {
      width,
      height,
      phase: Math.round(p * 100) / 100,
      totalDrawn,
      hoverPower: Math.round(hoverPower * 1000) / 1000,
      curMx: Math.round(curMx),
      curMy: Math.round(curMy)
    };
  }

  const isCoveredByProjects = () => {
    const st = window.__heroAboutSplitState;
    if (!st || typeof st.projectsTopY !== "number") return false;
    const y = (window.__perfController && typeof window.__perfController.lastScrollY === "number")
      ? window.__perfController.lastScrollY
      : (window.pageYOffset || document.documentElement.scrollTop || 0);
    return y >= st.projectsTopY + 12 || y < st.servicesStartRiseY - 260;
  };

  let srvWaveSkip = false;
  function step(ts) {
    rafId = null;
    if (!inView || !isDark() || isCoveredByProjects()) return;

    const pc = window.__perfController;
    if (pc && (pc.isScrolling || pc.tier !== "normal") && hoverTarget === 0) {
      srvWaveSkip = !srvWaveSkip;
      if (srvWaveSkip) {
        rafId = requestAnimationFrame(step);
        return;
      }
    } else {
      srvWaveSkip = false;
    }

    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.065, Math.max(0.001, (ts - lastTs) * 0.001));
    lastTs = ts;
    phase += dt * 1.4;

    const kHover = 1 - Math.exp(-9.5 * dt);
    hoverPower += (hoverTarget - hoverPower) * kHover;
    if (hoverPower < 0.002 && hoverTarget === 0) hoverPower = 0;

    if (hoverTarget > 0) {
      const kPos = 1 - Math.exp(-16 * dt);
      if (curMx < -1000) {
        curMx = targetMx;
        curMy = targetMy;
      } else {
        curMx += (targetMx - curMx) * kPos;
        curMy += (targetMy - curMy) * kPos;
      }
    }
    rippleEnergy *= Math.exp(-3.6 * dt);

    drawFrame(phase);
    rafId = requestAnimationFrame(step);
  }

  section.addEventListener("pointerenter", (e) => {
    if (!isDark()) return;
    secRect = section.getBoundingClientRect();
    targetMx = e.clientX - secRect.left;
    targetMy = e.clientY - secRect.top;
    curMx = targetMx;
    curMy = targetMy;
    prevTargetMx = targetMx;
    prevTargetMy = targetMy;
    hoverTarget = 1;
  }, { passive: true });

  section.addEventListener("pointermove", (e) => {
    if (!isDark()) return;
    if (!secRect) secRect = section.getBoundingClientRect();
    targetMx = e.clientX - secRect.left;
    targetMy = e.clientY - secRect.top;
    if (prevTargetMx > -1000) {
      const speed = Math.hypot(targetMx - prevTargetMx, targetMy - prevTargetMy);
      rippleEnergy = Math.min(1.4, rippleEnergy + speed * 0.028);
    }
    prevTargetMx = targetMx;
    prevTargetMy = targetMy;
    hoverTarget = 1;
  }, { passive: true });

  section.addEventListener("pointerleave", () => {
    hoverTarget = 0;
  }, { passive: true });

  function syncState() {
    if (inView && isDark() && !isCoveredByProjects()) {
      if (!width || !height) resize();
      if (!rafId) {
        lastTs = 0;
        drawFrame(phase);
        rafId = requestAnimationFrame(step);
      }
    } else {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      lastTs = 0;
      hoverTarget = 0;
      hoverPower = 0;
      if (!isDark() && width && height) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }
  }

  if (window.__perfController) {
    window.__perfController.registerFastScroll(syncState);
  } else {
    window.addEventListener("scroll", syncState, { passive: true });
  }

  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((entries) => {
      inView = entries.some((e) => e.isIntersecting);
      syncState();
    }, { rootMargin: "160px 0px", threshold: 0.01 });
    io.observe(section);
  } else {
    inView = true;
  }

  const mo = new MutationObserver(() => syncState());
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  window.addEventListener("resize", () => {
    secRect = section.getBoundingClientRect();
    if (isDark()) {
      resize();
      drawFrame(phase);
    }
  }, { passive: true });
  syncState();
}

function initServicesCardSpotlight() {
  const grid = document.querySelector("#services .services-cards-grid-exact");
  if (!grid) return;

  let activeCard = null;
  let pendingX = 0;
  let pendingY = 0;
  let rect = null;
  let moveRaf = null;

  function flushSpotlight() {
    moveRaf = null;
    if (!activeCard || document.documentElement.getAttribute("data-theme") !== "dark") return;
    if (!rect) rect = activeCard.getBoundingClientRect();
    const x = Math.round(pendingX - rect.left);
    const y = Math.round(pendingY - rect.top);
    activeCard.style.setProperty("--srv-mx", `${x}px`);
    activeCard.style.setProperty("--srv-my", `${y}px`);
  }

  grid.addEventListener("pointerover", (e) => {
    const card = e.target && e.target.closest ? e.target.closest(".service-card-item") : null;
    if (card !== activeCard) {
      activeCard = card;
      rect = card ? card.getBoundingClientRect() : null;
    }
  }, { passive: true });

  grid.addEventListener("pointermove", (e) => {
    if (document.documentElement.getAttribute("data-theme") !== "dark") return;
    const card = e.target && e.target.closest ? e.target.closest(".service-card-item") : null;
    if (!card) return;
    if (card !== activeCard) {
      activeCard = card;
      rect = card.getBoundingClientRect();
    }
    pendingX = e.clientX;
    pendingY = e.clientY;
    if (!moveRaf) {
      moveRaf = requestAnimationFrame(flushSpotlight);
    }
  }, { passive: true });

  grid.addEventListener("pointerleave", () => {
    activeCard = null;
    rect = null;
  }, { passive: true });
}

function initServicesTypewriter() {
  const section = document.getElementById("services");
  const spans = Array.from(document.querySelectorAll("#services .srv-tw-text"));
  if (!section || !spans.length) return;

  const isDark = () => document.documentElement.getAttribute("data-theme") === "dark";

  const altPhrases = [
    "Fast, SEO-ready React & Next.js apps engineered to convert cleanly.",
    "Fluid 60fps iOS & Android apps powered by React Native and native APIs.",
    "Intelligent chatbots, RAG pipelines, and workflow automation systems.",
    "Resilient Node.js microservices, Redis caching, and rock-solid REST APIs.",
    "Automated CI/CD pipelines, Docker orchestration, and AWS scaling.",
    "Minimal dark & light design systems crafted for effortless usability."
  ];

  // Staggered asynchronous cadence per card so every card types at distinct times
  const schedules = [
    { delay: 140, typeMs: 22, eraseMs: 13, holdMs: 3600 },
    { delay: 640, typeMs: 25, eraseMs: 14, holdMs: 4300 },
    { delay: 1240, typeMs: 23, eraseMs: 13, holdMs: 3900 },
    { delay: 380, typeMs: 26, eraseMs: 15, holdMs: 4700 },
    { delay: 920, typeMs: 24, eraseMs: 14, holdMs: 4100 },
    { delay: 1540, typeMs: 25, eraseMs: 14, holdMs: 4500 }
  ];

  const states = spans.map((el, i) => {
    const baseText = (el.textContent || "").trim();
    const phrases = [baseText, altPhrases[i % altPhrases.length] || baseText];
    const cfg = schedules[i % schedules.length];
    return {
      el,
      baseText,
      phrases,
      cfg,
      phraseIdx: 0,
      charLen: baseText.length,
      renderedLen: baseText.length,
      mode: "wait-start",
      nextStepAt: 0
    };
  });

  let inView = false;
  let rafId = null;

  function restoreLightText() {
    for (let i = 0; i < states.length; i++) {
      const st = states[i];
      if (st.el.textContent !== st.baseText) {
        st.el.textContent = st.baseText;
      }
      st.phraseIdx = 0;
      st.charLen = st.baseText.length;
      st.renderedLen = st.baseText.length;
      st.mode = "wait-start";
    }
  }

  function resetDarkWaveStart(now) {
    for (let i = 0; i < states.length; i++) {
      const st = states[i];
      st.phraseIdx = 0;
      st.charLen = 0;
      st.renderedLen = -1;
      st.el.textContent = "";
      st.mode = "type";
      st.nextStepAt = now + st.cfg.delay;
    }
  }

  const isSrvTextBlocked = () => {
    const st = window.__heroAboutSplitState;
    if (!st || typeof st.projectsTopY !== "number") return false;
    const y = (window.__perfController && typeof window.__perfController.lastScrollY === "number")
      ? window.__perfController.lastScrollY
      : (window.pageYOffset || document.documentElement.scrollTop || 0);
    return y >= st.projectsTopY + 12 || y < st.servicesStartRiseY - 260;
  };

  let lastFlushAt = 0;
  function tick(now) {
    rafId = null;
    if (!inView || !isDark() || isSrvTextBlocked()) return;

    const pc = window.__perfController;
    if (pc && (pc.isScrolling || (pc.lastScrollAt && now - pc.lastScrollAt < 240))) {
      rafId = requestAnimationFrame(tick);
      return;
    }

    const canFlush = now - lastFlushAt >= (pc && pc.tier === "lite" ? 68 : 42);
    let flushed = false;
    for (let i = 0; i < states.length; i++) {
      const st = states[i];
      if (now < st.nextStepAt) continue;

      const target = st.phrases[st.phraseIdx];
      if (st.mode === "type") {
        if (st.charLen < target.length) {
          const steps = canFlush ? Math.min(target.length - st.charLen, 2) : 1;
          st.charLen += steps;
          st.nextStepAt = now + st.cfg.typeMs * steps;
        } else {
          st.mode = "hold";
          st.nextStepAt = now + st.cfg.holdMs;
        }
      } else if (st.mode === "hold") {
        st.mode = "erase";
        st.nextStepAt = now + st.cfg.eraseMs;
      } else if (st.mode === "erase") {
        if (st.charLen > 0) {
          const steps = canFlush ? Math.min(st.charLen, 2) : 1;
          st.charLen -= steps;
          st.nextStepAt = now + st.cfg.eraseMs * steps;
        } else {
          st.phraseIdx = (st.phraseIdx + 1) % st.phrases.length;
          st.mode = "type";
          st.nextStepAt = now + 260;
        }
      }

      if (canFlush && st.renderedLen !== st.charLen) {
        st.renderedLen = st.charLen;
        st.el.textContent = target.slice(0, st.charLen);
        flushed = true;
      }
    }
    if (flushed) lastFlushAt = now;

    rafId = requestAnimationFrame(tick);
  }

  function syncTypewriter() {
    if (!isDark()) {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      restoreLightText();
      return;
    }
    if (inView && !isSrvTextBlocked()) {
      if (!rafId) {
        const now = performance.now();
        if (states[0].mode === "wait-start") {
          resetDarkWaveStart(now);
        }
        rafId = requestAnimationFrame(tick);
      }
    } else if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  if (window.__perfController) window.__perfController.registerFastScroll(syncTypewriter);

  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((entries) => {
      const visible = entries.some((e) => e.isIntersecting);
      if (visible && !inView && isDark()) {
        resetDarkWaveStart(performance.now());
      }
      inView = visible;
      syncTypewriter();
    }, { threshold: 0.08 });
    io.observe(section);
  } else {
    inView = true;
  }

  const mo = new MutationObserver(() => {
    if (isDark() && inView) {
      resetDarkWaveStart(performance.now());
    }
    syncTypewriter();
  });
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  syncTypewriter();
}

/* ================================================================ */
/* PROJECTS SECTION: 60FPS WAVE BG + SWAPPABLE AUTO-CAROUSEL STAGE   */
/* ================================================================ */
function initProjectsWaveCanvas() {
  const section = document.getElementById("projectsHeroSplit") || document.getElementById("projects");
  const canvas = document.getElementById("projectsWaveCanvas");
  if (!section || !canvas) return;
  const ctx = canvas.getContext("2d", { alpha: true });
  if (!ctx) return;

  const isDark = () => document.documentElement.getAttribute("data-theme") === "dark";
  let width = 0, height = 0, dpr = 1, rafId = null, inView = false, lastTs = 0, phase = 0;
  let hoverTarget = 0, hoverPower = 0, rippleBoost = 0;
  let targetMx = 0, targetMy = 0, curMx = 0, curMy = 0, prevTargetMx = 0, prevTargetMy = 0;
  let secRect = null;

  // Clean, fluid 3D Perspective Horizon Mesh + Upper Harmonic Ribbon + Floating Stardust Motes
  const TOP_COLS = 96, TOP_ROWS = 16, TOP_COUNT = TOP_COLS * TOP_ROWS;
  const BOT_COLS = 128, BOT_ROWS = 22, BOT_COUNT = BOT_COLS * BOT_ROWS;
  const AMB_COUNT = 54;
  const topU = new Float32Array(TOP_COUNT), topV = new Float32Array(TOP_COUNT), topFade = new Float32Array(TOP_COUNT);
  let k = 0;
  for (let r = 0; r < TOP_ROWS; r++) {
    const v = r / (TOP_ROWS - 1), ve = Math.sin(v * Math.PI);
    for (let c = 0; c < TOP_COLS; c++) {
      const u = c / (TOP_COLS - 1);
      topU[k] = u; topV[k] = v;
      topFade[k] = Math.max(0, ve * Math.min(1, u / 0.14) * Math.min(1, (1.03 - u) / 0.14));
      k++;
    }
  }
  const botU = new Float32Array(BOT_COUNT), botV = new Float32Array(BOT_COUNT), botFade = new Float32Array(BOT_COUNT);
  k = 0;
  for (let r = 0; r < BOT_ROWS; r++) {
    const v = r / (BOT_ROWS - 1), ve = Math.sin(v * Math.PI);
    for (let c = 0; c < BOT_COLS; c++) {
      const u = c / (BOT_COLS - 1);
      botU[k] = u; botV[k] = v;
      botFade[k] = Math.max(0, (0.28 + 0.72 * ve) * Math.min(1, (u + 0.03) / 0.1) * Math.min(1, (1.03 - u) / 0.1));
      k++;
    }
  }
  const ambX = new Float32Array(AMB_COUNT), ambY = new Float32Array(AMB_COUNT), ambVx = new Float32Array(AMB_COUNT), ambVy = new Float32Array(AMB_COUNT), ambPh = new Float32Array(AMB_COUNT);
  for (let i = 0; i < AMB_COUNT; i++) {
    ambX[i] = ((i * 73 + 19) % 100) / 100;
    ambY[i] = 0.12 + (((i * 41 + 7) % 100) / 100) * 0.74;
    ambVx[i] = (i % 2 === 0 ? 1 : -1) * (0.008 + (i % 5) * 0.0028);
    ambVy[i] = -0.005 - (i % 4) * 0.0022;
    ambPh[i] = i * 0.618;
  }

  const BUCKET_ALPHAS = [0.16, 0.34, 0.58, 0.9];
  const CAP = 4400;
  const bx = [new Float32Array(CAP), new Float32Array(CAP), new Float32Array(CAP), new Float32Array(CAP)];
  const by = [new Float32Array(CAP), new Float32Array(CAP), new Float32Array(CAP), new Float32Array(CAP)];
  const bs = [new Float32Array(CAP), new Float32Array(CAP), new Float32Array(CAP), new Float32Array(CAP)];
  const bn = new Int32Array(4);

  function resize() {
    const rect = section.getBoundingClientRect();
    secRect = rect;
    const w = Math.max(1, Math.round(rect.width || window.innerWidth));
    const h = Math.max(1, Math.round(rect.height || window.innerHeight));
    const pc = window.__perfController;
    const nextDpr = pc ? pc.getDprCap() : Math.min(window.devicePixelRatio || 1, 1.35);
    if (w === width && h === height && nextDpr === dpr) return;
    width = w; height = h; dpr = nextDpr;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }

  function pushDot(x, y, sz, alpha) {
    if (alpha < 0.07) return;
    const bi = alpha < 0.24 ? 0 : alpha < 0.44 ? 1 : alpha < 0.68 ? 2 : 3;
    const idx = bn[bi];
    if (idx >= CAP) return;
    bx[bi][idx] = x; by[bi][idx] = y; bs[bi][idx] = sz; bn[bi] = idx + 1;
  }

  function drawFrame(p) {
    if (!width || !height) resize();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    bn[0] = bn[1] = bn[2] = bn[3] = 0;

    const pc = window.__perfController;
    const isLite = !!(pc && (pc.tier === "lite" || (pc.tier === "balanced" && pc.isScrolling)));
    const stepInc = isLite ? 2 : 1;
    const sizeScale = isLite ? 1.24 : 1;

    const hp = hoverPower;
    const mx = curMx;
    const my = curMy;
    const rad = Math.max(150, Math.min(240, width * 0.16));
    const radSq = rad * rad;
    const invRad = 1 / rad;
    const boost = 1 + rippleBoost * 0.48;

    for (let i = 0; i < TOP_COUNT; i += stepInc) {
      const f = topFade[i];
      if (f <= 0.04) continue;
      const u = topU[i], v = topV[i];
      const depth = 0.88 + v * 0.22;
      const w1 = Math.sin(u * 4.6 - p * 0.78 + v * 2.5);
      const w2 = Math.cos(u * 7.8 + v * 3.1 - p * 0.46);
      let x = width * (0.5 + (u - 0.5) * depth) + w2 * 12;
      let y = height * (0.042 + 0.048 * Math.sin(u * 2.8 + p * 0.25)) + (v - 0.5) * (height * 0.12) + (w1 * 0.65 + w2 * 0.35) * (height * 0.038);
      const ridge = Math.max(0, 0.5 + 0.5 * w1);
      let sz = (0.95 + ridge * 0.9) * sizeScale;
      let al = f * (0.16 + 0.54 * (ridge * Math.sqrt(ridge)));
      if (hp > 0.01) {
        const dx = x - mx, dy = y - my, d2 = dx * dx + dy * dy;
        if (d2 < radSq) {
          const dist = Math.sqrt(d2);
          const falloff = Math.pow(1 - dist * invRad, 1.75) * hp;
          const swell = Math.sin(dist * 0.055 - p * 4.2) * 10 * falloff * boost;
          const push = (14 * falloff * boost) / Math.max(18, dist);
          x += dx * push;
          y += dy * push - 14 * falloff * boost + swell;
          sz += falloff * 1.05;
          al = Math.min(0.98, al + falloff * 0.52);
        }
      }
      pushDot(x, y, sz, al);
    }

    for (let i = 0; i < BOT_COUNT; i += stepInc) {
      const f = botFade[i];
      if (f <= 0.04) continue;
      const u = botU[i], v = botV[i];
      const depth = 0.84 + v * 0.3;
      const wA = Math.sin(u * 5.2 + p * 0.86 - v * 2.8);
      const wB = Math.cos(u * 8.6 - p * 0.48 + v * 3.1);
      let x = width * (0.5 + (u - 0.5) * depth) + wB * 14;
      let y = height * (0.905 - 0.03 * Math.sin(u * 3.1 - p * 0.3)) + (v - 0.5) * (height * 0.145) + (wA * 0.64 + wB * 0.36) * (height * 0.052);
      const crest = Math.max(0, 0.5 + 0.5 * wA);
      let sz = ((0.95 + v * 0.3) + crest * 1.0) * sizeScale;
      let al = f * (0.18 + 0.72 * (crest * Math.sqrt(crest)));
      if (hp > 0.01) {
        const dx = x - mx, dy = y - my, d2 = dx * dx + dy * dy;
        if (d2 < radSq) {
          const dist = Math.sqrt(d2);
          const falloff = Math.pow(1 - dist * invRad, 1.75) * hp;
          const swell = Math.sin(dist * 0.055 - p * 4.2) * 11 * falloff * boost;
          const push = (16 * falloff * boost) / Math.max(18, dist);
          x += dx * push;
          y += dy * push - 16 * falloff * boost + swell;
          sz += falloff * 1.15;
          al = Math.min(0.98, al + falloff * 0.55);
        }
      }
      pushDot(x, y, sz, al);
    }

    for (let i = 0; i < AMB_COUNT; i++) {
      let ax = ((ambX[i] + p * ambVx[i]) % 1 + 1) % 1 * width;
      let ay = ((ambY[i] + p * ambVy[i]) % 1 + 1) % 1 * height;
      const pulse = 0.5 + 0.5 * Math.sin(p * 1.4 + ambPh[i]);
      let sz = 1.0 + pulse * 0.75;
      let al = 0.1 + pulse * 0.24;
      if (hp > 0.01) {
        const dx = ax - mx, dy = ay - my, d2 = dx * dx + dy * dy;
        if (d2 < radSq) {
          const falloff = (1 - Math.sqrt(d2) * invRad) * hp;
          ax += dx * 0.08 * falloff;
          ay += dy * 0.08 * falloff;
          sz += falloff * 0.9;
          al = Math.min(0.9, al + falloff * 0.45);
        }
      }
      pushDot(ax, ay, sz, al);
    }

    for (let b = 0; b < 4; b++) {
      const count = bn[b];
      if (!count) continue;
      ctx.fillStyle = `rgba(255, 255, 255, ${BUCKET_ALPHAS[b]})`;
      ctx.beginPath();
      const xs = bx[b], ys = by[b], ss = bs[b];
      for (let j = 0; j < count; j++) {
        const s = ss[j];
        ctx.rect(xs[j] - s * 0.5, ys[j] - s * 0.5, s, s);
      }
      ctx.fill();
    }
  }

  let prjWaveSkip = false;
  function step(ts) {
    rafId = null;
    if (!inView || !isDark()) return;
    const pc = window.__perfController;
    if (pc && (pc.isScrolling || pc.tier !== "normal") && hoverTarget === 0) {
      prjWaveSkip = !prjWaveSkip;
      if (prjWaveSkip) {
        rafId = requestAnimationFrame(step);
        return;
      }
    } else {
      prjWaveSkip = false;
    }
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.065, Math.max(0.001, (ts - lastTs) * 0.001));
    lastTs = ts;
    phase += dt * 1.25;
    const kLerp = 1 - Math.exp(-dt * 9.5);
    hoverPower += (hoverTarget - hoverPower) * (1 - Math.exp(-dt * 6.5));
    curMx += (targetMx - curMx) * kLerp;
    curMy += (targetMy - curMy) * kLerp;
    rippleBoost *= Math.exp(-dt * 4.5);
    drawFrame(phase);
    window.__projectsWaveState = { width, height, hoverPower: +hoverPower.toFixed(3), curMx: Math.round(curMx), curMy: Math.round(curMy) };
    rafId = requestAnimationFrame(step);
  }

  section.addEventListener("pointerenter", () => {
    secRect = section.getBoundingClientRect();
  }, { passive: true });

  window.addEventListener("pointermove", (e) => {
    if (!inView || !isDark()) return;
    if (!secRect) secRect = section.getBoundingClientRect();
    const x = e.clientX - secRect.left;
    const y = e.clientY - secRect.top;
    if (x < 0 || x > secRect.width || y < 0 || y > secRect.height) {
      hoverTarget = 0;
      return;
    }
    targetMx = x;
    targetMy = y;
    if (!hoverTarget) { curMx = targetMx; curMy = targetMy; }
    const speed = Math.hypot(targetMx - prevTargetMx, targetMy - prevTargetMy);
    rippleBoost = Math.min(1.4, rippleBoost + Math.min(0.45, speed * 0.012));
    prevTargetMx = targetMx;
    prevTargetMy = targetMy;
    hoverTarget = 1;
  }, { passive: true });

  document.addEventListener("pointerleave", () => {
    hoverTarget = 0;
  }, { passive: true });

  function syncState() {
    if (inView && isDark()) {
      if (!width || !height) resize();
      if (!rafId) {
        lastTs = 0;
        drawFrame(phase);
        rafId = requestAnimationFrame(step);
      }
    } else {
      if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
      lastTs = 0;
      if (!isDark() && width && height) ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }

  if ("IntersectionObserver" in window) {
    new IntersectionObserver((entries) => {
      inView = entries.some((e) => e.isIntersecting);
      syncState();
    }, { rootMargin: "160px 0px", threshold: 0.01 }).observe(section);
  } else {
    inView = true;
  }

  new MutationObserver(() => syncState()).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  window.addEventListener("resize", () => { if (isDark()) { resize(); drawFrame(phase); } }, { passive: true });
  syncState();
}

function initProjectShowcase() {
  const card = document.getElementById("projectShowcaseCard");
  const slide = document.getElementById("projectShowcaseSlide");
  const prevBtn = document.getElementById("showcasePrevBtn");
  const nextBtn = document.getElementById("showcaseNextBtn");
  const dotsWrap = document.getElementById("showcaseDots");
  const titleEl = document.getElementById("showcaseTitle");
  const descEl = document.getElementById("showcaseDesc");
  const iconEl = document.getElementById("showcaseIconEl");
  const highlightsEl = document.getElementById("showcaseHighlights");
  const liveLink = document.getElementById("showcaseLiveLink");
  const githubLink = document.getElementById("showcaseGithubLink");
  const laptopImg = document.getElementById("showcaseLaptopImg");
  const phoneImg = document.getElementById("showcasePhoneImg");
  if (!card || !slide || !titleEl || !descEl || !laptopImg || !phoneImg) return;

  const leftCol = document.getElementById("projectsLeftCol");
  const leftBadge = document.getElementById("projectsBadgeText");
  const leftTitle = document.getElementById("projectsLeftTitle");
  const leftRole = document.getElementById("projectsTypedRole");
  const leftDesc = document.getElementById("projectsLeftDesc");
  const techRow = document.querySelector("#projects .projects-tech-tiles");
  const techTilesAll = document.querySelectorAll(".proj-tech-tile");

  const projects = [
    {
      title: "FOREVER E-Commerce",
      desc: "Fashion-only marketplace with Customer, Seller, Admin & Delivery apps, featuring AI Visual Search & Smart Shopping.",
      leftBadge: "E-Commerce • Featured Build",
      leftStrong: "FOREVER",
      leftAccent: "Smart Fashion.",
      leftRole: "Multi-Role Marketplace & Visual AI",
      leftDesc: "Fashion-only marketplace uniting Customer, Seller, Admin & Delivery apps with CLIP + Qdrant visual search and NLP shopping.",
      tileIndex: 0,
      icon: "fas fa-shopping-cart",
      img: "images/project-forever.png",
      live: "https://forever2-one.vercel.app/",
      github: "https://github.com/VedantWagh123/New_Ecommerce.git",
      chips: [
        { icon: "far fa-image", label: "Visual Search (CLIP + Qdrant)" },
        { icon: "fas fa-sparkles", label: "AI Shopping (NLP)" },
        { icon: "fas fa-layer-group", label: "Multi-Role Marketplace" },
        { icon: "fas fa-route", label: "Warehouse & Hub Routing" }
      ]
    },
    {
      title: "InsiderJobs Platform",
      desc: "Centralized job portal with AI-powered resume analysis, Qdrant vector job matching, and real-time candidate tracking.",
      leftBadge: "Full Stack • AI Recruitment",
      leftStrong: "InsiderJobs",
      leftAccent: "Vector Hiring.",
      leftRole: "Qdrant Vector Search & Gemini AI",
      leftDesc: "Centralized job portal with AI-powered resume scoring, Qdrant semantic job matching, and real-time candidate tracking.",
      tileIndex: 1,
      icon: "fas fa-briefcase",
      img: "images/project-insiderjobs.png",
      live: "https://job-portal-insiders.vercel.app/",
      github: "https://github.com/VedantWagh123/jobportal.git",
      chips: [
        { icon: "fas fa-bullseye", label: "Qdrant Vector Matching" },
        { icon: "fas fa-robot", label: "Gemini AI Resume Score" },
        { icon: "fab fa-react", label: "React + Node.js + MongoDB" },
        { icon: "fas fa-users", label: "Recruiter & Candidate Portals" }
      ]
    },
    {
      title: "SkillSet India",
      desc: "National AI-driven platform bridging the skill demand-supply gap with district-level insights and training integration.",
      leftBadge: "GovTech • Skill Intelligence",
      leftStrong: "SkillSet India",
      leftAccent: "National AI.",
      leftRole: "District Analytics & ML Forecasting",
      leftDesc: "National AI-driven platform bridging the skill demand-supply gap with district-level insights and training integration.",
      tileIndex: 3,
      icon: "fas fa-layer-group",
      img: "images/project-skillset.png",
      live: "https://admin-insidersskillsetindia-lake.vercel.app/login",
      github: "https://github.com/VedantWagh123",
      chips: [
        { icon: "fas fa-chart-line", label: "District Skill Analytics" },
        { icon: "fab fa-python", label: "Python + Gemini AI" },
        { icon: "fas fa-code", label: "Next.js + MongoDB" },
        { icon: "fas fa-shield-alt", label: "GovTech Intelligence" }
      ]
    },
    {
      title: "PulseSound Music",
      desc: "Offline & streaming mobile music application with smart audio search, custom playlists, and equalizer controls.",
      leftBadge: "Mobile App • Audio Engine",
      leftStrong: "PulseSound",
      leftAccent: "Studio Audio.",
      leftRole: "React Native & Offline Streaming",
      leftDesc: "Offline & streaming mobile music application with smart audio search, custom playlists, and equalizer controls.",
      tileIndex: 4,
      icon: "fas fa-music",
      img: "images/project-pulsesound.png",
      live: "https://pulsesound-app.vercel.app",
      github: "https://github.com/VedantWagh123/pulseSound.git",
      chips: [
        { icon: "fab fa-react", label: "React Native Audio Engine" },
        { icon: "fas fa-sliders-h", label: "Custom EQ & Playlists" },
        { icon: "fas fa-bolt", label: "Offline Cache & Sync" },
        { icon: "fab fa-node-js", label: "Node.js Media API" }
      ]
    }
  ];

  let curIndex = 0;
  let inView = false;
  let isHovered = false;
  let isDragging = false;
  let isSwapping = false;
  let autoTimer = null;
  let cardRect = null;
  let spotRaf = null;
  let spotX = 0, spotY = 0;

  function updateDots() {
    if (!dotsWrap) return;
    const btns = dotsWrap.querySelectorAll(".showcase-dot");
    btns.forEach((btn, idx) => {
      const active = idx === curIndex;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });
  }

  let typeRafId = null;

  function setLeftInstant(p) {
    if (typeRafId) { cancelAnimationFrame(typeRafId); typeRafId = null; }
    if (leftBadge) leftBadge.textContent = p.leftBadge;
    if (leftTitle) {
      leftTitle.innerHTML = `<span class="proj-title-strong">${p.leftStrong}</span><br><span class="proj-title-accent">${p.leftAccent}</span>`;
    }
    if (leftRole) leftRole.textContent = p.leftRole;
    if (leftDesc) leftDesc.textContent = p.leftDesc;
    window.__projectTypewriterState = {
      typing: false,
      targetHeading: `${p.leftStrong} ${p.leftAccent}`,
      titleLen: (p.leftStrong + p.leftAccent).length,
      roleLen: p.leftRole.length,
      descLen: p.leftDesc.length
    };
  }

  function startLeftTypewriter(p) {
    if (typeRafId) { cancelAnimationFrame(typeRafId); typeRafId = null; }
    const start = performance.now();
    const TOTAL_MS = 2350;
    const easeOutQuad = (v) => 1 - (1 - v) * (1 - v);

    if (leftBadge) leftBadge.textContent = "";
    if (leftTitle) leftTitle.innerHTML = `<span class="proj-title-strong"></span><span class="proj-tw-caret" aria-hidden="true">|</span>`;
    if (leftRole) leftRole.textContent = "";
    if (leftDesc) leftDesc.textContent = "";

    const tick = (now) => {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / TOTAL_MS);

      const bProg = easeOutQuad(Math.min(1, elapsed / 620));
      const bCount = Math.floor(bProg * p.leftBadge.length);
      if (leftBadge) leftBadge.textContent = p.leftBadge.slice(0, bCount);

      const tProg = easeOutQuad(Math.min(1, Math.max(0, (elapsed - 120) / 1080)));
      const fullTitleLen = p.leftStrong.length + p.leftAccent.length;
      const tChars = Math.floor(tProg * fullTitleLen);
      if (leftTitle) {
        if (tChars <= p.leftStrong.length) {
          const sTxt = p.leftStrong.slice(0, tChars);
          leftTitle.innerHTML = `<span class="proj-title-strong">${sTxt}</span>${tProg < 1 ? '<span class="proj-tw-caret" aria-hidden="true">|</span>' : ''}`;
        } else {
          const aTxt = p.leftAccent.slice(0, tChars - p.leftStrong.length);
          leftTitle.innerHTML = `<span class="proj-title-strong">${p.leftStrong}</span><br><span class="proj-title-accent">${aTxt}</span>${tProg < 1 ? '<span class="proj-tw-caret" aria-hidden="true">|</span>' : ''}`;
        }
      }

      const rProg = easeOutQuad(Math.min(1, Math.max(0, (elapsed - 540) / 1020)));
      const rChars = Math.floor(rProg * p.leftRole.length);
      if (leftRole) leftRole.textContent = p.leftRole.slice(0, rChars);

      const dProg = easeOutQuad(Math.min(1, Math.max(0, (elapsed - 880) / 1470)));
      const dChars = Math.floor(dProg * p.leftDesc.length);
      if (leftDesc) leftDesc.textContent = p.leftDesc.slice(0, dChars);

      window.__projectTypewriterState = {
        typing: t < 1,
        targetHeading: `${p.leftStrong} ${p.leftAccent}`,
        titleLen: tChars,
        roleLen: rChars,
        descLen: dChars
      };

      if (t < 1) {
        typeRafId = requestAnimationFrame(tick);
      } else {
        typeRafId = null;
        setLeftInstant(p);
      }
    };

    typeRafId = requestAnimationFrame(tick);
  }

  function applyProjectData(p, animateType) {
    titleEl.textContent = p.title;
    descEl.textContent = p.desc;
    if (iconEl) iconEl.className = p.icon;
    if (liveLink) liveLink.href = p.live;
    if (githubLink) githubLink.href = p.github;
    laptopImg.src = p.img;
    laptopImg.alt = `${p.title} Desktop Preview`;
    phoneImg.src = p.img;
    phoneImg.alt = `${p.title} Mobile Preview`;
    if (highlightsEl) {
      highlightsEl.innerHTML = p.chips
        .map((c) => `<div class="showcase-chip"><i class="${c.icon}"></i><span>${c.label}</span></div>`)
        .join("");
    }
    if (animateType) {
      startLeftTypewriter(p);
    } else {
      setLeftInstant(p);
    }
    if (techTilesAll.length) {
      techTilesAll.forEach((tile, idx) => tile.classList.toggle("is-active", idx === p.tileIndex));
    }
    updateDots();
    window.__projectShowcaseState = {
      index: curIndex,
      title: p.title,
      leftHeading: `${p.leftStrong} ${p.leftAccent}`,
      total: projects.length
    };
  }

  let hasConstructed = false;
  let isConstructing = false;
  let constructTimer = null;
  const constructSvg = document.getElementById("showcaseConstructSvg");

  function syncConstructSvgGeometry() {
    if (!constructSvg) return;
    const w = Math.max(120, Math.round(card.clientWidth || card.offsetWidth || 760));
    const h = Math.max(120, Math.round(card.clientHeight || card.offsetHeight || 440));
    const rad = Math.max(12, Math.round(parseFloat(getComputedStyle(card).borderTopLeftRadius) || 30));
    const inset = 1.5;
    const rx = Math.max(8, rad - inset);
    constructSvg.setAttribute("viewBox", `0 0 ${w} ${h}`);
    constructSvg.querySelectorAll("rect").forEach((rect) => {
      rect.setAttribute("x", String(inset));
      rect.setAttribute("y", String(inset));
      rect.setAttribute("width", String(Math.max(40, w - inset * 2)));
      rect.setAttribute("height", String(Math.max(40, h - inset * 2)));
      rect.setAttribute("rx", String(rx));
      rect.setAttribute("ry", String(rx));
    });
  }

  function finishConstruction() {
    if (constructTimer) { clearTimeout(constructTimer); constructTimer = null; }
    isConstructing = false;
    hasConstructed = true;
    card.setAttribute("data-construct", "done");
    window.__projectShowcaseConstructState = "done";
    if (techRow) techRow.classList.add("is-colorized");
    scheduleAutoSwap();
  }

  function startConstruction() {
    if (hasConstructed || isConstructing) return;
    isConstructing = true;
    hasConstructed = true;
    if (autoTimer) { clearInterval(autoTimer); autoTimer = null; }
    if (techRow) techRow.classList.remove("is-colorized");
    syncConstructSvgGeometry();
    card.setAttribute("data-construct", "idle");
    void card.offsetWidth;
    card.setAttribute("data-construct", "running");
    window.__projectShowcaseConstructState = "running";
    constructTimer = setTimeout(() => {
      finishConstruction();
    }, 4900);
  }

  window.__projectShowcaseConstructState = card.getAttribute("data-construct") || "idle";
  window.__projectShowcaseFinishConstruct = finishConstruction;
  window.__projectShowcaseReplayConstruct = () => {
    hasConstructed = false;
    isConstructing = false;
    if (constructTimer) { clearTimeout(constructTimer); constructTimer = null; }
    startConstruction();
  };

  function goToSlide(nextIdx, dir) {
    if (isConstructing) finishConstruction();
    if (isSwapping) return;
    const targetIdx = ((nextIdx % projects.length) + projects.length) % projects.length;
    if (targetIdx === curIndex) return;
    const direction = dir || (targetIdx > curIndex ? 1 : -1);

    isSwapping = true;
    slide.style.setProperty("--swap-out-x", `${direction < 0 ? 34 : -34}px`);
    slide.style.setProperty("--swap-in-x", `${direction < 0 ? -34 : 34}px`);
    slide.style.transform = "";
    slide.style.opacity = "";
    slide.classList.add("is-swapping-out");

    setTimeout(() => {
      curIndex = targetIdx;
      applyProjectData(projects[curIndex], true);
      slide.classList.remove("is-swapping-out");
      slide.classList.add("is-swapping-in");
      void slide.offsetWidth;
      slide.classList.remove("is-swapping-in");
      setTimeout(() => {
        isSwapping = false;
      }, 420);
    }, 185);
  }

  function scheduleAutoSwap() {
    if (autoTimer) { clearInterval(autoTimer); autoTimer = null; }
    if (!inView || isConstructing || isHovered || isDragging || document.hidden) return;
    autoTimer = setInterval(() => {
      if (inView && !isConstructing && !isHovered && !isDragging && !isSwapping && !document.hidden) {
        goToSlide(curIndex + 1, 1);
      }
    }, 6500);
  }

  applyProjectData(projects[0], false);
  window.__projectShowcaseGoTo = (idx, dir) => { goToSlide(idx, dir); scheduleAutoSwap(); };

  const exploreProjectsBtn = document.getElementById("exploreProjectsBtn");
  if (exploreProjectsBtn) {
    exploreProjectsBtn.addEventListener("click", () => {
      goToSlide(curIndex + 1, 1);
      scheduleAutoSwap();
    });
  }

  // Wire left-column 5 tech icon tiles to jump to matching showcase slide
  const techTiles = document.querySelectorAll(".proj-tech-tile[data-slide-target]");
  techTiles.forEach((tile) => {
    tile.addEventListener("click", () => {
      const idx = parseInt(tile.getAttribute("data-slide-target"), 10);
      techTiles.forEach((t) => t.classList.remove("is-active"));
      tile.classList.add("is-active");
      if (!isNaN(idx) && idx !== curIndex) {
        goToSlide(idx, idx > curIndex ? 1 : -1);
        scheduleAutoSwap();
      }
    });
  });

  if (prevBtn) prevBtn.addEventListener("click", () => { goToSlide(curIndex - 1, -1); scheduleAutoSwap(); });
  if (nextBtn) nextBtn.addEventListener("click", () => { goToSlide(curIndex + 1, 1); scheduleAutoSwap(); });
  if (dotsWrap) {
    dotsWrap.querySelectorAll(".showcase-dot").forEach((dot) => {
      dot.addEventListener("click", () => {
        const idx = parseInt(dot.getAttribute("data-slide"), 10);
        if (!isNaN(idx) && idx !== curIndex) {
          goToSlide(idx, idx > curIndex ? 1 : -1);
          scheduleAutoSwap();
        }
      });
    });
  }

  // Interactive cursor spotlight & auto-swap pause on hover
  const laptopFrame = card.querySelector(".showcase-laptop-frame");
  if (laptopFrame) {
    laptopFrame.addEventListener("pointerenter", () => {
      card.classList.add("is-laptop-hovered");
    }, { passive: true });
    laptopFrame.addEventListener("pointerleave", () => {
      card.classList.remove("is-laptop-hovered");
    }, { passive: true });
  }

  card.addEventListener("pointerenter", () => {
    isHovered = true;
    cardRect = card.getBoundingClientRect();
    scheduleAutoSwap();
  }, { passive: true });

  card.addEventListener("pointermove", (e) => {
    if (document.documentElement.getAttribute("data-theme") !== "dark") return;
    if (!cardRect) cardRect = card.getBoundingClientRect();
    spotX = e.clientX - cardRect.left;
    spotY = e.clientY - cardRect.top;
    if (!spotRaf) {
      spotRaf = requestAnimationFrame(() => {
        spotRaf = null;
        card.style.setProperty("--proj-mx", `${Math.round(spotX)}px`);
        card.style.setProperty("--proj-my", `${Math.round(spotY)}px`);
      });
    }
  }, { passive: true });

  card.addEventListener("pointerleave", () => {
    isHovered = false;
    cardRect = null;
    scheduleAutoSwap();
  }, { passive: true });

  // Smooth horizontal swipe / drag to swap project slides
  let downX = 0, downY = 0, swipeDx = 0, lockedHorizontal = false, pointerId = null;
  card.addEventListener("pointerdown", (e) => {
    if (e.target && e.target.closest && e.target.closest("a, button")) return;
    if (e.button !== undefined && e.button !== 0 && e.pointerType === "mouse") return;
    isDragging = true;
    lockedHorizontal = false;
    pointerId = e.pointerId;
    downX = e.clientX;
    downY = e.clientY;
    swipeDx = 0;
    scheduleAutoSwap();
  });

  window.addEventListener("pointermove", (e) => {
    if (!isDragging || (pointerId !== null && e.pointerId !== undefined && e.pointerId !== pointerId)) return;
    const dx = e.clientX - downX;
    const dy = e.clientY - downY;
    if (!lockedHorizontal) {
      if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
        lockedHorizontal = true;
        slide.classList.add("is-dragging");
      } else if (Math.abs(dy) > 12) {
        isDragging = false;
        slide.classList.remove("is-dragging");
        scheduleAutoSwap();
        return;
      } else {
        return;
      }
    }
    swipeDx = Math.max(-140, Math.min(140, dx));
    slide.style.transform = `translate3d(${(swipeDx * 0.48).toFixed(1)}px, 0, 0)`;
    slide.style.opacity = Math.max(0.55, 1 - Math.abs(swipeDx) / 260).toFixed(3);
  }, { passive: true });

  const endSwipe = (e) => {
    if (!isDragging || (pointerId !== null && e.pointerId !== undefined && e.pointerId !== pointerId)) return;
    isDragging = false;
    pointerId = null;
    slide.classList.remove("is-dragging");
    if (lockedHorizontal && Math.abs(swipeDx) > 45) {
      const dir = swipeDx < 0 ? 1 : -1;
      goToSlide(curIndex + dir, dir);
    } else {
      slide.style.transform = "";
      slide.style.opacity = "";
    }
    lockedHorizontal = false;
    swipeDx = 0;
    scheduleAutoSwap();
  };
  window.addEventListener("pointerup", endSwipe);
  window.addEventListener("pointercancel", endSwipe);

  if ("IntersectionObserver" in window) {
    new IntersectionObserver((entries) => {
      for (let i = 0; i < entries.length; i++) {
        const entry = entries[i];
        inView = entry.isIntersecting;
        if (entry.isIntersecting && entry.intersectionRatio >= 0.2 && !hasConstructed && !isConstructing) {
          startConstruction();
        }
      }
      scheduleAutoSwap();
    }, { threshold: [0, 0.2, 0.4] }).observe(card);
  } else {
    inView = true;
    finishConstruction();
  }
  document.addEventListener("visibilitychange", scheduleAutoSwap);
}

function initServicesWorkspaceVideo() {
  const video = document.getElementById("servicesWorkspaceVideo");
  const servicesSection = document.getElementById("services");
  if (!video || !servicesSection) return;

  video.muted = true;
  video.defaultMuted = true;
  video.loop = true;
  video.playsInline = true;

  let isNearOrVisible = false;
  let playRequested = false;
  let lastWantPlay = null;

  const isDarkModeActive = () =>
    document.documentElement.getAttribute("data-theme") === "dark";

  const shouldRunVideo = (yOverride) => {
    if (document.hidden) return false;
    if (isDarkModeActive()) {
      const st = window.__heroAboutSplitState;
      const y = typeof yOverride === "number"
        ? yOverride
        : ((window.__perfController && typeof window.__perfController.lastScrollY === "number")
          ? window.__perfController.lastScrollY
          : (window.pageYOffset || document.documentElement.scrollTop || 0));
      if (st && typeof st.servicesStartRiseY === "number" && typeof st.projectsTopY === "number") {
        // Only decode frames while Services is rising, pinned, or releasing — pause once covered by #projects
        return y >= st.servicesStartRiseY - 220 && y < st.projectsTopY - 6;
      }
    }
    return isNearOrVisible;
  };

  const publishVideoState = (pausedHint) => {
    window.__servicesWorkspaceVideoState = {
      paused: typeof pausedHint === "boolean" ? pausedHint : video.paused,
      readyState: video.readyState,
      videoWidth: video.videoWidth,
      videoHeight: video.videoHeight,
      currentTime: Math.round((video.currentTime || 0) * 100) / 100
    };
  };

  const syncPlayback = (yOverride, forcePublish) => {
    const wantPlay = shouldRunVideo(yOverride);
    if (wantPlay === lastWantPlay && !forcePublish) return;
    lastWantPlay = wantPlay;
    if (wantPlay) {
      if (video.preload !== "auto") {
        video.preload = "auto";
      }
      if (video.paused && !playRequested) {
        playRequested = true;
        const p = video.play();
        if (p && typeof p.then === "function") {
          p.then(() => {
            playRequested = false;
            publishVideoState(false);
          }).catch(() => {
            playRequested = false;
          });
        } else {
          playRequested = false;
        }
      }
    } else if (!video.paused) {
      video.pause();
    }
    publishVideoState(!wantPlay ? true : video.paused);
  };

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(
      (entries) => {
        for (let i = 0; i < entries.length; i++) {
          if (entries[i].target === servicesSection) {
            isNearOrVisible = entries[i].isIntersecting;
          }
        }
        syncPlayback(undefined, true);
      },
      { rootMargin: "220px 0px" }
    ).observe(servicesSection);
  } else {
    isNearOrVisible = true;
  }

  let scrollSyncRaf = null;
  const scheduleSync = () => {
    if (scrollSyncRaf) return;
    scrollSyncRaf = requestAnimationFrame(() => {
      scrollSyncRaf = null;
      syncPlayback();
    });
  };

  if (window.__perfController) {
    window.__perfController.registerFastScroll((y) => syncPlayback(y, false));
  } else {
    window.addEventListener("scroll", scheduleSync, { passive: true });
  }
  document.addEventListener("visibilitychange", () => syncPlayback(undefined, true));
  video.addEventListener("loadedmetadata", () => syncPlayback(undefined, true), { passive: true });
  video.addEventListener("canplay", () => syncPlayback(undefined, true), { passive: true });
  syncPlayback(undefined, true);
}

function initServicesAndPreview() {
  if (typeof initHeroAboutSplitMerge === 'function') {
    initHeroAboutSplitMerge();
  }
  if (typeof initServicesWorkspaceVideo === 'function') {
    initServicesWorkspaceVideo();
  }
  if (typeof initThemeToggle === 'function') {
    initThemeToggle();
  }
  if (typeof initHeroLeftFlexibleDrag === 'function') {
    initHeroLeftFlexibleDrag();
  }
  if (typeof initHeroStageSmoothMotion === 'function') {
    initHeroStageSmoothMotion();
  }
  if (typeof initHeroRisingBg === 'function') {
    initHeroRisingBg();
  }
  if (typeof initHeroHalftoneDots === 'function') {
    initHeroHalftoneDots();
  }
  if (typeof initHeroStatsCounting === 'function') {
    initHeroStatsCounting();
  }
  if (typeof initHeroFaceShades === 'function') {
    initHeroFaceShades();
  }
  if (typeof initAboutDevTypingHover === 'function') {
    initAboutDevTypingHover();
  }
  if (typeof initExperienceTimelineScroll === 'function') {
    initExperienceTimelineScroll();
  }
  if (typeof initDraggableProjectPreview === 'function') {
    initDraggableProjectPreview();
  }
  if (typeof initServicesDarkWave === 'function') {
    initServicesDarkWave();
  }
  if (typeof initServicesCardSpotlight === 'function') {
    initServicesCardSpotlight();
  }
  if (typeof initServicesTypewriter === 'function') {
    initServicesTypewriter();
  }
  if (typeof initProjectsWaveCanvas === 'function') {
    initProjectsWaveCanvas();
  }
  if (typeof initProjectShowcase === 'function') {
    initProjectShowcase();
  }
}

if (document.readyState === "loading") {
  initThemeToggle();
  document.addEventListener("DOMContentLoaded", initServicesAndPreview);
} else {
  initServicesAndPreview();
  if (typeof initAboutMetricCounters === 'function') initAboutMetricCounters();
}
