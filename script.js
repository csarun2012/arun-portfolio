const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const fineMouseQuery = window.matchMedia('(hover: hover) and (pointer: fine)');
document.documentElement.classList.add('motion-ready');

const earlierCredentials = document.querySelector('.earlier-credentials');
if (earlierCredentials) {
  const compactCredentials = window.matchMedia('(max-width: 600px)');
  const updateCredentialsLayout = () => { earlierCredentials.open = !compactCredentials.matches; };
  updateCredentialsLayout();
  compactCredentials.addEventListener('change', updateCredentialsLayout);
}

const menuButton = document.querySelector('.menu-toggle');
const siteNav = document.querySelector('.site-nav');
const siteHeader = document.querySelector('.site-header');

if (menuButton && siteNav) {
  const closeMenu = ({ returnFocus = false } = {}) => {
    menuButton.setAttribute('aria-expanded', 'false');
    siteNav.classList.remove('open');
    document.body.classList.remove('menu-open');
    if (returnFocus) menuButton.focus();
  };

  menuButton.addEventListener('click', () => {
    const isOpen = menuButton.getAttribute('aria-expanded') === 'true';
    if (isOpen) {
      closeMenu();
      return;
    }

    menuButton.setAttribute('aria-expanded', 'true');
    siteNav.classList.add('open');
    document.body.classList.add('menu-open');
  });

  siteNav.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => closeMenu());
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && menuButton.getAttribute('aria-expanded') === 'true') {
      closeMenu({ returnFocus: true });
    }
  });

  window.addEventListener('resize', () => {
    if (window.innerWidth >= 1100 && menuButton.getAttribute('aria-expanded') === 'true') {
      closeMenu();
    }
  });
}

const navigationLinks = siteNav
  ? [...siteNav.querySelectorAll('a[href^="#"]')]
  : [];
const navigationSections = navigationLinks
  .map((link) => document.querySelector(link.getAttribute('href')))
  .filter(Boolean);
const brandLink = document.querySelector('.brand[href^="#"]');

if (navigationLinks.length && navigationSections.length) {
  let navigationUpdatePending = false;

  const setActiveNavigation = (sectionId) => {
    const isTopActive = !sectionId;

    if (brandLink) {
      brandLink.classList.toggle('is-active', isTopActive);
      if (isTopActive) brandLink.setAttribute('aria-current', 'page');
      else brandLink.removeAttribute('aria-current');
    }

    navigationLinks.forEach((link) => {
      const isActive = link.getAttribute('href') === `#${sectionId}`;
      link.classList.toggle('is-active', isActive);
      if (isActive) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  };

  const updateActiveNavigation = () => {
    siteHeader?.classList.toggle('is-scrolled', window.scrollY > 24);
    const headerHeight = siteHeader?.offsetHeight || 66;
    const readingLine = window.scrollY + headerHeight + Math.min(window.innerHeight * 0.25, 180);
    const scrollRange = document.documentElement.scrollHeight - window.innerHeight;
    const pageBottom = window.scrollY >= scrollRange - 4;
    const progress = scrollRange > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollRange)) : 0;
    siteHeader?.style.setProperty('--page-progress', progress.toFixed(5));
    let activeSectionId = pageBottom ? navigationSections[navigationSections.length - 1].id : '';

    if (!pageBottom) {
      navigationSections.forEach((section) => {
        if (section.offsetTop <= readingLine) activeSectionId = section.id;
      });
    }

    setActiveNavigation(activeSectionId);
    navigationUpdatePending = false;
  };

  const requestNavigationUpdate = () => {
    if (navigationUpdatePending) return;
    navigationUpdatePending = true;
    window.requestAnimationFrame(updateActiveNavigation);
  };

  window.addEventListener('scroll', requestNavigationUpdate, { passive: true });
  window.addEventListener('resize', requestNavigationUpdate);
  window.addEventListener('hashchange', requestNavigationUpdate);
  window.addEventListener('load', requestNavigationUpdate);
  if ('ResizeObserver' in window) new ResizeObserver(requestNavigationUpdate).observe(document.body);
  requestNavigationUpdate();
}

// Reusable, one-time reveal motion. Classes are applied only when JavaScript is active,
// keeping every item visible if scripting or IntersectionObserver is unavailable.
const revealConfigurations = [
  { selector: '#about .about-copy', stagger: 0, baseDelay: 100 },
  { selector: '#about .career-snapshot-row', stagger: 0, baseDelay: 200 },
  { selector: '#expertise .expertise-pillar-header', stagger: 60, baseDelay: 60 },
  { selector: '#expertise .expertise-pillar:nth-child(1) .expertise-card', stagger: 60, baseDelay: 120 },
  { selector: '#expertise .expertise-pillar:nth-child(2) .expertise-card', stagger: 60, baseDelay: 180 },
  { selector: '#expertise .expertise-pillar:nth-child(3) .expertise-card', stagger: 60, baseDelay: 240, maxDelay: 360 },
  { selector: '#expertise .core-stack > span', stagger: 0, baseDelay: 330, maxDelay: 330 },
  { selector: '#expertise .core-stack > strong', stagger: 35, baseDelay: 365, maxDelay: 600 },
  { selector: '#stories .story-principle', stagger: 0 },
  { selector: '#stories .story-impact-row > div', stagger: 50, baseDelay: 80 },
  { selector: '#stories .story-card', stagger: 65, baseDelay: 140, maxDelay: 360 },
  { selector: '#stories .leadership-story', stagger: 0, baseDelay: 360, maxDelay: 360 },
  { selector: '#contact .contact-email', stagger: 0, baseDelay: 80 },
  { selector: '#contact .contact-links', stagger: 0, baseDelay: 140 },
  { selector: '#innovation .innovation-visual', stagger: 0, baseDelay: 140 },
  { selector: '.about-copy, .career-snapshot-row, .featured-quote', stagger: 0 },
  { selector: '.impact-grid article', stagger: 75 },
  { selector: '.timeline-item', stagger: 55 },
  { selector: '.credential-grid article', stagger: 55 },
  { selector: '#recommendations .show-more', stagger: 0, baseDelay: 195 },
];
const revealItems = new Set();
const headingGroups = [
  ...document.querySelectorAll('.section-heading, .selected-work-heading, .skills-heading, .innovation-content, .contact-content')
].filter(group => group.querySelector('h2') && !group.parentElement.closest('.section-heading'));
const accentItems = document.querySelectorAll(
  '.hero-certification, .recognition-featured > article, .north-star-card, .entrepreneur-card, .recommendation-card',
);

revealConfigurations.forEach(({ selector, stagger, baseDelay = 0, maxDelay = 240 }) => {
  document.querySelectorAll(selector).forEach((element, index) => {
    if (revealItems.has(element)) return;
    revealItems.add(element);
    element.classList.add('reveal-item');
    element.dataset.revealDelay = String(Math.min(baseDelay + index * stagger, maxDelay));
  });
});
// Animate visible text from a near-final state. Keep headings and quotations
// readable before the observer runs, including on deep links and keyboard focus.
for (const group of headingGroups) {
  const heading = group.querySelector('h2');
  const subtitle = heading.nextElementSibling || group.querySelector(':scope > p:not(.eyebrow)');
  heading.classList.add('reveal-heading');
  if (subtitle?.matches('p')) subtitle.classList.add('reveal-subtitle');
  revealItems.add(group);
}
accentItems.forEach(element => revealItems.add(element));

