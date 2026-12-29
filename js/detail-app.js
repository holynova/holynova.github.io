/**
 * Editorial Gallery Application Controller
 * Inspired by vibedesign.tips — tailored for holynova Portfolio (xiaosang.cc)
 * Handles catalog loading, category tabs, sort/saved segments, search field,
 * bilingual copy, light/dark themes & progressive rendering.
 */

(function () {
  'use strict';

  async function fetchCatalog() {
    const response = await fetch('./data/repos.json', { cache: 'no-store' });
    if (!response.ok) throw new Error('Could not load the project catalog');
    const data = await response.json();
    if (!Array.isArray(data?.categories)) throw new Error('Invalid project catalog');
    return data;
  }

  // Start fetching immediately while the document finishes parsing.
  const initialCatalog = fetchCatalog().catch(() => null);

  function loadLikes() {
    try {
      const saved = localStorage.getItem('detail_portfolio_likes');
      return saved ? new Set(JSON.parse(saved)) : new Set();
    } catch (e) {
      return new Set();
    }
  }

  function saveLikes() {
    const list = Array.from(state.likedRepos);
    try {
      localStorage.setItem('detail_portfolio_likes', JSON.stringify(list));
    } catch (e) {}
    syncLikesToServer(list);
  }

  function syncLikesToServer(list) {
    const endpoint = document.documentElement.dataset.likesApi;
    if (!endpoint) return;
    fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(list)
    }).catch(() => {});
  }

  // 16 fills 4 clean rows on 4-col desktop (and 8 rows on 2-col) while keeping initial load fast.
  const BATCH_SIZE = 16;

  const COPY = {
    zh: {
      all: '全部',
      saved: '收藏',
      searchPlaceholder: '搜索作品…',
      clearSearch: '清除搜索',
      clearFilters: '清除筛选',
      favorite: '收藏 {name}',
      unfavorite: '取消收藏 {name}',
      github: '查看 {name} 的 GitHub 源码',
      open: '打开作品',
      overview: '软件介绍',
      development: '开发记录',
      tryWeb: '直接体验',
      mobileTag: '移动端',
      pinnedTag: '置顶',
      loadingCatalog: '正在加载作品…',
      resultSummary: '显示 {shown} / {total} 个作品',
      noResults: '没有符合条件的作品',
      loadMore: '加载更多 ({count})',
      progress: '已显示 {shown} / {total}',
      loading: '正在加载更多作品…',
      allShown: '已展示全部 {total} 个作品',
      emptyFavoritesTitle: '还没有收藏的作品',
      emptyFavoritesBody: '点击任意作品卡片右上角的爱心图标即可收藏',
      emptySearchTitle: '未找到相关作品',
      emptySearchBody: '试试更换搜索关键词或切换分类',
      loadErrorTitle: '作品目录暂时无法加载',
      loadErrorBody: '请检查网络后重试。',
      retry: '重试',
      languageToEnglish: '切换为英文',
      languageToChinese: '切换为中文',
      themeToLight: '切换到浅色模式',
      themeToDark: '切换到深色模式'
    },
    en: {
      all: 'All',
      saved: 'Saved',
      searchPlaceholder: 'Search projects…',
      clearSearch: 'Clear search',
      clearFilters: 'Clear filters',
      favorite: 'Save {name}',
      unfavorite: 'Remove {name} from saved',
      github: 'View {name} on GitHub',
      open: 'Open project',
      overview: 'Overview',
      development: 'Dev notes',
      tryWeb: 'Try it',
      mobileTag: 'Mobile',
      pinnedTag: 'Pinned',
      loadingCatalog: 'Loading projects…',
      resultSummary: 'Showing {shown} of {total} projects',
      noResults: 'No matching projects',
      loadMore: 'Load {count} more',
      progress: 'Showing {shown} of {total}',
      loading: 'Loading more projects…',
      allShown: 'All {total} projects displayed',
      emptyFavoritesTitle: 'No saved projects yet',
      emptyFavoritesBody: 'Click the heart icon on any card to save it here',
      emptySearchTitle: 'No matching projects',
      emptySearchBody: 'Try adjusting your keywords or selecting another category',
      loadErrorTitle: 'Project catalog temporarily unavailable',
      loadErrorBody: 'Please check your connection and try again.',
      retry: 'Try again',
      languageToEnglish: 'Switch to English',
      languageToChinese: 'Switch to Chinese',
      themeToLight: 'Switch to light mode',
      themeToDark: 'Switch to dark mode'
    }
  };

  function readStorage(key, fallback) {
    try {
      return localStorage.getItem(key) || fallback;
    } catch (e) {
      return fallback;
    }
  }

  const state = {
    catalogStatus: 'loading',
    allRepos: [],
    categories: [],
    activeCategory: 'all', // 'all' or category id
    favoritesOnly: false,
    searchQuery: '',
    sortMode: 'latest', // 'latest', 'stars', 'alpha'
    likedRepos: loadLikes(),
    currentLang: readStorage('detail_portfolio_lang', 'zh'),
    currentTheme: readStorage('xiaosang_vibe_theme', 'light'),
    filteredRepos: [],
    renderedCount: 0,
    renderedCards: [],
    masonryCols: [],
    colHeights: [],
    currentColCount: 4,
    isLoadingMore: false,
    userHasScrolled: false
  };

  const DOM = {};

  function t(key, values = {}) {
    let text = COPY[state.currentLang]?.[key] || COPY.en[key] || key;
    Object.entries(values).forEach(([name, value]) => {
      text = text.replaceAll(`{${name}}`, String(value));
    });
    return text;
  }

  function escapeHtml(value) {
    return String(value ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#039;');
  }

  function repoDescription(repo) {
    const desc = repo?.desc || {};
    return desc[state.currentLang] || desc.zh || desc.en || '';
  }

  function categoryName(repo) {
    const name = repo?.categoryName || {};
    return name[state.currentLang] || name.zh || name.en || '';
  }

  function formatStars(stars) {
    const value = Number(stars) || 0;
    if (value <= 0) return '';
    return value >= 1000 ? `${(value / 1000).toFixed(1).replace(/\.0$/, '')}k` : String(value);
  }

  function formatDate(repo) {
    const raw = repo?.pushed_at || repo?.commit_time || '';
    const match = String(raw).match(/^(\d{4})-(\d{2})/);
    return match ? `${match[1]}.${match[2]}` : '';
  }

  function normalizeSearch(value) {
    return String(value ?? '').normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ');
  }

  function indexRepo(repo) {
    const titles = [repo.name, repo.title?.zh, repo.title?.en].map(normalizeSearch);
    const viewportTokens = repo.viewport === 'mobile' ? 'mobile 移动端 手机' : '';
    const videoTokens = repo.video || repo.motionWebp ? 'video demo 动态 视频' : '';
    const pinnedTokens = isRepoPinned(repo) ? 'pinned pin 置顶 推荐' : '';
    const details = [repo.desc?.zh, repo.desc?.en, repo.summary?.zh, repo.summary?.en, repo.lang, repo.categoryName?.zh, repo.categoryName?.en, viewportTokens, videoTokens, pinnedTokens];
    repo.searchTitles = titles;
    repo.searchDetails = details.map(normalizeSearch).join('\0');
    repo.timestamp = Date.parse(repo.commit_time || repo.pushed_at) || 0;
  }

  function searchRank(repo, query) {
    if (repo.searchTitles.includes(query)) return 0;
    if (repo.searchTitles.some(title => title.includes(query))) return 1;
    return repo.searchDetails.includes(query) ? 2 : 3;
  }

  function pinRank(repo) {
    if (typeof repo?.pinned === 'number' && Number.isFinite(repo.pinned) && repo.pinned > 0) {
      return repo.pinned;
    }
    return repo?.pinned === true ? 999 : Infinity;
  }

  function isRepoPinned(repo) {
    return pinRank(repo) < Infinity;
  }

  function createNamePlaceholder(name) {
    const placeholder = document.createElement('div');
    placeholder.className = 'card-name-placeholder';
    const label = document.createElement('span');
    label.className = 'placeholder-repo-name';
    label.textContent = name;
    placeholder.appendChild(label);
    return placeholder;
  }

  document.addEventListener('DOMContentLoaded', init);

  async function init() {
    cacheDOM();
    applyTheme(state.currentTheme);
    applyLanguage(state.currentLang);
    bindEvents();
    if (state.likedRepos.size > 0) {
      syncLikesToServer(Array.from(state.likedRepos));
    }
    await loadData(initialCatalog);
  }

  function cacheDOM() {
    DOM.bio = document.querySelector('.bio');
    DOM.topBar = document.getElementById('top-bar');
    DOM.grid = document.getElementById('masonry-grid');
    DOM.tabsContainer = document.getElementById('category-tabs');
    DOM.sortSegGroup = document.getElementById('sort-seg-group');
    DOM.favoritesTabBtn = document.getElementById('favorites-tab-btn');
    DOM.favoritesCount = document.getElementById('favorites-count');
    DOM.searchInput = document.getElementById('search-input');
    DOM.searchClearBtn = document.getElementById('search-clear-btn');
    DOM.statusStrip = document.getElementById('status-strip');
    DOM.resultsSummary = document.getElementById('results-summary');
    DOM.clearFiltersBtn = document.getElementById('clear-filters-btn');
    DOM.themeBtn = document.getElementById('theme-toggle-btn');
    DOM.langBtn = document.getElementById('lang-toggle-btn');
    DOM.langLabel = document.getElementById('lang-label');
    DOM.scrollSentinel = document.getElementById('scroll-sentinel');
    DOM.scrollStatus = document.getElementById('scroll-status');
  }

  let searchTimer = 0;

  function getToolbarStickyTop() {
    return DOM.bio ? Math.round(DOM.bio.offsetTop + DOM.bio.offsetHeight) : 0;
  }

  function scrollToResultsTop() {
    const stickyTop = getToolbarStickyTop();
    if (window.scrollY > stickyTop) {
      window.scrollTo({ top: stickyTop, behavior: 'instant' });
    }
  }

  function flushPendingSearch() {
    if (!searchTimer) return;
    clearTimeout(searchTimer);
    searchTimer = 0;
    state.searchQuery = normalizeSearch(DOM.searchInput.value);
  }

  function scheduleSearch() {
    DOM.searchClearBtn.hidden = !DOM.searchInput.value;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(updateSearch, 120);
  }

  function updateSearch() {
    clearTimeout(searchTimer);
    searchTimer = 0;
    const query = normalizeSearch(DOM.searchInput.value);
    DOM.searchClearBtn.hidden = !DOM.searchInput.value;
    if (query === state.searchQuery) return;
    state.searchQuery = query;
    renderFilteredRepos();
    scrollToResultsTop();
  }

  function clearSearch() {
    clearTimeout(searchTimer);
    searchTimer = 0;
    DOM.searchInput.value = '';
    updateSearch();
    DOM.searchInput.focus({ preventScroll: true });
  }

  function resetAllFilters() {
    clearTimeout(searchTimer);
    searchTimer = 0;
    state.activeCategory = 'all';
    state.favoritesOnly = false;
    state.searchQuery = '';
    if (DOM.searchInput) DOM.searchInput.value = '';
    renderCategoryTabs();
    updateSegmentControls();
    renderFilteredRepos();
  }

  function updateSegmentControls() {
    if (!DOM.sortSegGroup) return;
    DOM.sortSegGroup.querySelectorAll('[data-sort]').forEach(btn => {
      const active = btn.dataset.sort === state.sortMode;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    if (DOM.favoritesTabBtn) {
      DOM.favoritesTabBtn.classList.toggle('active', state.favoritesOnly);
      DOM.favoritesTabBtn.setAttribute('aria-pressed', String(state.favoritesOnly));
    }
    if (DOM.favoritesCount) {
      const count = state.likedRepos.size;
      DOM.favoritesCount.textContent = String(count);
      DOM.favoritesCount.hidden = count === 0;
    }
  }

  function bindEvents() {
    // Sticky top bar subtle hairline on scroll
    let lastScrolled = false;
    const updateScrollState = () => {
      const isScrolled = window.scrollY >= Math.max(8, getToolbarStickyTop() - 1);
      if (isScrolled !== lastScrolled) {
        lastScrolled = isScrolled;
        if (DOM.topBar) DOM.topBar.classList.toggle('is-scrolled', isScrolled);
      }
    };
    window.addEventListener('scroll', updateScrollState, { passive: true });
    window.addEventListener('wheel', () => { state.userHasScrolled = true; }, { passive: true });
    window.addEventListener('touchmove', () => { state.userHasScrolled = true; }, { passive: true });
    updateScrollState();

    // Sort & Saved segmented controls
    if (DOM.sortSegGroup) {
      DOM.sortSegGroup.querySelectorAll('[data-sort]').forEach(btn => {
        btn.addEventListener('click', () => {
          const mode = btn.dataset.sort;
          if (!['latest', 'stars', 'alpha'].includes(mode) || mode === state.sortMode) return;
          flushPendingSearch();
          state.sortMode = mode;
          updateSegmentControls();
          renderFilteredRepos();
        });
      });
    }

    if (DOM.favoritesTabBtn) {
      DOM.favoritesTabBtn.addEventListener('click', () => {
        flushPendingSearch();
        state.favoritesOnly = !state.favoritesOnly;
        updateSegmentControls();
        renderFilteredRepos();
      });
    }

    DOM.searchInput.addEventListener('input', event => {
      DOM.searchClearBtn.hidden = !DOM.searchInput.value;
      if (!event.isComposing) scheduleSearch();
    });
    DOM.searchInput.addEventListener('compositionend', updateSearch);
    DOM.searchInput.addEventListener('keydown', event => {
      if (event.key === 'Enter' && !event.isComposing) {
        event.preventDefault();
        updateSearch();
      }
    });
    DOM.searchClearBtn.addEventListener('click', clearSearch);
    if (
      document.activeElement === document.body &&
      !location.hash &&
      window.matchMedia('(hover: hover) and (pointer: fine)').matches &&
      window.innerWidth > 820
    ) {
      DOM.searchInput.focus({ preventScroll: true });
    }

    const rail = DOM.tabsContainer.parentElement;
    const updateEdges = () => {
      rail.classList.toggle('has-left', rail.scrollLeft > 1);
      rail.classList.toggle('has-right', rail.scrollLeft + rail.clientWidth < rail.scrollWidth - 1);
    };
    rail.addEventListener('scroll', updateEdges, { passive: true });
    const tabSize = new ResizeObserver(updateEdges);
    tabSize.observe(rail);
    tabSize.observe(DOM.tabsContainer);
    rail.addEventListener('wheel', event => {
      if (event.ctrlKey || event.shiftKey || event.deltaX || !event.deltaY) return;
      const max = rail.scrollWidth - rail.clientWidth;
      if (max <= 0 || (event.deltaY < 0 ? rail.scrollLeft <= 0 : rail.scrollLeft >= max - 1)) return;
      event.preventDefault();
      rail.scrollLeft += event.deltaY * (event.deltaMode === 1 ? 16 : 1);
    }, { passive: false });
    rail.addEventListener('keydown', event => {
      const tabs = [...DOM.tabsContainer.children];
      const i = tabs.indexOf(event.target);
      if (i < 0) return;
      const next = {ArrowRight: (i+1)%tabs.length, ArrowLeft: (i+tabs.length-1)%tabs.length,
        Home: 0, End: tabs.length-1}[event.key];
      if (next === undefined) return;
      event.preventDefault();
      tabs[next].focus();
      tabs[next].click();
    });

    if (DOM.clearFiltersBtn) {
      DOM.clearFiltersBtn.addEventListener('click', resetAllFilters);
    }

    // Keyboard shortcuts for the persistent search field.
    window.addEventListener('keydown', event => {
      const target = event.target;
      const isEditable = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);

      if (!isEditable && ['ArrowDown', 'PageDown', ' '].includes(event.key)) {
        state.userHasScrolled = true;
      }

      if (event.isComposing) return;
      if ((event.key === '/' && !isEditable) || ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k')) {
        event.preventDefault();
        DOM.searchInput.focus({ preventScroll: true });
        DOM.searchInput.select();
      } else if (event.key === 'Escape' && target === DOM.searchInput) {
        event.preventDefault();
        if (target.value) clearSearch();
        else target.blur();
      }
    });

    // Theme switch
    if (DOM.themeBtn) {
      DOM.themeBtn.addEventListener('click', () => {
        applyTheme(state.currentTheme === 'dark' ? 'light' : 'dark');
      });
    }

    // Language switch
    if (DOM.langBtn) {
      DOM.langBtn.addEventListener('click', () => {
        applyLanguage(state.currentLang === 'zh' ? 'en' : 'zh');
      });
    }

    // Load more / Retry buttons
    if (DOM.scrollStatus) {
      DOM.scrollStatus.addEventListener('click', event => {
        if (!event.target.closest('#load-more-btn')) return;
        loadNextBatch();
      });
    }

    if (DOM.grid) {
      DOM.grid.addEventListener('click', event => {
        if (event.target.closest('#retry-data-btn')) loadData();
      });
    }

    initScrollObserver();
    initVideoObserver();

    let resizeTimer = 0;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (state.catalogStatus === 'ready' && state.renderedCards.length > 0) {
          relayoutMasonryIfNeeded();
        }
      }, 120);
    }, { passive: true });
  }

  async function loadData(request = fetchCatalog()) {
    state.catalogStatus = 'loading';
    if (DOM.grid) {
      DOM.grid.replaceChildren();
      DOM.grid.setAttribute('aria-busy', 'true');
    }
    updateStatusStrip();
    try {
      const data = await request;
      if (!data) throw new Error('Could not load the project catalog');
      processLoadedData(data);
    } catch (err) {
      console.warn('Portfolio data fetch failed:', err);
      state.catalogStatus = 'error';
      renderDataError();
    } finally {
      if (DOM.grid) DOM.grid.setAttribute('aria-busy', 'false');
    }
  }

  function renderDataError() {
    if (!DOM.grid) return;
    DOM.grid.innerHTML = `
      <div class="empty-state-box">
        <svg class="empty-state-icon" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">
          <circle cx="12" cy="12" r="9"></circle>
          <path d="M12 7v5"></path>
          <path d="M12 16h.01"></path>
        </svg>
        <div class="empty-state-title">${escapeHtml(t('loadErrorTitle'))}</div>
        <div>${escapeHtml(t('loadErrorBody'))}</div>
        <button class="empty-state-action" id="retry-data-btn" type="button">${escapeHtml(t('retry'))}</button>
      </div>
    `;
    if (DOM.scrollSentinel) DOM.scrollSentinel.style.display = 'none';
    if (DOM.scrollStatus) DOM.scrollStatus.innerHTML = '';
    updateStatusStrip(0, 0);
  }

  function processLoadedData(data) {
    state.categories = (Array.isArray(data.categories) ? data.categories : []).map(category => ({
      ...category,
      repos: (Array.isArray(category.repos) ? category.repos : []).filter(repo => !repo.hidden)
    })).filter(category => category.repos.length > 0);

    const flattened = [];
    state.categories.forEach(cat => {
      cat.repos.forEach(repo => {
        flattened.push({
          ...repo,
          viewport: cat.id === 'chrome-extensions' ? 'desktop' : repo.viewport,
          categoryId: cat.id,
          categoryName: cat.name || {}
        });
      });
    });

    state.catalogStatus = 'ready';
    flattened.forEach(indexRepo);
    state.allRepos = flattened;
    renderCategoryTabs();
    updateSegmentControls();
    renderFilteredRepos();
  }

  function revealTab(tab) {
    const rail = DOM.tabsContainer.parentElement;
    const bounds = rail.getBoundingClientRect();
    const rect = tab.getBoundingClientRect();
    if (rect.left < bounds.left + 16) rail.scrollLeft += rect.left - bounds.left - 16;
    else if (rect.right > bounds.right - 16) rail.scrollLeft += rect.right - bounds.right + 16;
  }

  function renderCategoryTabs() {
    if (!DOM.tabsContainer) return;
    DOM.tabsContainer.innerHTML = '';

    const createTab = (id, label, count) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.role = 'tab';
      btn.dataset.category = id;
      const isActive = state.activeCategory === id;
      btn.className = `cat-tab-btn${isActive ? ' active' : ''}`;
      btn.setAttribute('aria-selected', String(isActive));
      btn.innerHTML = `<span class="cat-tab-label">${escapeHtml(label)}</span>${typeof count === 'number' ? `<span class="cat-tab-count">${count}</span>` : ''}`;
      btn.addEventListener('click', () => {
        if (state.activeCategory === id && !state.favoritesOnly) return;
        flushPendingSearch();
        state.activeCategory = id;
        state.favoritesOnly = false;
        DOM.tabsContainer.querySelectorAll('button').forEach(tab => {
          tab.classList.toggle('active', tab === btn);
          tab.setAttribute('aria-selected', String(tab === btn));
        });
        revealTab(btn);
        updateSegmentControls();
        renderFilteredRepos();
      });
      return btn;
    };

    DOM.tabsContainer.appendChild(createTab('all', t('all')));

    state.categories.forEach(cat => {
      const name = cat.name?.[state.currentLang] || cat.name?.zh || cat.name?.en || cat.id;
      DOM.tabsContainer.appendChild(createTab(cat.id, name));
    });
    revealTab(DOM.tabsContainer.querySelector('.active'));
  }

  function updateLikeButton(button, repoName, isLiked) {
    if (!button) return;
    const title = button.dataset.projectTitle || repoName;
    const label = t(isLiked ? 'unfavorite' : 'favorite', { name: title });
    button.classList.toggle('liked', isLiked);
    button.setAttribute('aria-pressed', String(isLiked));
    button.setAttribute('aria-label', label);
    button.title = label;

    const heart = button.querySelector('.heart-icon');
    if (heart) {
      heart.setAttribute('fill', isLiked ? 'currentColor' : 'none');
    }
  }

  window.toggleLike = function (repoName, event) {
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }
    if (state.likedRepos.has(repoName)) {
      state.likedRepos.delete(repoName);
    } else {
      state.likedRepos.add(repoName);
    }
    saveLikes();

    const nowLiked = state.likedRepos.has(repoName);
    document.querySelectorAll('.card-like-btn').forEach(btn => {
      if (btn.dataset.repoName === repoName) updateLikeButton(btn, repoName, nowLiked);
    });

    updateSegmentControls();
    if (state.favoritesOnly) {
      renderFilteredRepos();
    }
  };

  function getFilteredAndSortedRepos() {
    const ranks = new Map();
    const list = state.allRepos.filter(repo => {
      if (state.favoritesOnly && !state.likedRepos.has(repo.name)) return false;
      if (state.activeCategory !== 'all' && repo.categoryId !== state.activeCategory) return false;
      if (!state.searchQuery) return true;
      const rank = searchRank(repo, state.searchQuery);
      if (rank < 3) ranks.set(repo, rank);
      return rank < 3;
    });

    list.sort((a, b) => {
      if (state.searchQuery && ranks.get(a) !== ranks.get(b)) return ranks.get(a) - ranks.get(b);
      if (state.sortMode === 'stars') {
        return (b.stars || 0) - (a.stars || 0) || (b.timestamp - a.timestamp);
      }
      if (state.sortMode === 'alpha') {
        return a.name.localeCompare(b.name);
      }
      if (!state.searchQuery) {
        const pinA = pinRank(a);
        const pinB = pinRank(b);
        if (pinA !== pinB) return pinA - pinB;
      }
      return b.timestamp - a.timestamp;
    });

    return list;
  }

  function updateStatusStrip(shown = state.renderedCount, total = state.filteredRepos.length) {
    const ready = state.catalogStatus === 'ready';
    const loading = state.catalogStatus === 'loading';
    const hasFilters = ready && (state.activeCategory !== 'all' || state.favoritesOnly || Boolean(state.searchQuery));

    if (DOM.searchClearBtn) {
      DOM.searchClearBtn.hidden = !DOM.searchInput.value;
    }

    if (!DOM.statusStrip || !DOM.resultsSummary) return;

    if (loading) {
      DOM.statusStrip.hidden = true;
      DOM.resultsSummary.textContent = t('loadingCatalog');
      if (DOM.clearFiltersBtn) DOM.clearFiltersBtn.hidden = true;
      return;
    }

    if (!ready || !hasFilters) {
      DOM.statusStrip.hidden = true;
      return;
    }

    const safeShown = Math.min(Math.max(Number(shown) || 0, 0), total);
    DOM.statusStrip.hidden = false;
    DOM.resultsSummary.textContent = total
      ? t('resultSummary', { shown: safeShown, total })
      : t('noResults');

    if (DOM.clearFiltersBtn) {
      DOM.clearFiltersBtn.hidden = false;
      DOM.clearFiltersBtn.textContent = t('clearFilters');
    }
  }

  let scrollObserver = null;
  let videoObserver = null;
  function revealCover(image) {
    if (!image || !image.dataset.src) return;
    coverObserver?.unobserve(image);
    const source = image.parentElement?.querySelector('source');
    if (source && source.dataset.srcset) {
      source.srcset = source.dataset.srcset;
      delete source.dataset.srcset;
    }
    image.src = image.dataset.src;
    delete image.dataset.src;
  }

  // Native lazy loading can fetch several screens ahead. Keep that traffic
  // out of the first two rows' downloads, especially on single-column phones.
  const coverObserver = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
    for (const { target: image, isIntersecting } of entries) {
      if (!isIntersecting || !image.isConnected || !image.dataset.src) continue;
      revealCover(image);
    }
  }, { rootMargin: '180px 0px' }) : null;
  const activeVideos = new Set();

  function canAutoplayVideo() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    if (navigator.connection && navigator.connection.saveData) return false;
    return true;
  }

  function activateVideo(video) {
    if (!video || !video.isConnected || !canAutoplayVideo()) return;
    const cover = video.parentElement.querySelector('img');
    if (cover && (cover.dataset.src || !cover.complete)) return;
    if (!video.getAttribute('src') && video.dataset.src) {
      video.src = video.dataset.src;
      video.load();
    }
    const playPromise = video.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {});
    }
  }

  function initVideoObserver() {
    if (!('IntersectionObserver' in window)) return;
    if (videoObserver) videoObserver.disconnect();

    videoObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        const video = entry.target;
        if (entry.isIntersecting && entry.intersectionRatio >= 0.35 && video.isConnected) {
          activeVideos.add(video);
          if (!document.hidden) activateVideo(video);
        } else {
          activeVideos.delete(video);
          if (!video.paused) video.pause();
        }
      });
    }, {
      root: null,
      rootMargin: '20px 0px',
      threshold: 0.35
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        activeVideos.forEach(video => {
          if (!video.paused) video.pause();
        });
      } else {
        activeVideos.forEach(video => activateVideo(video));
      }
    });
  }

  function initScrollObserver() {
    if (!('IntersectionObserver' in window)) return;
    if (scrollObserver) scrollObserver.disconnect();

    scrollObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting && state.userHasScrolled && !state.isLoadingMore && state.renderedCount < state.filteredRepos.length) {
          loadNextBatch();
        }
      });
    }, {
      root: null,
      rootMargin: '240px 0px',
      threshold: 0.01
    });

    if (DOM.scrollSentinel) {
      scrollObserver.observe(DOM.scrollSentinel);
    }
  }

  function createCardElement(repo, index, delayIndex = 0) {
    const card = document.createElement('article');
    card.className = 'work-card';
    if (index >= BATCH_SIZE) card.classList.add('card-appear');
    card.style.animationDelay = `${Math.min(delayIndex * 0.025, 0.25)}s`;
    card.dataset.repoIndex = String(index);

    card.addEventListener('animationend', () => {
      card.classList.remove('card-appear');
      card.style.animationDelay = '';
    }, { once: true });

    const repoTitle = repo.title?.[state.currentLang] || repo.title?.zh || repo.title?.en || repo.name;
    const repoName = String(repo.name || 'Untitled project');
    const descText = repo.summary?.[state.currentLang] || repoDescription(repo);
    const catName = categoryName(repo);
    const dateLabel = formatDate(repo);
    const starsLabel = formatStars(repo.stars);
    const isLiked = state.likedRepos.has(repo.name);

    const primaryUrl = repo.landing || repo.homepage || repo.url || '';
    const githubUrl = repo.url || '';
    const escapedPrimary = escapeHtml(primaryUrl);
    const escapedTitle = escapeHtml(repoTitle || repoName);
    const external = 'target="_blank" rel="noopener noreferrer"';

    const screenshot = repo.cover || repo.screenshot || '';
    const staticWebp = /\.(png|jpe?g)$/i.test(screenshot) ? screenshot.replace(/\.(png|jpe?g)$/i, '.webp') : '';
    const webp = repo.motionWebp && canAutoplayVideo() ? repo.motionWebp : staticWebp;
    const isMobileForm = repo.viewport === 'mobile';
    const isPinned = isRepoPinned(repo);
    const hasVideo = Boolean(repo.video) && canAutoplayVideo();
    const deferCover = coverObserver && index >= eagerCoverCount();
    const prefix = deferCover ? 'data-' : '';
    const loadingAttr = !deferCover ? 'loading="eager"' : 'loading="lazy" decoding="async"';
    const priorityAttr = index === 0 ? 'fetchpriority="high"' : '';

    const imageHtml = screenshot
      ? `<picture class="card-picture">${webp ? `<source ${prefix}srcset="${escapeHtml(webp)}" type="image/webp">` : ''}<img ${prefix}src="${escapeHtml(screenshot)}" alt="${escapedTitle}" class="card-demo-image" ${isMobileForm ? 'width="390" height="844"' : 'width="400" height="250"'} ${loadingAttr} ${priorityAttr}></picture>`
      : `<div class="card-name-placeholder"><span class="placeholder-repo-name">${escapedTitle}</span></div>`;

    const videoOverlayHtml = hasVideo
      ? `<video class="card-demo-video" muted loop playsinline preload="none" data-src="${escapeHtml(repo.video)}" aria-hidden="true"></video>`
      : '';

    const pinPillHtml = isPinned
      ? `<span class="card-pin-pill" aria-hidden="true"><svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><path d="M16 3a1 1 0 0 1 .71.29l4 4a1 1 0 0 1-.22 1.58l-3.44 1.97-.97 3.88a1 1 0 0 1-1.67.46L11.5 12.3l-5.79 5.8a1 1 0 1 1-1.42-1.42l5.8-5.79-2.88-2.91a1 1 0 0 1 .46-1.67l3.88-.97 1.97-3.44A1 1 0 0 1 16 3Z"/></svg><span>${escapeHtml(t('pinnedTag'))}</span></span>`
      : '';

    const motionPillHtml = hasVideo
      ? `<span class="card-motion-pill" aria-hidden="true"><span class="card-motion-dot"></span><span>DEMO</span></span>`
      : '';

    const screenContentHtml = `${imageHtml}${videoOverlayHtml}`;
    const stageInnerHtml = isMobileForm
      ? `<span class="mobile-stage-ambient" aria-hidden="true"></span><div class="mobile-device-frame"><div class="mobile-device-screen">${screenContentHtml}</div></div>${pinPillHtml}${motionPillHtml}`
      : `${screenContentHtml}${pinPillHtml}${motionPillHtml}`;

    const mediaClass = `card-media-link${isMobileForm ? ' is-mobile' : ''}`;
    const mediaWrapperHtml = primaryUrl
      ? `<a href="${escapedPrimary}" ${external} class="${mediaClass}" aria-label="${escapeHtml(t(repo.landing ? 'overview' : 'open'))} · ${escapedTitle}">${stageInnerHtml}</a>`
      : `<div class="${mediaClass}">${stageInnerHtml}</div>`;

    const githubBtnHtml = githubUrl
      ? `<a href="${escapeHtml(githubUrl)}" ${external} class="card-icon-btn card-github-icon" title="${escapeHtml(t('github', { name: repoTitle }))}" aria-label="${escapeHtml(t('github', { name: repoTitle }))}">
           <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.7-3.88-1.54-3.88-1.54-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.76 2.7 1.25 3.36.96.1-.75.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.1 11.1 0 0 1 5.79 0c2.21-1.49 3.18-1.18 3.18-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.42-2.69 5.39-5.26 5.68.41.36.78 1.06.78 2.14 0 1.55-.01 2.79-.01 3.17 0 .31.21.68.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z"/></svg>
         </a>`
      : '';

    const likeBtnHtml = `
      <button type="button" class="card-icon-btn card-like-btn ${isLiked ? 'liked' : ''}" data-repo-name="${escapeHtml(repoName)}" data-project-title="${escapedTitle}" title="${escapeHtml(t(isLiked ? 'unfavorite' : 'favorite', { name: repoTitle }))}" aria-label="${escapeHtml(t(isLiked ? 'unfavorite' : 'favorite', { name: repoTitle }))}" aria-pressed="${String(isLiked)}">
        <svg class="heart-icon" width="13.5" height="13.5" viewBox="0 0 24 24" fill="${isLiked ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>
      </button>
    `;

    const mobileMetaHtml = `<span class="card-meta-item card-meta-mobile"><svg width="10.5" height="10.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="2" width="14" height="20" rx="2.5"/><path d="M12 18h.01"/></svg><span>${escapeHtml(t('mobileTag'))}</span></span>`;
    const metaParts = [];
    if (catName) metaParts.push(`<span class="card-meta-item">${escapeHtml(catName)}</span>`);
    if (repo.landing) {
      metaParts.push(`<a class="card-meta-item project-link" href="${escapedPrimary}" ${external}>${t('overview')} ↗</a>`);
      if (repo.webDemo && repo.homepage) {
        metaParts.push(`<a class="card-meta-item project-link" href="${escapeHtml(repo.homepage)}" ${external}>${t('tryWeb')} ↗</a>`);
      }
    }
    if (repo.devNote) {
      const notes = repo.devNote + (state.currentLang === 'en' ? '?lang=en' : '');
      metaParts.push(`<a class="card-meta-item project-link card-development-btn" href="${escapeHtml(notes)}" ${external}>${t('development')} ↗</a>`);
    }
    if (isMobileForm) metaParts.push(mobileMetaHtml);
    if (dateLabel) metaParts.push(`<span class="card-meta-item">${escapeHtml(dateLabel)}</span>`);
    if (starsLabel) {
      metaParts.push(`<span class="card-meta-item card-meta-star" aria-label="${escapeHtml(starsLabel)} GitHub stars">★ ${escapeHtml(starsLabel)}</span>`);
    }

    card.innerHTML = `
      ${mediaWrapperHtml}
      <div class="card-caption">
        <div class="card-head-row">
          <h2 class="card-title">${primaryUrl ? `<a href="${escapedPrimary}" ${external} title="${escapedTitle}">${escapedTitle}</a>` : escapedTitle}</h2>
          <div class="card-corner-actions">
            ${githubBtnHtml}
            ${likeBtnHtml}
          </div>
        </div>
        ${descText ? `<p class="card-desc" title="${escapeHtml(descText)}">${escapeHtml(descText)}</p>` : ''}
        ${metaParts.length ? `<div class="card-meta-row">${metaParts.join('')}</div>` : ''}
      </div>
    `;

    const mediaLink = card.querySelector('.card-media-link');
    const imgEl = card.querySelector('.card-demo-image');
    const videoEl = card.querySelector('.card-demo-video');

    if (imgEl) {
      const onImageReady = () => {
        if (activeVideos.has(videoEl) && !document.hidden) activateVideo(videoEl);
        if (!isMobileForm || !imgEl.naturalHeight) return;
        const src = imgEl.currentSrc || imgEl.src;
        mediaLink.style.setProperty('--stage-bg-image', `url(${JSON.stringify(src)})`);
        mediaLink.style.setProperty('--screen-ratio', `${imgEl.naturalWidth} / ${imgEl.naturalHeight}`);
      };

      if (imgEl.complete && imgEl.naturalWidth) {
        onImageReady();
      } else {
        imgEl.addEventListener('load', onImageReady, { once: true });
      }

      imgEl.addEventListener('error', () => {
        const source = imgEl.closest('picture')?.querySelector('source');
        if (source) {
          source.remove();
          return;
        }
        if (repo.cover && repo.screenshot && imgEl.getAttribute('src') !== repo.screenshot) {
          imgEl.src = repo.screenshot;
          return;
        }
        const pic = imgEl.closest('picture') || imgEl;
        pic.replaceWith(createNamePlaceholder(repoTitle));
        if (activeVideos.has(videoEl) && !document.hidden) activateVideo(videoEl);
      });
    }

    if (videoEl) {
      videoEl.addEventListener('playing', () => {
        videoEl.classList.add('is-playing');
      });
      videoEl.addEventListener('error', () => {
        activeVideos.delete(videoEl);
        if (videoObserver) videoObserver.unobserve(videoEl);
        videoEl.remove();
        card.querySelector('.card-motion-pill')?.remove();
      }, { once: true });

    }

    const likeButton = card.querySelector('.card-like-btn');
    if (likeButton) {
      likeButton.addEventListener('click', event => window.toggleLike(repoName, event));
    }

    return card;
  }

  function getTargetColumnCount() {
    const w = window.innerWidth;
    if (w <= 520) return 1;
    if (w <= 820) return 2;
    if (w <= 1120) return 3;
    return 4;
  }

  function eagerCoverCount() {
    return Math.max(getTargetColumnCount() * 2, 4);
  }

  function cardHeightWeight(repo) {
    // Ratio of media height to column width + normalized caption & row gap weight.
    const mediaWeight = repo?.viewport === 'mobile' ? 1.5 : 0.625;
    return mediaWeight + 0.34;
  }

  function initMasonryColumns() {
    const count = getTargetColumnCount();
    state.currentColCount = count;
    DOM.grid.style.setProperty('--masonry-cols', String(count));
    DOM.grid.innerHTML = '';
    state.masonryCols = [];
    state.colHeights = [];
    for (let i = 0; i < count; i++) {
      const col = document.createElement('div');
      col.className = 'masonry-col';
      DOM.grid.appendChild(col);
      state.masonryCols.push(col);
      state.colHeights.push(0);
    }
  }

  function appendCardToShortestColumn(card, repo) {
    if (!state.masonryCols.length) initMasonryColumns();
    let bestCol = 0;
    for (let i = 1; i < state.colHeights.length; i++) {
      if (state.colHeights[i] < state.colHeights[bestCol] - 0.01) {
        bestCol = i;
      }
    }
    state.masonryCols[bestCol].appendChild(card);
    state.colHeights[bestCol] += cardHeightWeight(repo);
  }

  function relayoutMasonryIfNeeded() {
    const nextCount = getTargetColumnCount();
    if (nextCount === state.currentColCount && state.masonryCols.length === nextCount) return;
    initMasonryColumns();
    state.renderedCards.forEach(({ card, repo }) => {
      appendCardToShortestColumn(card, repo);
    });
  }

  // Bound reuse to recent results so a long browsing session cannot retain the whole catalog.
  const recentCards = new Map();

  function resultCard(repo, index, delay) {
    let card = recentCards.get(repo);
    if (card) {
      recentCards.delete(repo);
      card.dataset.repoIndex = String(index);

    } else {
      card = createCardElement(repo, index, delay);
    }
    if (index < BATCH_SIZE) {
      recentCards.set(repo, card);
      if (recentCards.size > BATCH_SIZE * 2) recentCards.delete(recentCards.keys().next().value);
    }
    return card;
  }

  function loadNextBatch(isInitial = false) {
    if (state.renderedCount >= state.filteredRepos.length) {
      updateScrollStatus(true);
      return;
    }

    state.isLoadingMore = true;
    if (!isInitial) updateScrollStatus(false, true);

    if (!state.masonryCols.length) initMasonryColumns();

    const startIndex = state.renderedCount;
    const endIndex = Math.min(startIndex + BATCH_SIZE, state.filteredRepos.length);
    const slice = state.filteredRepos.slice(startIndex, endIndex);
    const eagerCount = eagerCoverCount();

    slice.forEach((repo, i) => {
      const actualIndex = startIndex + i;
      const card = resultCard(repo, actualIndex, i);
      state.renderedCards.push({ card, repo });
      appendCardToShortestColumn(card, repo);
      const image = card.querySelector('img[data-src]');
      if (image) {
        if (actualIndex < eagerCount) revealCover(image);
        else coverObserver?.observe(image);
      }
      const video = card.querySelector('video');
      if (video) videoObserver?.observe(video);
    });

    state.renderedCount = endIndex;
    state.isLoadingMore = false;

    updateScrollStatus(state.renderedCount >= state.filteredRepos.length);
    updateStatusStrip();
  }

  function updateScrollStatus(isEnd, isLoading = false) {
    if (!DOM.scrollStatus) return;

    if (isLoading) {
      DOM.scrollStatus.innerHTML = `
        <div class="scroll-loading-spinner">
          <div class="spinner-icon"></div>
          <span>${escapeHtml(t('loading'))}</span>
        </div>
      `;
    } else if (isEnd) {
      if (state.filteredRepos.length > 0) {
        DOM.scrollStatus.innerHTML = `
          <div class="scroll-end-badge">
            <span>${escapeHtml(t('allShown', { total: state.filteredRepos.length }))}</span>
          </div>
        `;
      } else {
        DOM.scrollStatus.innerHTML = '';
      }
    } else {
      const remaining = state.filteredRepos.length - state.renderedCount;
      DOM.scrollStatus.innerHTML = `
        <div class="scroll-progress-control">
          <span>${escapeHtml(t('progress', { shown: state.renderedCount, total: state.filteredRepos.length }))}</span>
          <button class="load-more-btn" id="load-more-btn" type="button">${escapeHtml(t('loadMore', { count: Math.min(BATCH_SIZE, remaining) }))}</button>
        </div>
      `;
    }
  }

  function renderFilteredRepos() {
    if (state.catalogStatus !== 'ready') {
      updateStatusStrip();
      return;
    }
    const nextFiltered = getFilteredAndSortedRepos();
    const isSameList = nextFiltered.length === state.filteredRepos.length &&
      nextFiltered.every((repo, i) => repo === state.filteredRepos[i]);

    if (nextFiltered.length > 0 && isSameList && state.renderedCount > 0) {
      updateStatusStrip();
      return;
    }

    const isFavEmpty = state.favoritesOnly && !state.likedRepos.size && !state.searchQuery;
    const emptyKind = isFavEmpty ? 'favorites' : 'search';
    if (nextFiltered.length === 0 && state.filteredRepos.length === 0 && DOM.grid.dataset.emptyKind === emptyKind) {
      updateStatusStrip();
      return;
    }

    state.filteredRepos = nextFiltered;

    coverObserver?.disconnect();
    DOM.grid.querySelectorAll('video').forEach(video => {
      if (!video.paused) video.pause();
      if (videoObserver) videoObserver.unobserve(video);
    });
    activeVideos.clear();

    DOM.grid.innerHTML = '';
    state.renderedCount = 0;
    state.renderedCards = [];
    state.masonryCols = [];
    state.colHeights = [];
    state.isLoadingMore = false;
    updateStatusStrip(0, state.filteredRepos.length);

    if (state.filteredRepos.length === 0) {
      DOM.grid.dataset.emptyKind = emptyKind;
      DOM.grid.innerHTML = `
        <div class="empty-state-box">
          ${isFavEmpty
            ? '<svg class="empty-state-icon" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"></path></svg>'
            : '<svg class="empty-state-icon" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="11" cy="11" r="7.5"></circle><path d="m20 20-3.5-3.5"></path></svg>'}
          <div class="empty-state-title">${escapeHtml(isFavEmpty ? t('emptyFavoritesTitle') : t('emptySearchTitle'))}</div>
          <div>${escapeHtml(isFavEmpty ? t('emptyFavoritesBody') : t('emptySearchBody'))}</div>
        </div>
      `;
      if (DOM.scrollStatus) DOM.scrollStatus.innerHTML = '';
      if (DOM.scrollSentinel) DOM.scrollSentinel.style.display = 'none';
      return;
    }

    delete DOM.grid.dataset.emptyKind;
    if (DOM.scrollSentinel) DOM.scrollSentinel.style.display = 'block';
    loadNextBatch(true);
  }

  function applyTheme(theme) {
    state.currentTheme = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', state.currentTheme);
    try {
      localStorage.setItem('xiaosang_vibe_theme', state.currentTheme);
    } catch (e) {}
    const tc = document.querySelector('meta[name="theme-color"]');
    if (tc) tc.setAttribute('content', state.currentTheme === 'dark' ? '#0b0b0b' : '#ffffff');

    if (DOM.themeBtn) {
      const label = state.currentTheme === 'dark' ? t('themeToLight') : t('themeToDark');
      DOM.themeBtn.setAttribute('aria-label', label);
      DOM.themeBtn.title = label;
      DOM.themeBtn.innerHTML = state.currentTheme === 'dark'
        ? '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4.5"></circle><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"></path></svg>'
        : '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>';
    }
  }

  function applyLanguage(lang) {
    if (!COPY[lang]) lang = 'zh';
    recentCards.clear();
    state.filteredRepos = [];
    if (DOM.grid) delete DOM.grid.dataset.emptyKind;
    state.currentLang = lang;
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
    try {
      localStorage.setItem('detail_portfolio_lang', lang);
    } catch (e) {}

    document.title = lang === 'zh' ? 'holynova | 作品集' : 'holynova | Portfolio';
    if (DOM.langLabel) DOM.langLabel.textContent = lang === 'zh' ? 'EN' : '中';
    if (DOM.langBtn) {
      const label = lang === 'zh' ? COPY.zh.languageToEnglish : COPY.en.languageToChinese;
      DOM.langBtn.setAttribute('aria-label', label);
      DOM.langBtn.title = label;
    }
    if (DOM.searchInput) DOM.searchInput.placeholder = t('searchPlaceholder');
    if (DOM.searchClearBtn) DOM.searchClearBtn.setAttribute('aria-label', t('clearSearch'));

    document.querySelectorAll('[data-zh][data-en]').forEach(el => {
      el.textContent = el.getAttribute(`data-${lang}`);
    });

    applyTheme(state.currentTheme);
    updateSegmentControls();

    if (state.catalogStatus === 'error') renderDataError();
    if (state.catalogStatus === 'ready') {
      renderCategoryTabs();
      renderFilteredRepos();
    }
    updateStatusStrip();
  }
})();
