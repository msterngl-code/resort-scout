/* ============================================================
   RESORT SCOUT — Main JavaScript
   Dynamic data loading, filtering, providers, services, dark mode
   ============================================================ */

(function () {
  'use strict';

  /* ===== DARK MODE TOGGLE ===== */
  const themeToggle = document.querySelector('.theme-toggle');
  if (themeToggle) {
    const saved = localStorage.getItem('rs-theme');
    if (saved === 'dark') {
      document.documentElement.setAttribute('data-theme', 'dark');
      themeToggle.textContent = '☀';
    } else if (saved === 'light') {
      document.documentElement.setAttribute('data-theme', 'light');
      themeToggle.textContent = '☾';
    } else {
      themeToggle.textContent = window.matchMedia('(prefers-color-scheme: dark)').matches ? '☀' : '☾';
    }

    themeToggle.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme');
      const isDark = current === 'dark' || (!current && window.matchMedia('(prefers-color-scheme: dark)').matches);
      if (isDark) {
        document.documentElement.setAttribute('data-theme', 'light');
        localStorage.setItem('rs-theme', 'light');
        themeToggle.textContent = '☾';
      } else {
        document.documentElement.setAttribute('data-theme', 'dark');
        localStorage.setItem('rs-theme', 'dark');
        themeToggle.textContent = '☀';
      }
    });
  }


  /* ===== MOBILE NAV TOGGLE ===== */
  const hamburger = document.querySelector('.nav__hamburger');
  const mobileNav = document.querySelector('.nav__mobile');

  if (hamburger && mobileNav) {
    hamburger.addEventListener('click', () => {
      const isOpen = mobileNav.classList.toggle('is-open');
      hamburger.setAttribute('aria-expanded', isOpen);
      const spans = hamburger.querySelectorAll('span');
      if (isOpen) {
        spans[0].style.transform = 'rotate(45deg) translate(5px, 5px)';
        spans[1].style.opacity = '0';
        spans[2].style.transform = 'rotate(-45deg) translate(5px, -5px)';
      } else {
        spans[0].style.transform = '';
        spans[1].style.opacity = '';
        spans[2].style.transform = '';
      }
    });

    mobileNav.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', () => {
        mobileNav.classList.remove('is-open');
        hamburger.setAttribute('aria-expanded', 'false');
        const spans = hamburger.querySelectorAll('span');
        spans[0].style.transform = '';
        spans[1].style.opacity = '';
        spans[2].style.transform = '';
      });
    });
  }


  /* ===== SCROLL FADE-IN (fallback for browsers without scroll-driven animations) ===== */
  const fadeEls = document.querySelectorAll('.fade-up');
  if (fadeEls.length && 'IntersectionObserver' in window) {
    const supportsScrollTimeline = CSS.supports('animation-timeline', 'view()');
    if (!supportsScrollTimeline) {
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach(entry => {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-visible');
              observer.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.1, rootMargin: '0px 0px -40px 0px' }
      );
      fadeEls.forEach(el => observer.observe(el));
    } else {
      fadeEls.forEach(el => el.classList.add('is-visible'));
    }
  } else {
    fadeEls.forEach(el => el.classList.add('is-visible'));
  }


  /* ===== SMOOTH SCROLL FOR ANCHOR LINKS ===== */
  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', (e) => {
      const target = document.querySelector(anchor.getAttribute('href'));
      if (target) {
        e.preventDefault();
        const offset = 80;
        const top = target.getBoundingClientRect().top + window.pageYOffset - offset;
        window.scrollTo({ top, behavior: 'smooth' });
      }
    });
  });


  /* ===== COUNTRY PAGE: DYNAMIC DATA LOADING ===== */
  const spotsGrid = document.querySelector('[data-country]');
  if (!spotsGrid) return;

  const countryKey = spotsGrid.getAttribute('data-country');
  const dataPath = spotsGrid.getAttribute('data-path') || `../data/${countryKey}.json`;
  const providersPath = spotsGrid.getAttribute('data-providers-path') || '../data/providers.json';

  let countryData = null;
  let providersData = null;
  let geoLookup = {};  // name -> [lng, lat]

  // Pretty category labels
  const categoryLabels = {
    'eco-resort': 'Eco-Resort', 'builder': 'Builder', 'land': 'Land',
    'tourist': 'Attraction', 'island': 'Island', 'beach': 'Beach',
    'mountain': 'Mountain', 'cultural': 'Cultural', 'dive-site': 'Dive Site',
    'national-park': 'National Park', 'scenic-route': 'Scenic Route',
    'historical': 'Historical', 'hotel': 'Hotel', 'market': 'Market',
    'museum': 'Museum', 'neighborhood': 'Neighborhood', 'restaurant': 'Restaurant',
    'temple': 'Temple', 'viewpoint': 'Viewpoint', 'waterfall': 'Waterfall',
    'attraction': 'Attraction', 'surfing': 'Surfing'
  };
  function formatCategory(cat) {
    if (!cat) return 'Spot';
    return categoryLabels[cat.toLowerCase()] || cat.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
  }

  // Category icon map
  const categoryIcons = {
    hospitals: '🏥',
    hotels: '🏨',
    restaurants: '🍽',
    tourist_attractions: '🏛',
    banking: '🏦',
    transport: '🚐',
    other: '📋',
    global_architects: '🏗',
    legal: '⚖',
    immigration: '🛂',
    dental: '🦷',
    builders: '🔨'
  };

  // Fetch country data, providers, and GeoJSON in parallel
  Promise.all([
    fetch(dataPath).then(r => r.json()),
    fetch(providersPath).then(r => r.json()).catch(() => ({})),
    fetch('../data/all-spots.geojson').then(r => r.json()).catch(() => ({ features: [] }))
  ]).then(([country, providers, geojson]) => {
    countryData = country;
    providersData = providers;
    // Build coordinate lookup from GeoJSON
    if (geojson && geojson.features) {
      geojson.features.forEach(f => {
        if (f.properties && f.properties.name && f.geometry && f.geometry.coordinates) {
          geoLookup[f.properties.name] = f.geometry.coordinates; // [lng, lat]
        }
      });
    }
    renderCountryPage(country, providers);
  }).catch(err => {
    console.error('Failed to load data:', err);
    spotsGrid.innerHTML = '<p style="text-align:center;padding:2rem;color:var(--text-tertiary);">Failed to load spot data. Please refresh.</p>';
  });


  function renderCountryPage(data, providers) {
    const { country, spots } = data;

    // Update hero stats
    const heroStats = document.querySelector('.country-hero__stats');
    if (heroStats) {
      heroStats.innerHTML = `
        <span class="country-hero__stat">${country.daily_budget}/day</span>
        <span class="country-hero__stat">${country.num_spots} spots</span>
        <span class="country-hero__stat">${country.currency}</span>
      `;
    }

    // Update hero subtitle
    const heroSubtitle = document.querySelector('.country-hero__content p');
    if (heroSubtitle) {
      heroSubtitle.textContent = country.tagline;
    }

    // Render services summary bar
    renderServicesBar(country);

    // Build category list from spots
    const categories = [...new Set(spots.map(s => s.category))].sort();

    // Render filter tabs
    renderFilterTabs(categories);

    // Render spot cards
    renderSpots(spots, providers);

    // Render providers section
    renderProviders(providers, country.key);
  }


  function renderServicesBar(country) {
    const servicesBar = document.querySelector('.services-bar');
    if (!servicesBar || !country.services_available) return;

    const services = country.services_available;
    servicesBar.innerHTML = Object.entries(services)
      .filter(([, count]) => count > 0)
      .map(([type, count]) => {
        const icon = categoryIcons[type] || '📋';
        const label = type.replace(/_/g, ' ');
        return `<span class="services-bar__item">
          <span>${icon}</span>
          <span>${label}</span>
          <span class="services-bar__count">${count}</span>
        </span>`;
      }).join('');
  }


  function renderFilterTabs(categories) {
    const tabBar = document.querySelector('.tab-bar');
    if (!tabBar) return;

    const allCategories = ['all', ...categories];
    const labels = {
      'all': 'All Spots',
      'eco-resort': 'Eco-Resorts',
      'builder': 'Builders',
      'land': 'Land',
      'tourist': 'Attractions',
      'island': 'Islands',
      'beach': 'Beaches',
      'mountain': 'Mountains',
      'cultural': 'Cultural',
      'dive-site': 'Dive Sites',
      'national-park': 'National Parks',
      'scenic-route': 'Scenic Routes',
      'historical': 'Historical',
      'hotel': 'Hotels',
      'market': 'Markets',
      'museum': 'Museums',
      'neighborhood': 'Neighborhoods',
      'restaurant': 'Restaurants',
      'temple': 'Temples',
      'viewpoint': 'Viewpoints',
      'waterfall': 'Waterfalls',
      'attraction': 'Attractions',
      'surfing': 'Surfing'
    };

    tabBar.innerHTML = allCategories.map(cat => {
      const label = labels[cat] || cat.charAt(0).toUpperCase() + cat.slice(1);
      return `<button class="tab-btn${cat === 'all' ? ' active' : ''}" data-filter="${cat}">${label}</button>`;
    }).join('');

    // Search box — insert after tab bar
    let searchBox = document.querySelector('.spot-search');
    if (!searchBox) {
      searchBox = document.createElement('input');
      searchBox.type = 'search';
      searchBox.className = 'spot-search';
      searchBox.placeholder = 'Search spots by name or location…';
      tabBar.parentNode.insertBefore(searchBox, tabBar.nextSibling);
    }

    function applyFilters() {
      const activeBtn = tabBar.querySelector('.tab-btn.active');
      const filter = activeBtn ? activeBtn.getAttribute('data-filter') : 'all';
      const query = (searchBox.value || '').toLowerCase().trim();

      document.querySelectorAll('.spot-card[data-category]').forEach(card => {
        const catMatch = filter === 'all' || card.getAttribute('data-category') === filter;
        let searchMatch = true;
        if (query) {
          const text = (card.getAttribute('data-name') + ' ' + card.getAttribute('data-location')).toLowerCase();
          searchMatch = text.includes(query);
        }
        card.style.display = catMatch && searchMatch ? '' : 'none';
      });
    }

    // Bind filter events
    tabBar.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        tabBar.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        applyFilters();
      });
    });

    // Bind search events
    searchBox.addEventListener('input', applyFilters);
  }


  function renderSpots(spots, providers) {
    spotsGrid.innerHTML = spots.map(spot => {
      const catClass = spot.category ? `spot-card__cat-badge--${spot.category}` : '';
      const catLabel = formatCategory(spot.category);
      const hasBookIntel = spot.source_books && spot.source_books.length > 0;

      // Image or gradient placeholder — prefer images array, fall back to image_url
      const cardImg = (spot.images && spot.images.length > 0) ? spot.images[0] : spot.image_url;
      const imageHTML = cardImg
        ? `<img src="${escapeHTML(cardImg)}" alt="${escapeHTML(spot.name)}" loading="lazy" onerror="this.parentElement.innerHTML='<div style=\\'width:100%;height:100%;background:linear-gradient(135deg, var(--surface-alt), var(--green-pale));display:flex;align-items:center;justify-content:center;color:var(--text-tertiary);font-size:0.8rem;\\'>Photo unavailable</div>'">`
        : `<div style="width:100%;height:100%;background:linear-gradient(135deg, var(--surface-alt), var(--green-pale));display:flex;align-items:center;justify-content:center;color:var(--text-tertiary);font-size:0.8rem;">No photo yet</div>`;

      // Nearby services pills
      let servicesHTML = '';
      if (spot.nearby_services) {
        const pills = Object.entries(spot.nearby_services)
          .filter(([, ids]) => ids.length > 0)
          .map(([type, ids]) => {
            const icon = categoryIcons[type] || '📋';
            const label = type.replace(/_/g, ' ');
            return `<button class="service-pill" data-service-type="${escapeHTML(type)}" data-provider-ids='${JSON.stringify(ids)}'>
              <span class="service-pill__icon">${icon}</span>
              ${ids.length} ${label}
            </button>`;
          }).join('');
        if (pills) {
          servicesHTML = `<div class="spot-card__services">${pills}</div><div class="service-pill__details" data-spot-services></div>`;
        }
      }

      // Contact links
      let contactHTML = '';
      const links = [];
      if (spot.booking_url) links.push(`<a href="${escapeHTML(spot.booking_url)}" target="_blank" rel="noopener" class="contact-link contact-link--booking">Book Now</a>`);
      if (spot.contact && /^[\w.-]+\.\w{2,}/.test(spot.contact)) {
        const href = spot.contact.startsWith('http') ? spot.contact : 'https://' + spot.contact;
        links.push(`<a href="${escapeHTML(href)}" target="_blank" rel="noopener" class="contact-link">Website</a>`);
      }
      if (spot.email) links.push(`<a href="mailto:${escapeHTML(spot.email)}" class="contact-link contact-link--email">Email</a>`);
      if (spot.phone) {
        const cleanPh = spot.phone.replace(/[^+\d]/g, '');
        links.push(`<a href="tel:${escapeHTML(spot.phone)}" class="contact-link">📞 Call</a>`);
        links.push(`<a href="https://wa.me/${cleanPh.replace(/^\+/, '')}" target="_blank" rel="noopener" class="contact-link contact-link--whatsapp">💬 WhatsApp</a>`);
      }
      if (links.length) {
        contactHTML = `<div class="spot-card__contact">${links.join('')}</div>`;
      }

      return `<div class="spot-card" data-category="${escapeHTML(spot.category || '')}" data-name="${escapeHTML(spot.name || '')}" data-location="${escapeHTML(spot.location || '')}">
        <div class="spot-card__image">
          ${imageHTML}
          <span class="spot-card__cat-badge ${catClass}">${catLabel}</span>
        </div>
        <div class="spot-card__body">
          <h4>${escapeHTML(spot.name)}${hasBookIntel ? '<span class="spot-card__book-badge">📚 Book Intel</span>' : ''}</h4>
          <div class="spot-card__location">${escapeHTML(spot.location || '')}</div>
          <p class="spot-card__desc">${escapeHTML(spot.description || '')}</p>
          <div class="spot-card__meta">
            ${spot.price_range ? `<span class="spot-card__tag spot-card__tag--price">${escapeHTML(spot.price_range)}</span>` : ''}
            ${spot.scooter_distance ? `<span class="spot-card__tag">${escapeHTML(spot.scooter_distance)}</span>` : ''}
          </div>
          ${spot.why_visit && !isDuplicateText(spot.why_visit, spot.description) ? `<p class="spot-card__why"><em>${escapeHTML(spot.why_visit)}</em></p>` : ''}
          ${servicesHTML}
          ${contactHTML}
        </div>
      </div>`;
    }).join('');

    // Bind spot card click events — open detail modal
    spotsGrid.querySelectorAll('.spot-card').forEach((card, i) => {
      card._spotData = spots[i];
      card.addEventListener('click', (e) => {
        // Don't open modal if user clicked a link, button, or service pill
        if (e.target.closest('a, button, .service-pill, .service-pill__details')) return;
        openSpotDetail(spots[i]);
      });
    });

    // Bind service pill click events
    spotsGrid.querySelectorAll('.service-pill').forEach(pill => {
      pill.addEventListener('click', () => {
        const ids = JSON.parse(pill.getAttribute('data-provider-ids'));
        const type = pill.getAttribute('data-service-type');
        const detailsEl = pill.closest('.spot-card__body').querySelector('[data-spot-services]');
        if (!detailsEl) return;

        // Toggle
        if (pill.classList.contains('is-expanded')) {
          pill.classList.remove('is-expanded');
          detailsEl.classList.remove('is-visible');
          detailsEl.innerHTML = '';
          return;
        }

        // Close other pills in same card
        pill.closest('.spot-card__body').querySelectorAll('.service-pill.is-expanded').forEach(p => p.classList.remove('is-expanded'));
        pill.classList.add('is-expanded');

        // Look up providers
        const providerItems = ids.map(id => lookupProvider(id, providersData)).filter(Boolean);
        if (providerItems.length === 0) {
          detailsEl.innerHTML = '<p style="font-size:0.8rem;color:var(--text-tertiary);">Provider details not available</p>';
        } else {
          detailsEl.innerHTML = providerItems.map(p => `
            <div class="service-provider-item">
              <div class="service-provider-item__name">${escapeHTML(p.name)}</div>
              ${p.city ? `<div style="font-size:0.72rem;color:var(--accent);margin-top:0.1rem;">${escapeHTML(p.city)}</div>` : ''}
              ${p.description ? `<div class="service-provider-item__desc">${escapeHTML(truncate(p.description, 120))}</div>` : ''}
              ${p.source_books ? `<div class="service-provider-item__source">Source: ${p.source_books.join(', ')}</div>` : ''}
            </div>
          `).join('');
        }
        detailsEl.classList.add('is-visible');
      });
    });
  }


  function renderProviders(allProviders, countryKey) {
    const section = document.querySelector('.providers-section');
    if (!section) return;

    const countryProviders = allProviders[countryKey];
    if (!countryProviders) {
      section.style.display = 'none';
      return;
    }

    const toggle = section.querySelector('.providers-section__toggle');
    const content = section.querySelector('.providers-section__content');
    const inner = content ? content.querySelector('div') : null;

    if (toggle && content) {
      toggle.addEventListener('click', () => {
        toggle.classList.toggle('is-open');
        content.classList.toggle('is-open');
      });
    }

    // Provider search
    const searchInput = section.querySelector('.provider-search');

    // Render categories
    if (!inner) return;

    const totalCount = Object.values(countryProviders).reduce((sum, arr) => sum + arr.length, 0);
    toggle.innerHTML = `Service Providers <span style="font-family:var(--font-mono);font-size:0.7em;color:var(--accent);margin-left:0.5rem;">${totalCount}</span>`;
    toggle.innerHTML += ''; // the ::after pseudo handles the +/−

    let html = '';
    for (const [category, items] of Object.entries(countryProviders)) {
      const icon = categoryIcons[category] || '📋';
      const label = category.replace(/_/g, ' ');
      html += `<div class="provider-category" data-provider-cat="${escapeHTML(category)}">
        <div class="provider-category__header">
          <span>${icon}</span>
          <span class="provider-category__title">${label}</span>
          <span class="provider-category__count">${items.length}</span>
        </div>
        <div class="provider-grid">
          ${items.map(p => `
            <div class="provider-card" data-search-text="${escapeHTML((p.name + ' ' + (p.city || '') + ' ' + (p.description || '')).toLowerCase())}">
              <div class="provider-card__name">${escapeHTML(p.name)}</div>
              ${p.city ? `<div class="provider-card__city">${escapeHTML(p.city)}</div>` : ''}
              ${p.description ? `<div class="provider-card__desc">${escapeHTML(truncate(p.description, 150))}</div>` : ''}
              ${p.source_books ? `<div class="provider-card__source">📚 ${p.source_books.join(', ')}</div>` : ''}
            </div>
          `).join('')}
        </div>
      </div>`;
    }
    inner.innerHTML = html;

    // Search functionality
    if (searchInput) {
      searchInput.addEventListener('input', () => {
        const query = searchInput.value.toLowerCase().trim();
        inner.querySelectorAll('.provider-card').forEach(card => {
          const text = card.getAttribute('data-search-text') || '';
          card.style.display = query === '' || text.includes(query) ? '' : 'none';
        });
        // Hide empty categories
        inner.querySelectorAll('.provider-category').forEach(cat => {
          const visible = cat.querySelectorAll('.provider-card:not([style*="display: none"])').length;
          cat.style.display = visible > 0 || query === '' ? '' : 'none';
        });
      });
    }
  }


  /* ===== UTILITIES ===== */

  function lookupProvider(id, allProviders) {
    if (!allProviders || !id) return null;
    for (const country of Object.values(allProviders)) {
      for (const category of Object.values(country)) {
        if (Array.isArray(category)) {
          const found = category.find(p => p.id === id);
          if (found) return found;
        }
      }
    }
    return null;
  }

  function escapeHTML(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  function truncate(str, maxLen) {
    if (!str || str.length <= maxLen) return str || '';
    return str.slice(0, maxLen).trimEnd() + '…';
  }

  function isDuplicateText(a, b) {
    if (!a || !b) return false;
    const na = a.trim().slice(0, 60);
    const nb = b.trim().slice(0, 60);
    return na === nb;
  }


  /* ===== SPOT DETAIL MODAL ===== */

  let leafletLoaded = false;
  let leafletLoading = false;
  const leafletCallbacks = [];

  function loadLeaflet(cb) {
    if (leafletLoaded) { cb(); return; }
    leafletCallbacks.push(cb);
    if (leafletLoading) return;
    leafletLoading = true;

    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
    document.head.appendChild(link);

    const script = document.createElement('script');
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    script.onload = () => {
      leafletLoaded = true;
      leafletCallbacks.forEach(fn => fn());
      leafletCallbacks.length = 0;
    };
    document.head.appendChild(script);
  }

  function openSpotDetail(spot) {
    // Remove existing modal if any
    closeSpotDetail();

    const coords = geoLookup[spot.name]; // [lng, lat] or undefined
    const catLabel = formatCategory(spot.category);

    // Build gallery HTML — supports multiple images
    const images = spot.images && spot.images.length > 0
      ? spot.images
      : spot.image_url ? [spot.image_url] : [];

    let galleryHTML = '';
    if (images.length > 0) {
      const filmstripItems = images.map((url, i) =>
        `<img src="${escapeHTML(url)}" alt="${escapeHTML(spot.name)} photo ${i + 1}" loading="lazy" onerror="this.style.display='none'" />`
      ).join('');
      const dotsHTML = images.length > 1
        ? `<div class="spot-modal__dots">${images.map((_, i) => `<span class="spot-modal__dot${i === 0 ? ' active' : ''}"></span>`).join('')}</div>`
        : '';
      galleryHTML = `
        <div class="spot-modal__gallery">
          <div class="spot-modal__filmstrip">${filmstripItems}</div>
          ${dotsHTML}
        </div>`;
    } else {
      galleryHTML = `
        <div class="spot-modal__gallery">
          <div class="spot-modal__gallery-placeholder">No photos available</div>
        </div>`;
    }

    // Build meta tags
    let metaHTML = '';
    const tags = [];
    if (spot.price_range) tags.push(`<span class="spot-modal__tag spot-modal__tag--price">${escapeHTML(spot.price_range)}</span>`);
    if (spot.scooter_distance) tags.push(`<span class="spot-modal__tag">🛵 ${escapeHTML(spot.scooter_distance)}</span>`);
    if (tags.length) metaHTML = `<div class="spot-modal__meta">${tags.join('')}</div>`;

    // Build why_visit
    let whyHTML = '';
    if (spot.why_visit && !isDuplicateText(spot.why_visit, spot.description)) {
      whyHTML = `<div class="spot-modal__why">${escapeHTML(spot.why_visit)}</div>`;
    }

    // Build contact links
    let contactsHTML = '';
    const clinks = [];
    if (spot.booking_url) clinks.push(`<a href="${escapeHTML(spot.booking_url)}" target="_blank" rel="noopener" class="spot-modal__contact-link spot-modal__contact-link--booking">🔗 Book / Inquire</a>`);
    if (spot.contact && /^[\w.-]+\.\w{2,}/.test(spot.contact)) {
      const href = spot.contact.startsWith('http') ? spot.contact : 'https://' + spot.contact;
      clinks.push(`<a href="${escapeHTML(href)}" target="_blank" rel="noopener" class="spot-modal__contact-link">🌐 Website</a>`);
    }
    if (spot.email) clinks.push(`<a href="mailto:${escapeHTML(spot.email)}" class="spot-modal__contact-link">✉ Email</a>`);
    if (spot.phone) {
      const cleanPhone = spot.phone.replace(/[^+\d]/g, '');
      clinks.push(`<a href="tel:${escapeHTML(spot.phone)}" class="spot-modal__contact-link">📞 Call</a>`);
      clinks.push(`<a href="https://wa.me/${cleanPhone.replace(/^\+/, '')}" target="_blank" rel="noopener" class="spot-modal__contact-link spot-modal__contact-link--whatsapp">💬 WhatsApp</a>`);
    }
    if (clinks.length) {
      contactsHTML = `<div class="spot-modal__contacts">${clinks.join('')}</div>`;
    }

    // Build nearby services
    let servicesHTML = '';
    if (spot.nearby_services) {
      const pills = Object.entries(spot.nearby_services)
        .filter(([, ids]) => ids.length > 0)
        .map(([type, ids]) => {
          const icon = categoryIcons[type] || '📋';
          const label = type.replace(/_/g, ' ');
          return `<span class="spot-modal__tag"><span>${icon}</span> ${ids.length} ${label}</span>`;
        }).join('');
      if (pills) {
        servicesHTML = `
          <hr class="spot-modal__divider">
          <div class="spot-modal__services-title">Nearby Services</div>
          <div class="spot-modal__services">${pills}</div>`;
      }
    }

    // Build map section
    let mapHTML = '';
    if (coords) {
      mapHTML = `
        <hr class="spot-modal__divider">
        <div class="spot-modal__map-wrap">
          <div class="spot-modal__map" id="spot-detail-map"></div>
        </div>
        <div class="spot-modal__coords">${coords[1].toFixed(4)}, ${coords[0].toFixed(4)}</div>`;
    }

    // Build sources
    let sourcesHTML = '';
    if (spot.source_books && spot.source_books.length) {
      sourcesHTML = `<div class="spot-modal__sources">📚 Sources: ${spot.source_books.join(', ')}</div>`;
    }

    // Assemble modal
    const backdrop = document.createElement('div');
    backdrop.className = 'spot-modal-backdrop';
    backdrop.innerHTML = `
      <div class="spot-modal" role="dialog" aria-modal="true" aria-label="${escapeHTML(spot.name)}">
        <button class="spot-modal__close" aria-label="Close">&times;</button>
        ${galleryHTML}
        <div class="spot-modal__body">
          <div class="spot-modal__header">
            <h2 class="spot-modal__name">${escapeHTML(spot.name)}</h2>
            <span class="spot-modal__badge">${escapeHTML(catLabel)}</span>
          </div>
          <div class="spot-modal__location">${escapeHTML(spot.location || '')}</div>
          ${metaHTML}
          <p class="spot-modal__desc">${escapeHTML(spot.description || '')}</p>
          ${whyHTML}
          ${contactsHTML}
          ${servicesHTML}
          ${mapHTML}
          ${sourcesHTML}
        </div>
      </div>`;

    document.body.appendChild(backdrop);
    document.body.classList.add('spot-modal-open');

    // Trigger animation
    requestAnimationFrame(() => {
      backdrop.classList.add('is-visible');
    });

    // Filmstrip scroll tracking for dots
    if (images.length > 1) {
      const filmstrip = backdrop.querySelector('.spot-modal__filmstrip');
      const dots = backdrop.querySelectorAll('.spot-modal__dot');
      if (filmstrip && dots.length) {
        filmstrip.addEventListener('scroll', () => {
          const scrollLeft = filmstrip.scrollLeft;
          const itemWidth = filmstrip.offsetWidth;
          const idx = Math.round(scrollLeft / itemWidth);
          dots.forEach((d, i) => d.classList.toggle('active', i === idx));
        });
      }
    }

    // Close handlers
    backdrop.querySelector('.spot-modal__close').addEventListener('click', closeSpotDetail);
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeSpotDetail();
    });

    // ESC key
    document.addEventListener('keydown', handleModalEsc);

    // Init Leaflet map if we have coordinates
    if (coords) {
      loadLeaflet(() => {
        const mapEl = document.getElementById('spot-detail-map');
        if (!mapEl) return;
        const lat = coords[1];
        const lng = coords[0];
        const map = L.map(mapEl, {
          scrollWheelZoom: false,
          zoomControl: true,
          dragging: true,
          attributionControl: false
        }).setView([lat, lng], 13);

        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 18
        }).addTo(map);

        L.marker([lat, lng]).addTo(map)
          .bindPopup(escapeHTML(spot.name))
          .openPopup();

        // Fix map tiles not rendering (container size issue)
        setTimeout(() => map.invalidateSize(), 100);
      });
    }
  }

  function closeSpotDetail() {
    const backdrop = document.querySelector('.spot-modal-backdrop');
    if (!backdrop) return;

    document.removeEventListener('keydown', handleModalEsc);
    backdrop.classList.remove('is-visible');

    // Wait for animation to finish before removing
    setTimeout(() => {
      backdrop.remove();
      document.body.classList.remove('spot-modal-open');
    }, 350);
  }

  function handleModalEsc(e) {
    if (e.key === 'Escape') closeSpotDetail();
  }

})();