const revealImmediately = (element) => {
  element.classList.add('is-visible', 'reveal-complete');
};

// Reveal the destination before native anchor scrolling, including deep links
// and history navigation. Keep normal scroll reveals elsewhere on the page.
const revealAnchorDestination = (hash) => {
  if (!hash || hash === '#') return;
  let target;
  try {
    target = document.getElementById(decodeURIComponent(hash.slice(1)));
  } catch {
    return;
  }
  if (!target) return;
  const destination = target.closest('section') || target;
  revealItems.forEach((element) => {
    if (destination.contains(element) || element.contains(target)) {
      element.classList.add('anchor-revealed');
      revealImmediately(element);
    }
  });
};

let storyArrivalObserver;
let storyHighlight;
function highlightStoryOnArrival(card) {
  storyArrivalObserver?.disconnect();
  storyHighlight?.cancel();
  if (!card || reducedMotionQuery.matches || !('IntersectionObserver' in window) || !card.animate) return;
  const observer = new IntersectionObserver(([entry]) => {
    if (observer !== storyArrivalObserver || !entry.isIntersecting) return;
    observer.disconnect();
    if (reducedMotionQuery.matches) return;
    const borderColor = getComputedStyle(card).borderTopColor;
    storyHighlight = card.animate([
      { borderColor },
      { borderColor: '#5898d5', offset: 0.28 },
      { borderColor }
    ], { duration: 1100, easing: 'ease-in-out' });
  }, { rootMargin: '-70px 0px -8% 0px' });
  storyArrivalObserver = observer;
  observer.observe(card.querySelector('h3'));
}

document.addEventListener('click', (event) => {
  const link = event.target.closest?.('a[href]');
  if (!link || event.defaultPrevented || event.button !== 0
      || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey
      || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
  const destination = new URL(link.href, window.location.href);
  if (destination.origin === window.location.origin
      && destination.pathname === window.location.pathname
      && destination.search === window.location.search) {
    revealAnchorDestination(destination.hash);
    const card = document.getElementById(destination.hash.slice(1));
    highlightStoryOnArrival(card?.matches('#stories article[id]') ? card : null);
  }
});
window.addEventListener('hashchange', () => revealAnchorDestination(window.location.hash));
revealAnchorDestination(window.location.hash);

const migrationFlow = document.querySelector('.migration-flow');
if (migrationFlow && migrationFlow.animate) {
  const details = migrationFlow.closest('details');
  const grains = [...migrationFlow.querySelectorAll('.migration-batch > span')];
  let transfers = [];
  const settle = () => {
    transfers.forEach(animation => animation.cancel());
    transfers = [];
  };
  details.addEventListener('toggle', () => {
    settle();
    if (!details.open || reducedMotionQuery.matches) return;
    const [source, batch, storage] = [...migrationFlow.children].map(node => node.getBoundingClientRect());
    // The grains rest at S3. Relative offsets follow the horizontal or stacked diagram.
    const at = node => `translate(${node.left + node.width / 2 - storage.left - storage.width / 2}px, ${node.bottom - storage.bottom}px)`;
    transfers = grains.map((grain, index) => {
      const retry = index === grains.length - 1;
      return grain.animate([
        { transform: at(source), offset: 0 },
        { transform: at(batch), offset: retry ? 0.26 : 0.45 },
        { transform: at(batch), offset: retry ? 0.71 : 0.58 },
        { transform: 'translate(0, 0)' }
      ], { duration: retry ? 2600 : 1450, delay: index * 55, fill: 'backwards', easing: 'ease-in-out' });
    });
  });
  window.addEventListener('resize', settle);
  reducedMotionQuery.addEventListener('change', () => {
    settle();
    storyHighlight?.cancel();
  });
}

if (reducedMotionQuery.matches || !('IntersectionObserver' in window)) {
  revealItems.forEach(revealImmediately);
} else {
  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      observer.unobserve(entry.target);
      const entersDuringInitialLoad = window.scrollY < 8
        && entry.target.getBoundingClientRect().top < window.innerHeight;
      const delay = entry.target.classList.contains('reveal-item')
        ? (Number(entry.target.dataset.revealDelay) || 0) + (entersDuringInitialLoad ? 620 : 0) : 0;
      if (!delay && !entry.target.classList.contains('reveal-item')) {
        entry.target.classList.add('is-visible');
        return;
      }
      window.setTimeout(() => {
        entry.target.classList.add('is-visible');
        window.setTimeout(() => entry.target.classList.add('reveal-complete'), 700);
      }, delay);
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });

  revealItems.forEach((element) => revealObserver.observe(element));
}

// Follow a single request through each Selected Work diagram.
const workDiagrams = [...document.querySelectorAll('.work-preview .work-architecture')];
if (workDiagrams.length) {
  const motionAllowed = window.matchMedia('screen and (prefers-reduced-motion: no-preference) and (forced-colors: none)');
  const fineHover = window.matchMedia('(hover: hover) and (pointer: fine)');
  const seenOnTouch = new Set();
  const playSignal = diagram => {
    if (motionAllowed.matches) diagram.classList.add('is-signalling');
  };

  const observer = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.intersectionRatio < 0.6 || fineHover.matches || !motionAllowed.matches) continue;
      playSignal(entry.target);
      seenOnTouch.add(entry.target);
      observer.unobserve(entry.target);
    }
  }, { threshold: 0.6 }) : null;

  for (const diagram of workDiagrams) {
    const card = diagram.closest('.work-preview');
    card.addEventListener('pointerenter', event => {
      if (fineHover.matches && event.pointerType === 'mouse') playSignal(diagram);
    });
    card.addEventListener('focusin', event => {
      if (event.target.matches('a:focus-visible')) playSignal(diagram);
    });
    diagram.querySelector('.work-connector:last-of-type')?.addEventListener('animationend', event => {
      if (event.animationName === 'workSignalTravel') diagram.classList.remove('is-signalling');
    });
  }

  const updateSignalMode = () => {
    observer?.disconnect();
    for (const diagram of workDiagrams) {
      diagram.classList.remove('is-signalling');
      if (motionAllowed.matches && !fineHover.matches && !seenOnTouch.has(diagram)) observer?.observe(diagram);
    }
  };
  motionAllowed.addEventListener('change', updateSignalMode);
  fineHover.addEventListener('change', updateSignalMode);
  updateSignalMode();
}

// Keep the Experience timeline aligned with the markers as the page scrolls.
const experienceTimeline = document.querySelector('#experience .timeline');

