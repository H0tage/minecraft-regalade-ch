(() => {
  const groups = new Map();
  const tutorialRoot = document.querySelector('#tutoriels');
  const tutorialTabList = tutorialRoot?.querySelector('.tutorial-tabs');

  function nestedTabSlug(tab) {
    const id = tab.id.replace(/-tab$/, '');
    return id.slice(id.indexOf('-') + 1);
  }

  function syncTutorialHash() {
    if (!tutorialRoot?.classList.contains('active')) return;
    const tutorialTab = tutorialTabList?.querySelector(':scope > [role="tab"][aria-selected="true"]');
    if (!tutorialTab) return;

    const path = ['tutoriels', tutorialTab.id.replace(/^tutorial-|-tab$/g, '')];
    const tutorialPanel = document.getElementById(tutorialTab.getAttribute('aria-controls'));
    const nestedTab = tutorialPanel?.querySelector(
      '[role="tablist"][data-tab-storage] > [role="tab"][aria-selected="true"]',
    );
    if (nestedTab) path.push(nestedTabSlug(nestedTab));
    history.replaceState(null, '', `#${path.join('/')}`);
  }

  function applyTabHash() {
    if (location.hash === '#installation/patchs/guide') {
      history.replaceState(null, '', '#installation/patchs/3.6');
    }
    const [page, tutorialSlug, nestedSlug] = location.hash.slice(1).split('/');
    if (page === 'installation') {
      const tab = document.getElementById(`installation-${tutorialSlug}-tab`);
      if (tab) {
        groups.get(tab.id)?.select(true, false, false);
        selectNestedSlug(tab, nestedSlug);
      }
      return;
    }
    if (page !== 'tutoriels') return;
    if (!tutorialSlug) {
      syncTutorialHash();
      return;
    }

    const tutorialTab = document.getElementById(`tutorial-${tutorialSlug}-tab`);
    if (!tutorialTab || !tutorialTabList?.contains(tutorialTab)) return;
    groups.get(tutorialTab.id)?.select(true, false, false);

    selectNestedSlug(tutorialTab, nestedSlug);
  }

  function selectNestedSlug(parentTab, nestedSlug) {
    if (!nestedSlug) return;
    const panel = document.getElementById(parentTab.getAttribute('aria-controls'));
    const nestedTab = [...(panel?.querySelectorAll('[role="tablist"][data-tab-storage] > [role="tab"]') || [])].find(
      (tab) => nestedTabSlug(tab) === nestedSlug,
    );
    if (nestedTab) groups.get(nestedTab.id)?.select(true, false, false);
  }

  function initializeTabList(tabList) {
    const tabs = [...tabList.querySelectorAll(':scope > [role="tab"]')];
    if (!tabs.length) return;

    const panels = tabs.map((tab) => document.getElementById(tab.getAttribute('aria-controls'))).filter(Boolean);
    const storageKey = tabList.dataset.tabStorage;
    const vertical = tabList.getAttribute('aria-orientation') === 'vertical';
    const previousKey = vertical ? 'ArrowUp' : 'ArrowLeft';
    const nextKey = vertical ? 'ArrowDown' : 'ArrowRight';

    function select(selectedTab, remember = true, scrollToStart = false, syncHash = remember) {
      tabs.forEach((tab) => {
        const selected = tab === selectedTab;
        tab.classList.toggle('active', selected);
        tab.setAttribute('aria-selected', String(selected));
        tab.tabIndex = selected ? 0 : -1;
      });

      panels.forEach((panel) => {
        const selected = panel.id === selectedTab.getAttribute('aria-controls');
        panel.classList.toggle('active', selected);
        panel.hidden = !selected;
      });

      if (remember && storageKey) {
        try {
          localStorage.setItem(storageKey, selectedTab.id);
        } catch (_) {
          /* Storage is optional. */
        }
      }
      if (syncHash) {
        if (tabList.closest('#installation')) {
          const parentPanel = tabList.closest('[role="tabpanel"]');
          const parentTab = parentPanel && document.getElementById(parentPanel.getAttribute('aria-labelledby'));
          const path = ['installation', ...(parentTab ? [nestedTabSlug(parentTab)] : []), nestedTabSlug(selectedTab)];
          history.replaceState(null, '', `#${path.join('/')}`);
        } else {
          syncTutorialHash();
        }
      }
      document.dispatchEvent(new CustomEvent('regalade:tutorial-content-changed'));

      if (scrollToStart) {
        const selectedPanel = document.getElementById(selectedTab.getAttribute('aria-controls'));
        const parentPanel = tabList.closest('[role="tabpanel"]');
        const scrollTarget = parentPanel || selectedPanel;
        scrollTarget?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }

    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => select(tab, true, true));
      tab.addEventListener('keydown', (event) => {
        if (![previousKey, nextKey, 'Home', 'End'].includes(event.key)) return;
        event.preventDefault();
        const nextIndex =
          event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? tabs.length - 1
              : (index + (event.key === nextKey ? 1 : -1) + tabs.length) % tabs.length;
        tabs[nextIndex].focus();
        select(tabs[nextIndex], true, true);
      });
    });

    let initial = tabs.find((tab) => tab.getAttribute('aria-selected') === 'true') || tabs[0];
    if (storageKey) {
      try {
        const saved = localStorage.getItem(storageKey);
        initial = tabs.find((tab) => tab.id === saved || tab.id.endsWith(`-${saved}-tab`)) || initial;
      } catch (_) {
        /* Storage is optional. */
      }
    }
    select(initial, false);

    tabs.forEach((tab) =>
      groups.set(tab.id, {
        select: (remember = true, scrollToStart = true, syncHash = remember) =>
          select(tab, remember, scrollToStart, syncHash),
      }),
    );
  }

  document.querySelectorAll('[role="tablist"][data-tab-storage]').forEach(initializeTabList);

  document.querySelectorAll('[data-open-tab]').forEach((button) => {
    button.addEventListener('click', () => {
      const group = groups.get(button.dataset.openTab);
      if (!group) return;
      group.select();
      if (button.closest('[hidden]')) document.getElementById(button.dataset.openTab)?.focus({ preventScroll: true });
    });
  });

  applyTabHash();
  window.addEventListener('hashchange', applyTabHash);
})();