if (experienceTimeline) {
  const timelineEntries = [...experienceTimeline.querySelectorAll('.timeline-item')]
    .map((item) => ({ item, node: item.querySelector('.timeline-marker i') }))
    .filter(({ node }) => node);

  if (experienceTimeline.querySelector('.timeline-progress') && timelineEntries.length >= 2) {
    let timelineFrame = 0;
    const updateTimeline = () => {
      timelineFrame = 0;
      const timelineBounds = experienceTimeline.getBoundingClientRect();
      const nodeBounds = timelineEntries.map(({ node }) => node.getBoundingClientRect());
      const firstNode = nodeBounds[0];
      const lastNode = nodeBounds[nodeBounds.length - 1];
      const start = firstNode.top + firstNode.height / 2;
      const end = lastNode.top + lastNode.height / 2;
      const length = Math.max(end - start, 0);
      const readingLine = window.innerHeight * 0.6;
      const progress = length ? Math.max(0, Math.min(1, (readingLine - start) / length)) : 0;

      experienceTimeline.style.setProperty('--timeline-progress-top', `${start - timelineBounds.top}px`);
      experienceTimeline.style.setProperty('--timeline-progress-left', `${firstNode.left + firstNode.width / 2 - timelineBounds.left}px`);
      experienceTimeline.style.setProperty('--timeline-progress-height', `${length}px`);
      experienceTimeline.style.setProperty('--timeline-progress-value', String(progress));

      timelineEntries.forEach(({ item }, index) => {
        const bounds = nodeBounds[index];
        const reached = !reducedMotionQuery.matches && bounds.top + bounds.height / 2 <= readingLine;
        item.classList.toggle('is-timeline-active', reached);
      });
    };

    const requestTimelineUpdate = () => {
      if (!timelineFrame) timelineFrame = window.requestAnimationFrame(updateTimeline);
    };

    window.addEventListener('scroll', requestTimelineUpdate, { passive: true });
    window.addEventListener('resize', requestTimelineUpdate);
    window.addEventListener('load', requestTimelineUpdate);
    experienceTimeline.addEventListener('toggle', requestTimelineUpdate, true);
    reducedMotionQuery.addEventListener?.('change', requestTimelineUpdate);

    if ('ResizeObserver' in window) {
      const timelineResizeObserver = new ResizeObserver(requestTimelineUpdate);
      timelineResizeObserver.observe(experienceTimeline);
    }

    requestTimelineUpdate();
  }
}

// Count each metric once when the cards enter the viewport.
const metricValues = [...document.querySelectorAll('.impact-grid strong')];

const animateMetric = (element) => {
  if (reducedMotionQuery.matches || document.hidden) return;
  const finalText = element.textContent.trim();
  const match = finalText.match(/^(\d+(?:\.\d+)?)(.*)$/);
  if (!match) return;

  const target = Number(match[1]);
  const suffix = match[2];
  const decimals = match[1].split('.')[1]?.length || 0;
  // Show intermediate steps for compact values such as 1B+.
  const precision = Math.max(decimals, target < 2 ? 1 : 0);
  const duration = 780;
  const startedAt = performance.now();
  const accessibleValue = document.createElement('span');
  accessibleValue.className = 'sr-only';
  accessibleValue.textContent = finalText;
  const digits = document.createElement('span');
  digits.setAttribute('aria-hidden', 'true');
  digits.textContent = `0${suffix}`;
  element.replaceChildren(accessibleValue, digits);

  const updateValue = (now) => {
    if (reducedMotionQuery.matches || document.hidden) {
      element.textContent = finalText;
      return;
    }
    const progress = Math.min((now - startedAt) / duration, 1);
    const easedProgress = 1 - Math.pow(1 - progress, 3);
    const value = (target * easedProgress).toFixed(precision);
    if (progress >= 1 || Number(value) === target) {
      element.textContent = finalText;
      return;
    }
    const nextText = `${value}${suffix}`;
    if (digits.textContent !== nextText) digits.textContent = nextText;
    if (progress < 1) window.requestAnimationFrame(updateValue);
  };

  window.requestAnimationFrame(updateValue);
};

if (!reducedMotionQuery.matches && 'IntersectionObserver' in window) {
  const metricObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      observer.unobserve(entry.target);
      animateMetric(entry.target);
    });
  }, { threshold: 0.55 });

  metricValues.forEach((metric) => metricObserver.observe(metric));
}

// Pointer-only radial spotlight for metric and expertise cards.
const spotlightCards = [...document.querySelectorAll('.impact-grid article, .expertise-card')];
spotlightCards.forEach((card) => card.classList.add('spotlight-card'));

if (!reducedMotionQuery.matches && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
  spotlightCards.forEach((card) => {
    let frameId = 0;
    let pointerX = 0;
    let pointerY = 0;

    const updateSpotlight = () => {
      const bounds = card.getBoundingClientRect();
      card.style.setProperty('--spotlight-x', `${pointerX - bounds.left}px`);
      card.style.setProperty('--spotlight-y', `${pointerY - bounds.top}px`);
      frameId = 0;
    };

    card.addEventListener('pointerenter', () => card.classList.add('is-spotlight'));
    card.addEventListener('pointermove', (event) => {
      pointerX = event.clientX;
      pointerY = event.clientY;
      if (!frameId) frameId = window.requestAnimationFrame(updateSpotlight);
    });
    card.addEventListener('pointerleave', () => {
      card.classList.remove('is-spotlight');
      if (frameId) window.cancelAnimationFrame(frameId);
      frameId = 0;
    });
  });
}

// Brief, non-blocking confirmation for the mailto action.
const contactEmail = document.querySelector('#contact .contact-email');
const contactEmailLabel = contactEmail?.querySelector('[data-contact-email-label]');
let contactEmailFeedbackTimer = 0;

contactEmail?.addEventListener('click', () => {
  if (!contactEmailLabel) return;
  window.clearTimeout(contactEmailFeedbackTimer);
  contactEmailLabel.textContent = 'Email opened';
  contactEmail.classList.add('is-activated');
  contactEmailFeedbackTimer = window.setTimeout(() => {
    contactEmailLabel.textContent = 'Email Me';
    contactEmail.classList.remove('is-activated');
  }, 1800);
});

// Accessible full-screen view for the detailed career snapshot.
const careerSnapshotLightbox = document.querySelector('#career-snapshot-lightbox');
const careerSnapshotOpeners = [...document.querySelectorAll('[data-career-snapshot-open]')];
const careerSnapshotClose = careerSnapshotLightbox?.querySelector('[data-career-snapshot-close]');
const careerSnapshotImage = careerSnapshotLightbox?.querySelector('.career-lightbox-image');
let careerSnapshotReturnFocus = null;
let careerSnapshotCloseTimer = 0;
let careerSnapshotPreloadImage = null;

const loadCareerSnapshotFullImage = () => {
  if (!careerSnapshotImage || careerSnapshotImage.dataset.fullLoaded === 'true' || careerSnapshotPreloadImage) return;
  const fullImageSource = careerSnapshotImage.dataset.fullSrc;
  if (!fullImageSource) return;
  careerSnapshotPreloadImage = new Image();
  careerSnapshotPreloadImage.decoding = 'async';
  careerSnapshotPreloadImage.addEventListener('load', () => {
    careerSnapshotImage.src = fullImageSource;
    careerSnapshotImage.dataset.fullLoaded = 'true';
    careerSnapshotPreloadImage = null;
  }, { once: true });
  careerSnapshotPreloadImage.addEventListener('error', () => {
    careerSnapshotPreloadImage = null;
  }, { once: true });
  careerSnapshotPreloadImage.src = fullImageSource;
};

const setCareerSnapshotZoom = (isZoomed, origin = { x: 0.5, y: 0.5 }) => {
  if (!careerSnapshotLightbox || !careerSnapshotImage) return;
  careerSnapshotLightbox.classList.toggle('is-zoomed', isZoomed);
  careerSnapshotImage.setAttribute('aria-pressed', String(isZoomed));
  careerSnapshotImage.setAttribute(
    'aria-label',
    isZoomed ? 'Zoom out of career experience snapshot' : 'Zoom in on career experience snapshot'
  );

  window.requestAnimationFrame(() => {
    if (!isZoomed) {
      careerSnapshotLightbox.scrollTo({ top: 0, left: 0, behavior: 'auto' });
      return;
    }
    const imageBounds = careerSnapshotImage.getBoundingClientRect();
    const imageLeft = imageBounds.left + careerSnapshotLightbox.scrollLeft;
    const imageTop = imageBounds.top + careerSnapshotLightbox.scrollTop;
    careerSnapshotLightbox.scrollTo({
      left: imageLeft + imageBounds.width * origin.x - careerSnapshotLightbox.clientWidth / 2,
      top: imageTop + imageBounds.height * origin.y - careerSnapshotLightbox.clientHeight / 2,
      behavior: reducedMotionQuery.matches ? 'auto' : 'smooth',
    });
  });
};

const closeCareerSnapshot = () => {
  if (!careerSnapshotLightbox || careerSnapshotLightbox.hidden) return;
  careerSnapshotLightbox.classList.remove('is-open');
  window.clearTimeout(careerSnapshotCloseTimer);
  const finishClose = () => {
    setCareerSnapshotZoom(false);
    careerSnapshotLightbox.hidden = true;
    document.body.classList.remove('career-lightbox-open');
    careerSnapshotReturnFocus?.focus();
    careerSnapshotReturnFocus = null;
  };
  if (reducedMotionQuery.matches) finishClose();
  else careerSnapshotCloseTimer = window.setTimeout(finishClose, 320);
};

const openCareerSnapshot = (opener) => {
  if (!careerSnapshotLightbox || !careerSnapshotClose) return;
  window.clearTimeout(careerSnapshotCloseTimer);
  loadCareerSnapshotFullImage();
  careerSnapshotReturnFocus = opener;
  setCareerSnapshotZoom(false);
  careerSnapshotLightbox.hidden = false;
  document.body.classList.add('career-lightbox-open');
  window.requestAnimationFrame(() => {
    careerSnapshotLightbox.classList.add('is-open');
    careerSnapshotClose.focus();
  });
};

careerSnapshotOpeners.forEach((opener) => {
  opener.addEventListener('pointerenter', loadCareerSnapshotFullImage, { once: true });
  opener.addEventListener('focus', loadCareerSnapshotFullImage, { once: true });
  opener.addEventListener('click', () => openCareerSnapshot(opener));
});

careerSnapshotClose?.addEventListener('click', closeCareerSnapshot);

careerSnapshotImage?.addEventListener('click', (event) => {
  const imageBounds = careerSnapshotImage.getBoundingClientRect();
  const isZoomed = careerSnapshotLightbox?.classList.contains('is-zoomed') || false;
  setCareerSnapshotZoom(!isZoomed, {
    x: (event.clientX - imageBounds.left) / imageBounds.width,
    y: (event.clientY - imageBounds.top) / imageBounds.height,
  });
});

careerSnapshotImage?.addEventListener('keydown', (event) => {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  event.preventDefault();
  const isZoomed = careerSnapshotLightbox?.classList.contains('is-zoomed') || false;
  setCareerSnapshotZoom(!isZoomed);
});

careerSnapshotLightbox?.addEventListener('click', (event) => {
  const lightboxDialog = careerSnapshotLightbox.querySelector('.career-lightbox-dialog');
  if (event.target === careerSnapshotLightbox || event.target === lightboxDialog) closeCareerSnapshot();
});

document.addEventListener('keydown', (event) => {
  if (!careerSnapshotLightbox || careerSnapshotLightbox.hidden) return;
  if (event.key === 'Escape') {
    event.preventDefault();
    closeCareerSnapshot();
  }
  if (event.key === 'Tab') {
    event.preventDefault();
    const focusableControls = [careerSnapshotClose, careerSnapshotImage].filter(Boolean);
    const currentIndex = focusableControls.indexOf(document.activeElement);
    const direction = event.shiftKey ? -1 : 1;
    const nextIndex = (currentIndex + direction + focusableControls.length) % focusableControls.length;
    focusableControls[nextIndex]?.focus();
  }
});

const recommendationButton = document.querySelector('#show-more-recommendations');
const extraRecommendations = [...document.querySelectorAll('.extra-recommendation')];

if (recommendationButton && extraRecommendations.length) {
  recommendationButton.addEventListener('click', () => {
    const isExpanded = recommendationButton.getAttribute('aria-expanded') === 'true';
    recommendationButton.setAttribute('aria-expanded', String(!isExpanded));
    extraRecommendations.forEach((card) => { card.hidden = isExpanded; });
    recommendationButton.querySelector('span').textContent = isExpanded
      ? 'View all recommendations'
      : 'Show fewer recommendations';
  });
}

const resumeDialog = document.querySelector('#resume-request-dialog');
const resumeRequestOpeners = [...document.querySelectorAll('[data-resume-request]')];
const magneticActions = [...document.querySelectorAll('[data-resume-request], .nav-contact, #contact .contact-email')];
if (magneticActions.length) {
  let activeAction;
  let frame = 0;
  let pointerX;
  let pointerY;
  magneticActions.forEach(action => action.classList.add('magnetic-action'));
  const releaseAction = () => {
    activeAction?.style.removeProperty('--magnetic-x');
    activeAction?.style.removeProperty('--magnetic-y');
    activeAction = null;
  };
  const trackAction = () => {
    frame = 0;
    let nearest;
    let nearestDistance = 14;
    let offsetX;
    let offsetY;
    for (const action of magneticActions) {
      const box = action.getBoundingClientRect();
      if (!box.width || !box.height || action.matches(':focus-visible')
          || pointerX < box.left - 20 || pointerX > box.right + 20
          || pointerY < box.top - 20 || pointerY > box.bottom + 20) continue;
      // Subtract the current translation so the movement never moves its own target.
      const [x, y] = getComputedStyle(action).translate.split(' ').map(parseFloat);
      const dx = pointerX - (box.left + box.width / 2 - (x || 0));
      const dy = pointerY - (box.top + box.height / 2 - (y || 0));
      const distance = Math.hypot(Math.max(0, Math.abs(dx) - box.width / 2), Math.max(0, Math.abs(dy) - box.height / 2));
      if (distance >= nearestDistance) continue;
      nearest = action;
      nearestDistance = distance;
      offsetX = 5 * Math.max(-1, Math.min(1, dx / (box.width / 2)));
      offsetY = 4 * Math.max(-1, Math.min(1, dy / (box.height / 2)));
    }
    if (activeAction !== nearest) releaseAction();
    if (!nearest) return;
    const strength = 1 - nearestDistance / 14;
    activeAction = nearest;
    nearest.style.setProperty('--magnetic-x', `${offsetX * strength}px`);
    nearest.style.setProperty('--magnetic-y', `${offsetY * strength}px`);
  };
  const resetMagnet = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    releaseAction();
  };
  document.addEventListener('pointermove', event => {
    if (!fineMouseQuery.matches || reducedMotionQuery.matches || event.pointerType !== 'mouse') return;
    pointerX = event.clientX;
    pointerY = event.clientY;
    if (!frame) frame = requestAnimationFrame(trackAction);
  }, { passive: true });
  document.addEventListener('pointercancel', resetMagnet);
  document.documentElement.addEventListener('pointerleave', resetMagnet);
  window.addEventListener('scroll', resetMagnet, { passive: true });
  window.addEventListener('blur', resetMagnet);
  window.addEventListener('focusin', resetMagnet);
  fineMouseQuery.addEventListener('change', resetMagnet);
  reducedMotionQuery.addEventListener('change', resetMagnet);
}
const resumeRequestForm = resumeDialog?.querySelector('#resume-request-form');
const resumeDialogCloseButtons = resumeDialog
  ? [...resumeDialog.querySelectorAll('[data-resume-dialog-close], [data-resume-dialog-cancel], [data-resume-dialog-done]')]
  : [];
const resumeTurnstileHost = resumeDialog?.querySelector('[data-resume-turnstile]');
const resumeFormStatus = resumeDialog?.querySelector('[data-resume-form-status]');
const resumeSubmitButton = resumeDialog?.querySelector('[data-resume-submit]');
const resumeSubmitLabel = resumeDialog?.querySelector('[data-resume-submit-label]');
const resumeSuccess = resumeDialog?.querySelector('[data-resume-success]');
const resumeTitle = resumeDialog?.querySelector('#resume-request-title');
const resumeFormTitle = resumeTitle?.textContent;
const resumeFormDescription = resumeDialog?.getAttribute('aria-describedby');
const resumeEmailField = resumeRequestForm?.elements.namedItem('email');
const resumeMessageField = resumeRequestForm?.elements.namedItem('message');
const resumeCharacterCount = resumeDialog?.querySelector('[data-resume-character-count]');
const resumeDownloadButton = resumeDialog?.querySelector('[data-resume-download]');
const resumeDownloadMeta = resumeDialog?.querySelector('[data-resume-download-meta]');
const resumeSuccessMessage = resumeDialog?.querySelector('[data-resume-success-message]');
const resumeAllowance = resumeDialog?.querySelector('[data-resume-allowance]');
const resumeExpiry = resumeDialog?.querySelector('[data-resume-expiry]');
let resumeDownloadToken = '';
let resumeDownloadsRemaining = 0;
let resumeDownloadPending = false;
let resumeReturnFocus = null;
let resumeTurnstileWidget = null;
let resumeTurnstileToken = '';
let resumeIdempotencyKey = '';
let resumeRequestSucceeded = false;
let resumeConfigPromise = null;
let resumeTurnstileScriptPromise = null;

const setResumeStatus = (message = '') => {
  if (resumeFormStatus) resumeFormStatus.textContent = message;
};

const updateResumeAllowance = () => {
  resumeAllowance.textContent = `${resumeDownloadsRemaining} download${resumeDownloadsRemaining === 1 ? '' : 's'} remaining`;
};

const validateResumeEmail = () => {
  if (!resumeEmailField) return;
  const value = resumeEmailField.value.trim().toLowerCase();
  const separator = value.lastIndexOf('@');
  const domain = separator >= 0 ? value.slice(separator + 1).replace(/\.+$/u, '') : '';
  const isIbmDomain = domain === 'ibm.com' || domain.endsWith('.ibm.com');
  resumeEmailField.setCustomValidity(
    isIbmDomain
      ? 'This email domain is not eligible for resume delivery. Please use another email address.'
      : '',
  );
};

resumeEmailField?.addEventListener('input', validateResumeEmail);

const getResumeConfig = () => {
  if (!resumeConfigPromise) {
    resumeConfigPromise = fetch('/api/config', {
      headers: { Accept: 'application/json' },
      credentials: 'same-origin',
    }).then(async (response) => {
      const result = await response.json();
      if (!response.ok || !result.turnstileSiteKey) throw new Error('Configuration unavailable');
      return result;
    });
  }
  return resumeConfigPromise;
};

const loadTurnstileScript = () => {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (!resumeTurnstileScriptPromise) {
    resumeTurnstileScriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      script.defer = true;
      script.addEventListener('load', () => resolve(window.turnstile), { once: true });
      script.addEventListener('error', () => reject(new Error('Verification unavailable')), { once: true });
      document.head.append(script);
    });
  }
  return resumeTurnstileScriptPromise;
};

const renderResumeTurnstile = async () => {
  if (!resumeTurnstileHost || resumeTurnstileWidget !== null) return;
  try {
    const [config, turnstile] = await Promise.all([getResumeConfig(), loadTurnstileScript()]);
    resumeTurnstileWidget = turnstile.render(resumeTurnstileHost, {
      sitekey: config.turnstileSiteKey,
      action: 'resume_request',
      theme: 'dark',
      size: 'flexible',
      callback: (token) => {
        resumeTurnstileToken = token;
        setResumeStatus();
      },
      'expired-callback': () => {
        resumeTurnstileToken = '';
        setResumeStatus('Verification expired. Please complete it again.');
      },
      'error-callback': () => {
        resumeTurnstileToken = '';
        setResumeStatus('Verification could not be loaded. Please try again.');
      },
    });
  } catch {
    setResumeStatus('Verification could not be loaded. Please close the dialog and try again.');
  }
};

const resetResumeTurnstile = () => {
  resumeTurnstileToken = '';
  if (resumeTurnstileWidget !== null && window.turnstile) {
    window.turnstile.reset(resumeTurnstileWidget);
  }
};

const resetResumeDialog = () => {
  if (!resumeRequestSucceeded) return;
  resumeRequestForm?.reset();
  resumeRequestForm?.removeAttribute('hidden');
  if (resumeSuccess) resumeSuccess.hidden = true;
  delete resumeDialog.dataset.delivery;
  resumeTitle.textContent = resumeFormTitle;
  resumeDialog.setAttribute('aria-describedby', resumeFormDescription);
  resumeRequestSucceeded = false;
  resumeDownloadToken = '';
  resumeDownloadsRemaining = 0;
  if (resumeDownloadButton) resumeDownloadButton.hidden = true;
  resumeIdempotencyKey = '';
  setResumeStatus();
  resetResumeTurnstile();
  if (resumeCharacterCount) resumeCharacterCount.textContent = '0 / 1000';
};

const closeResumeDialog = () => {
  if (!resumeDialog?.open) return;
  resumeDialog.close();
  document.body.classList.remove('resume-dialog-open');
  resetResumeDialog();
  resumeReturnFocus?.focus();
  resumeReturnFocus = null;
};

const openResumeDialog = (opener) => {
  if (!resumeDialog || resumeDialog.open) return;
  resumeReturnFocus = opener || document.activeElement;
  document.body.classList.add('resume-dialog-open');
  resumeDialog.showModal();
  if (resumeRequestSucceeded) {
    resumeTitle.focus();
    return;
  }
  resumeDialog.querySelector('input')?.focus();
  renderResumeTurnstile();
};

resumeRequestOpeners.forEach((opener) => {
  opener.addEventListener('click', () => openResumeDialog(opener));
});

resumeDialogCloseButtons.forEach((button) => button.addEventListener('click', closeResumeDialog));

resumeDialog?.addEventListener('cancel', (event) => {
  event.preventDefault();
  closeResumeDialog();
});

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || !resumeDialog?.open) return;
  event.preventDefault();
  closeResumeDialog();
});

resumeDialog?.addEventListener('click', (event) => {
  if (event.target !== resumeDialog) return;
  const bounds = resumeDialog.getBoundingClientRect();
  const isInside = (
    event.clientX >= bounds.left
    && event.clientX <= bounds.right
    && event.clientY >= bounds.top
    && event.clientY <= bounds.bottom
  );
  if (!isInside) closeResumeDialog();
});

resumeMessageField?.addEventListener('input', () => {
  if (resumeCharacterCount) resumeCharacterCount.textContent = `${resumeMessageField.value.length} / 1000`;
});

const showResumeDelivery = (result) => {
  resumeDownloadToken = typeof result.token === 'string' ? result.token : '';
  resumeDownloadsRemaining = result.remainingDeliveries || 0;
  if (resumeDownloadButton) {
    resumeDownloadButton.hidden = !resumeDownloadToken;
    resumeDownloadButton.disabled = resumeDownloadPending || resumeDownloadsRemaining < 1;
  }
  resumeDialog.dataset.delivery = resumeDownloadToken ? 'download' : 'email';
  resumeTitle.textContent = resumeDownloadToken ? 'Arun’s résumé is ready' : 'Check your inbox';
  resumeSuccessMessage.textContent = resumeDownloadToken
    ? 'We’ve also emailed you a private link for later.'
    : 'Use the private link in your email to download Arun’s résumé.';
  resumeDialog.setAttribute('aria-describedby', 'resume-delivery-message');
  resumeDownloadMeta.hidden = !resumeDownloadToken;
  if (resumeDownloadToken) {
    const expires = new Date(result.expiresAt);
    resumeExpiry.textContent = Number.isFinite(expires.getTime())
      ? 'Expires ' + expires.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
      : 'Valid for seven days';
    updateResumeAllowance();
  }
  resumeRequestSucceeded = true;
  resumeRequestForm.hidden = true;
  if (resumeSuccess) {
    resumeSuccess.hidden = false;
    if (resumeDialog.open) resumeTitle.focus();
  }
};

resumeRequestForm?.addEventListener('submit', async (event) => {
  event.preventDefault();
  validateResumeEmail();
  const linkedInField = resumeRequestForm.elements.namedItem('linkedinUrl');
  if (linkedInField?.value) {
    try {
      const linkedInUrl = new URL(linkedInField.value);
      const hostname = linkedInUrl.hostname.toLowerCase();
      const isLinkedIn = hostname === 'linkedin.com' || hostname.endsWith('.linkedin.com');
      const isProfile = /^\/(?:in|pub)\//u.test(linkedInUrl.pathname);
      linkedInField.setCustomValidity(
        linkedInUrl.protocol === 'https:' && isLinkedIn && isProfile
          ? ''
          : 'Enter a full LinkedIn profile URL beginning with https://.',
      );
    } catch {
      linkedInField.setCustomValidity('Enter a full LinkedIn profile URL beginning with https://.');
    }
  } else {
    linkedInField?.setCustomValidity('');
  }

  const invalidOptionalField = resumeRequestForm.querySelector('.resume-optional :invalid');
  if (invalidOptionalField) invalidOptionalField.closest('details').open = true;
  if (!resumeRequestForm.reportValidity()) return;
  if (!resumeTurnstileToken) {
    setResumeStatus('Please complete the security verification.');
    return;
  }

  if (!resumeIdempotencyKey) {
    resumeIdempotencyKey = crypto.randomUUID().replaceAll('-', '');
  }
  const formData = new FormData(resumeRequestForm);
  const payload = {
    name: formData.get('name'),
    email: formData.get('email'),
    company: formData.get('company'),
    linkedinUrl: formData.get('linkedinUrl'),
    message: formData.get('message'),
    turnstileToken: resumeTurnstileToken,
    idempotencyKey: resumeIdempotencyKey,
  };

  resumeSubmitButton.disabled = true;
  resumeSubmitButton.setAttribute('aria-busy', 'true');
  resumeRequestForm.setAttribute('aria-busy', 'true');
  if (resumeSubmitLabel) resumeSubmitLabel.textContent = 'Preparing your resume…';
  setResumeStatus('Sending your request securely…');

  try {
    const response = await fetch('/api/resume/request', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      resumeIdempotencyKey = '';
      const failure = new Error(
        typeof result.message === 'string'
          ? result.message
          : 'The request could not be completed right now. Please try again later.',
      );
      failure.isPublic = true;
      throw failure;
    }

    showResumeDelivery(result);
    setResumeStatus();
  } catch (error) {
    setResumeStatus(
      error.isPublic
        ? error.message
        : 'The request could not be completed right now. Please try again later.',
    );
    resetResumeTurnstile();
  } finally {
    resumeSubmitButton.disabled = false;
    resumeSubmitButton.removeAttribute('aria-busy');
    resumeRequestForm.removeAttribute('aria-busy');
    if (resumeSubmitLabel) resumeSubmitLabel.textContent = 'Get Resume';
  }
});

resumeDownloadButton?.addEventListener('click', async () => {
  if (!resumeDownloadToken || resumeDownloadsRemaining < 1 || resumeDownloadPending) return;
  const token = resumeDownloadToken;
  resumeDownloadPending = true;
  resumeDownloadButton.disabled = true;
  resumeDownloadButton.setAttribute('aria-busy', 'true');
  resumeDownloadButton.textContent = 'Preparing…';
  try {
    const response = await fetch('/api/resume/download', {
      method: 'POST', credentials: 'same-origin',
      headers: { Accept: 'application/pdf, application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    });
    if (!response.ok) {
      const result = await response.json().catch(() => ({}));
      if (token !== resumeDownloadToken) return;
      if (['LIMIT_REACHED', 'EXPIRED_LINK', 'INVALID_LINK'].includes(result.code)) {
        resumeDownloadsRemaining = 0;
        updateResumeAllowance();
        resumeDownloadMeta.hidden = result.code !== 'LIMIT_REACHED';
      }
      resumeSuccessMessage.textContent = result.message || 'Download unavailable. Please try again.';
      return;
    }
    const pdf = await response.blob();
    if (pdf.type !== 'application/pdf') throw new Error('Invalid file');
    const objectUrl = URL.createObjectURL(pdf);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = 'Arun-CS-Staff-Software-Engineer-Resume.pdf';
    link.hidden = true;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 10_000);
    if (token !== resumeDownloadToken) return;
    const [used, maximum] = (response.headers.get('X-Resume-Delivery') || '').split('/').map(Number);
    resumeDownloadsRemaining = Number.isInteger(used) && Number.isInteger(maximum) && maximum >= used
      ? maximum - used : Math.max(0, resumeDownloadsRemaining - 1);
    resumeSuccessMessage.textContent = 'Your download has started. The emailed link uses the same download allowance.';
    updateResumeAllowance();
  } catch {
    if (token === resumeDownloadToken) resumeSuccessMessage.textContent = 'The download could not be completed. Please try again or use your emailed link.';
  } finally {
    resumeDownloadPending = false;
    resumeDownloadButton.removeAttribute('aria-busy');
    resumeDownloadButton.textContent = 'Download PDF';
    resumeDownloadButton.disabled = resumeDownloadsRemaining < 1;
  }
});

if (window.location.hash === '#request-resume') {
  history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
  window.requestAnimationFrame(() => openResumeDialog(resumeRequestOpeners[0]));
}

const copyEmailButton = document.querySelector('[data-copy-email]');
let copyIconReset;
copyEmailButton?.addEventListener('click', async () => {
  const status = document.querySelector('[data-copy-email-status]');
  const icon = copyEmailButton.querySelector('i');
  try {
    await navigator.clipboard.writeText('csarun.careers@gmail.com');
  } catch {
    clearTimeout(copyIconReset);
    icon.classList.replace('ph-check-circle', 'ph-copy');
    status.textContent = 'Please copy this address: csarun.careers@gmail.com';
    return;
  }
  status.textContent = 'Email address copied.';
  icon.classList.replace('ph-copy', 'ph-check-circle');
  clearTimeout(copyIconReset);
  copyIconReset = setTimeout(() => icon.classList.replace('ph-check-circle', 'ph-copy'), 1800);
  copyEmailButton.dispatchEvent(new Event('emailcopied'));
});

document.querySelectorAll('[data-linkedin-announcement]').forEach(announcement => {
  announcement.addEventListener('toggle', () => {
    if (!announcement.open) return;
    const container = announcement.querySelector('[data-linkedin-container]');
    const template = announcement.querySelector('[data-linkedin-template]');
    if (container && template && !container.querySelector('iframe')) {
      container.append(template.content.cloneNode(true));
    }
  });
});

// Only animate the conceptual signal flow when it is visible and motion is welcome.
const emmaSignals = document.querySelector('[data-emma-signals]');
const emmaPauseButton = document.querySelector('[data-emma-pause]');
if (emmaSignals && emmaPauseButton && 'IntersectionObserver' in window) {
  let emmaVisible = false;
  let emmaPaused = false;
  const updateEmmaSignals = () => {
    const enabled = !reducedMotionQuery.matches;
    emmaSignals.classList.toggle('emma-signal-enabled', enabled);
    emmaSignals.classList.toggle('emma-signal-active', enabled && emmaVisible && !emmaPaused && !document.hidden);
    emmaPauseButton.hidden = !enabled;
    emmaPauseButton.setAttribute('aria-pressed', String(emmaPaused));
    emmaPauseButton.textContent = emmaPaused ? 'Resume animation' : 'Pause animation';
  };
  const emmaObserver = new IntersectionObserver(([entry]) => {
    emmaVisible = entry.isIntersecting;
    updateEmmaSignals();
  }, { threshold: .2 });
  emmaObserver.observe(emmaSignals);
  emmaPauseButton.addEventListener('click', () => { emmaPaused = !emmaPaused; updateEmmaSignals(); });
  reducedMotionQuery.addEventListener('change', updateEmmaSignals);
  document.addEventListener('visibilitychange', updateEmmaSignals);
  updateEmmaSignals();
}

// Open the case-study details before following its preview anchor.
document.querySelectorAll('.work-preview-copy > a[href^="#story-"], .skills-link[href^="#story-"]').forEach(link => {
  link.addEventListener('click', () => {
    const target = document.querySelector(link.getAttribute('href'));
    const details = target?.querySelector('.story-details');
    if (details) details.open = true;
  });
});

// A shallow fold of grains frames the contact actions.
const contactParticles = document.querySelector('.contact-particles');
if (contactParticles && 'IntersectionObserver' in window && 'ResizeObserver' in window) {
  const contact = contactParticles.closest('.contact-section');
  let inView = false;
  let frame = 0;
  let lastFrame = 0;
  let phase = 0;
  let ctx;
  let particles;
  let bounds;
  let mouse;
  let cursorX = 0;
  let cursorY = 0;
  let strength = 0;
  let crestStarted = null;
  const crestDuration = 560;
  const schedule = () => {
    if (!frame && inView && !document.hidden && ctx) frame = requestAnimationFrame(paintWave);
  };
  function paintWave(now) {
    frame = 0;
    if (!inView || document.hidden) return;
    const staticWave = reducedMotionQuery.matches;
    const elapsed = lastFrame ? Math.min(now - lastFrame, 80) : 33;
    const interval = mouse || strength > 0 || crestStarted !== null ? 16 : 32;
    if (!staticWave && elapsed < interval) {
      schedule();
      return;
    }
    lastFrame = now;
    if (!staticWave) phase += elapsed * 0.00048;
    if (mouse) {
      const follow = 1 - Math.exp(-elapsed / 66);
      cursorX += (mouse.x - cursorX) * follow;
      cursorY += (mouse.y - cursorY) * follow;
    }
    const target = !staticWave && mouse ? 1 : 0;
    strength = staticWave ? 0 : target + (strength - target) * Math.exp(-elapsed / (target ? 100 : 130));
    if (strength < 0.001) strength = 0;
    const sine = staticWave ? 0 : Math.sin(phase);
    const cosine = staticWave ? 0 : Math.cos(phase);
    let crest = 0;
    if (crestStarted !== null) {
      const progress = Math.max(0, (now - crestStarted) / crestDuration);
      if (progress >= 1 || staticWave) crestStarted = null;
      else crest = Math.sin(Math.PI * progress) ** 2;
    }
    ctx.clearRect(0, 0, bounds.width, bounds.height);
    for (const layer of particles) {
      ctx.fillStyle = layer.color;
      for (const grain of layer.points) {
        let x = grain.x + 3 * (grain.sin * cosine + grain.cos * sine);
        let y = grain.y + 5 * (grain.cos * cosine - grain.sin * sine);
        if (crest && grain.crestWeight) {
          const pull = crest * grain.crestWeight;
          x += (bounds.crestX - grain.x) * 0.22 * pull;
          y -= bounds.crestLift * pull;
        }
        if (strength) {
          const dx = x - cursorX;
          const dy = y - cursorY;
          const distanceSquared = dx * dx + dy * dy;
          if (distanceSquared < 8100) {
            const falloff = 1 - distanceSquared / 8100;
            const repel = 12 * strength * falloff * falloff / Math.sqrt(distanceSquared + 120);
            x += dx * repel;
            y += dy * repel;
          }
        }
        ctx.fillRect(x, y, grain.size, grain.size);
      }
    }
    contactParticles.classList.add('is-settled');
    if (!staticWave) schedule();
  }

  const measureWave = () => {
    if (!inView) return;
    const width = contactParticles.clientWidth;
    const height = contactParticles.clientHeight;
    if (!width || !height) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 1.25, Math.sqrt(850000 / (width * height)));
    if (bounds?.width === width && bounds.height === height && bounds.ratio === ratio) {
      schedule();
      return;
    }
    ctx = contactParticles.getContext('2d');
    if (!ctx) return;
    const crestX = width * 0.81;
    const crestY = height * 0.73;
    const crestRadius = Math.min(64, width * 0.095);
    const crestDepth = Math.min(40, height * 0.2);
    bounds = { width, height, ratio, crestX, crestLift: Math.min(16, height * 0.105) };
    contactParticles.width = Math.round(width * ratio);
    contactParticles.height = Math.round(height * ratio);
    ctx.scale(ratio, ratio);

    let seed = 2187;
    const sample = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const count = Math.min(6500, Math.round(width * 5));
    particles = [
      { color: 'rgba(80,143,206,.24)', points: [] },
      { color: 'rgba(80,143,206,.34)', points: [] },
      { color: 'rgba(154,205,255,.46)', points: [] },
    ];
    const tau = Math.PI * 2;
    for (let i = 0; i < count; i++) {
      const u = sample();
      const v = sample();
      const grain = sample();
      const edge = Math.pow(Math.abs(2 * u - 1), 1.65);
      const fold = tau * (v + 0.8 * u);
      const center = 0.91 - edge * (0.60 + 0.15 * Math.cos(u * Math.PI));
      const depth = (v - 0.5) + 0.27 * Math.sin(fold);
      const y = height * (center + (0.15 + edge * 0.35) * depth + 0.037 * Math.sin(2 * tau * u));
      const x = width * u + 4 * Math.sin(fold);
      // Select one small patch of the right fold when building the canvas.
      const distance = ((x - crestX) / crestRadius) ** 2 + ((y - crestY) / crestDepth) ** 2;
      const crestWeight = Math.max(0, 1 - distance) ** 2;
      const drift = tau * (1.7 * u + v * 0.35);
      const layer = grain < 0.52 ? 0 : grain < 0.83 ? 1 : 2;
      particles[layer].points.push({ x, y, crestWeight, size: 0.7 + grain * grain * 1.15, sin: Math.sin(drift), cos: Math.cos(drift) });
    }
    schedule();
  };
  const stop = () => {
    cancelAnimationFrame(frame);
    frame = lastFrame = 0;
    crestStarted = null;
    mouse = undefined;
    strength = 0;
  };
  const contactSize = new ResizeObserver(measureWave);
  const contactVisibility = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    if (inView) {
      contactSize.observe(contactParticles);
      measureWave();
    } else {
      contactSize.disconnect();
      stop();
    }
  });
  contactVisibility.observe(contactParticles);
  copyEmailButton?.addEventListener('emailcopied', () => {
    if (!inView || !ctx || document.hidden || reducedMotionQuery.matches || crestStarted !== null) return;
    crestStarted = performance.now();
    schedule();
  });
  contact.addEventListener('pointermove', event => {
    if (!inView || !fineMouseQuery.matches || reducedMotionQuery.matches || event.pointerType !== 'mouse') return;
    const rect = contactParticles.getBoundingClientRect();
    if (event.clientY < rect.top - 70 || event.clientY > rect.bottom) {
      mouse = undefined;
      return;
    }
    mouse = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    if (strength === 0) {
      cursorX = mouse.x;
      cursorY = mouse.y;
    }
  }, { passive: true });
  contact.addEventListener('pointerleave', () => { mouse = undefined; });
  contact.addEventListener('pointercancel', () => { mouse = undefined; });
  window.addEventListener('scroll', () => { mouse = undefined; }, { passive: true });
  window.addEventListener('blur', () => { mouse = undefined; });
  fineMouseQuery.addEventListener('change', () => { mouse = undefined; });
  reducedMotionQuery.addEventListener('change', () => { stop(); schedule(); });
  document.addEventListener('visibilitychange', () => { stop(); schedule(); });
}

// Keep the portrait stationary; only the surrounding halo follows a fine pointer.
const heroSpotlight = document.querySelector('.hero-visual');
const heroSection = document.querySelector('.hero');
const heroFinePointer = fineMouseQuery;
if (heroSpotlight && heroSection) {
  let spotlightFrame = 0;
  let spotlightX = 0;
  let spotlightY = 0;
  const resetSpotlight = () => {
    window.cancelAnimationFrame(spotlightFrame);
    spotlightFrame = 0;
    heroSpotlight.style.removeProperty('--spotlight-x');
    heroSpotlight.style.removeProperty('--spotlight-y');
  };
  heroSpotlight.addEventListener('pointermove', event => {
    if (reducedMotionQuery.matches || !heroFinePointer.matches) return;
    const bounds = heroSpotlight.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    spotlightX = ((event.clientX - bounds.left) / bounds.width - .5) * 24;
    spotlightY = ((event.clientY - bounds.top) / bounds.height - .5) * 18;
    if (spotlightFrame) return;
    spotlightFrame = window.requestAnimationFrame(() => {
      heroSpotlight.style.setProperty('--spotlight-x', spotlightX + 'px');
      heroSpotlight.style.setProperty('--spotlight-y', spotlightY + 'px');
      spotlightFrame = 0;
    });
  });
  heroSpotlight.addEventListener('pointerleave', resetSpotlight);
  reducedMotionQuery.addEventListener('change', resetSpotlight);
  heroFinePointer.addEventListener('change', resetSpotlight);
  if ('IntersectionObserver' in window) {
    const heroIntroObserver = new IntersectionObserver((entries, observer) => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      heroSection.classList.add('hero-interactions-ready');
      observer.disconnect();
    }, { threshold: .15 });
    heroIntroObserver.observe(heroSection);
  } else {
    heroSection.classList.add('hero-interactions-ready');
  }
}

const heroScene = heroSection?.closest('.hero-scene');
const heroParticles = heroScene?.querySelector('.hero-particles');
if (heroParticles && heroSpotlight && 'IntersectionObserver' in window && 'ResizeObserver' in window) {
  let heroNearby = false;
  let portraitsReady = false;
  const staticHero = window.matchMedia('print, (prefers-reduced-motion: reduce), (forced-colors: active)');
  const loadHeroParticles = () => {
    if (!heroNearby || !portraitsReady || staticHero.matches || document.hidden) return;
    observer.disconnect();
    staticHero.removeEventListener('change', loadHeroParticles);
    document.removeEventListener('visibilitychange', loadHeroParticles);
    import('./assets/hero-particles.js')
      .then(({ initHeroParticles }) => initHeroParticles(heroParticles, heroScene, staticHero))
      .catch(() => { heroParticles.hidden = true; });
  };
  const observer = new IntersectionObserver(([entry]) => {
    heroNearby = entry.isIntersecting;
    loadHeroParticles();
  }, { rootMargin: '120px 0px' });
  observer.observe(heroScene);
  staticHero.addEventListener('change', loadHeroParticles);
  document.addEventListener('visibilitychange', loadHeroParticles);
  Promise.all(Array.from(heroSpotlight.querySelectorAll('img'), image => image.decode().catch(() => {})))
    .then(() => {
      portraitsReady = true;
      loadHeroParticles();
    });
}
