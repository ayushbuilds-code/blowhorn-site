/* Offline search for the /docs/ section.
 *
 * From Docsy v0.14.3 assets/js/offline-search.js (Apache-2.0), itself
 * adapted from code by Matt Walters. Four changes from upstream:
 * - the attribution comment no longer names a blog URL, because a shipped
 *   script may not reference another host (see the privacy page);
 * - results render in an inline box under the search field instead of a
 *   Bootstrap popover, because Bootstrap's JavaScript is not shipped
 *   (same reason);
 * - loading and building the index waits for first use of the search
 *   field instead of running on page load. The index, the query, and the
 *   result entries are unchanged;
 * - results render on input, not on change: change fires as the field loses
 *   focus, which would replace a result while it is being clicked.
 */

(function ($) {
  'use strict';

  $(document).ready(function () {
    const $searchInput = $('.td-search input');
    if (!$searchInput.length) return;

    //
    // Register handler
    //

    let searchTimer = null;
    let latestSearch = null;
    let activeInput = null;
    let activeIndex = -1;
    let listboxSeq = 0;

    const containerFor = ($input) => {
      const $scope = $input && $input.closest ? $input.closest('.td-search') : null;
      return $scope && $scope.length ? $scope : null;
    };

    const resultsIn = ($input) => {
      const $scope = containerFor($input);
      if ($scope && typeof $scope.find === 'function') {
        const $scoped = $scope.find('.td-offline-search-results');
        if ($scoped.length) return $scoped;
      }
      return $('.td-offline-search-results');
    };

    const clearActiveOption = ($input) => {
      activeIndex = -1;
      if ($input && typeof $input.removeAttr === 'function') {
        $input.removeAttr('aria-activedescendant');
      }
    };

    const setExpanded = ($input, expanded) => {
      if ($input && typeof $input.attr === 'function') {
        $input.attr('aria-expanded', expanded ? 'true' : 'false');
      }
    };

    const initA11y = ($input) => {
      if (typeof $input.attr !== 'function') return;
      $input.attr({
        role: 'combobox',
        'aria-autocomplete': 'list',
        'aria-haspopup': 'listbox',
        'aria-expanded': 'false',
      });
    };

    initA11y($searchInput);

    const dismiss = ($input = activeInput) => {
      clearTimeout(searchTimer);
      latestSearch = null;
      clearActiveOption($input || $searchInput);
      setExpanded($input || $searchInput, false);
      resultsIn($input).remove();
      if (!$input || $input === activeInput) activeInput = null;
    };

    const showStatus = ($input, message) => {
      resultsIn($input).remove();
      clearActiveOption($input);
      setExpanded($input, true);
      activeInput = $input;
      const $box = $('<div>')
        .addClass('td-offline-search-results')
        .attr({ role: 'status', 'aria-live': 'polite' })
        .text(message);
      $input.after($box);
    };

    const optionElements = ($input) => {
      const $box = resultsIn($input);
      if (!$box.length || typeof $box.find !== 'function') return [];
      const $opts = $box.find('[role="option"]');
      return $opts.length ? Array.from($opts) : [];
    };

    const setActiveOption = ($input, nextIndex) => {
      const opts = optionElements($input);
      if (!opts.length) {
        clearActiveOption($input);
        return;
      }
      const count = opts.length;
      activeIndex = ((nextIndex % count) + count) % count;
      opts.forEach((el, idx) => {
        const selected = idx === activeIndex;
        el.setAttribute('aria-selected', selected ? 'true' : 'false');
        el.classList.toggle('is-active', selected);
        if (selected) {
          if (typeof $input.attr === 'function' && el.id) {
            $input.attr('aria-activedescendant', el.id);
          }
          if (typeof el.scrollIntoView === 'function') {
            el.scrollIntoView({ block: 'nearest' });
          }
        }
      });
    };

    $searchInput.on('input', (event) => {
      clearTimeout(searchTimer);
      const $target = $(event.target);
      searchTimer = setTimeout(() => {
        render($target);
      }, 150);
    });

    $searchInput.on('keydown', (event) => {
      const $target = $(event.target);
      const opts = optionElements($target);
      if (!opts.length) return;
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        setActiveOption($target, activeIndex < 0 ? 0 : activeIndex + 1);
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        setActiveOption($target, activeIndex < 0 ? opts.length - 1 : activeIndex - 1);
      } else if (event.key === 'Home') {
        event.preventDefault();
        setActiveOption($target, 0);
      } else if (event.key === 'End') {
        event.preventDefault();
        setActiveOption($target, opts.length - 1);
      } else if (event.key === 'Enter' && activeIndex >= 0 && opts[activeIndex]) {
        const link = opts[activeIndex].querySelector('a[href]');
        if (link) {
          event.preventDefault();
          link.click();
        }
      }
    });

    // Dismiss results on Escape or click outside, and focus on '/'.
    $(document).on('keydown', (event) => {
      if (event.key === 'Escape' && ($('.td-offline-search-results').length || latestSearch)) {
        const $current = activeInput || $searchInput;
        dismiss($current);
        if (typeof $current.blur === 'function') $current.blur();
        return;
      }
      if (
        event.key === '/' &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        !$(event.target).is('input, textarea, select, [contenteditable="true"]')
      ) {
        if ($searchInput.length) {
          event.preventDefault();
          $searchInput.first().trigger('focus');
        }
      }
    });

    $(document).on('click', (event) => {
      if (
        ($('.td-offline-search-results').length || latestSearch) &&
        !$(event.target).closest('.td-offline-search-results, .td-search').length
      ) {
        dismiss();
      }
    });

    // Prevent reloading page by enter key on sidebar search.
    $searchInput.closest('form').on('submit', () => {
      return false;
    });

    //
    // Lunr
    //

    let idx = null; // Lunr index
    const resultDetails = new Map(); // Will hold the data for the search results (titles and summaries)

    let indexRequest = null;

    const ensureIndex = ($target = $searchInput) => {
      if (indexRequest) return;
      const src = $target.data('offline-search-index-json-src') || $searchInput.data('offline-search-index-json-src');
      indexRequest = Promise.resolve($.ajax(src))
        .then((data) => {
          if (!Array.isArray(data)) {
            throw new TypeError('Offline search index must be an array');
          }
          idx = lunr(function () {
            this.ref('ref');

            // If you added more searchable fields to the search index, list them here.
            // Here you can specify searchable fields to the search index - e.g. individual toxonomies for you project
            // With "boost" you can add weighting for specific (default weighting without boost: 1)
            this.field('title', { boost: 5 });
            this.field('categories', { boost: 3 });
            this.field('tags', { boost: 3 });
            // this.field('projects', { boost: 3 }); // example for an individual toxonomy called projects
            this.field('description', { boost: 2 });
            this.field('body');

            data.forEach((doc) => {
              this.add(doc);

              resultDetails.set(doc.ref, {
                title: doc.title,
                excerpt: doc.excerpt,
              });
            });
          });
          if (latestSearch) render(latestSearch);
        })
        .catch((error) => {
          indexRequest = null;
          console.error('Offline search failed:', error);
          if (latestSearch) {
            showStatus(latestSearch, "Search couldn't load. Type again to retry.");
          }
        });
    };

    const render = ($targetSearchInput) => {
      //
      // Dispose existing results
      //

      resultsIn($targetSearchInput).remove();
      clearActiveOption($targetSearchInput);

      //
      // Search
      //

      const searchQuery = $targetSearchInput.val();
      latestSearch = searchQuery ? $targetSearchInput : null;
      if (!searchQuery) {
        setExpanded($targetSearchInput, false);
        activeInput = null;
        return;
      }
      if (idx === null) {
        showStatus($targetSearchInput, 'Loading search...');
        ensureIndex($targetSearchInput);
        return;
      }

      const allResults = idx.query((q) => {
        const tokens = lunr.tokenizer(searchQuery.toLowerCase());
        tokens.forEach((token) => {
          const queryString = token.toString();
          q.term(queryString, {
            boost: 100,
          });
          q.term(queryString, {
            wildcard:
              lunr.Query.wildcard.LEADING | lunr.Query.wildcard.TRAILING,
            boost: 10,
          });
          q.term(queryString, {
            editDistance: 2,
          });
        });
      });
      const results = allResults.slice(
        0,
        $targetSearchInput.data('offline-search-max-results')
      );

      //
      // Make result html
      //

      const listboxId = `td-offline-search-results-${++listboxSeq}`;
      const $box = $('<div>')
        .addClass('td-offline-search-results')
        .attr({ id: listboxId, role: 'listbox', 'aria-label': 'Search results' });
      if (typeof $targetSearchInput.attr === 'function') {
        $targetSearchInput.attr({ 'aria-controls': listboxId, 'aria-expanded': 'true' });
      }
      activeInput = $targetSearchInput;

      const headerText =
        allResults.length > results.length
          ? `Search results (showing ${results.length} of ${allResults.length})`
          : `Search results (${allResults.length})`;

      $box.append(
        $('<div>')
          .css({
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '1em',
          })
          .append(
            $('<span>')
              .attr({ role: 'status', 'aria-live': 'polite' })
              .text(headerText)
              .css({ fontWeight: 'bold' })
          )
          .append(
            $('<button>')
              .attr({ type: 'button', 'aria-label': 'Close search results' })
              .addClass('td-offline-search-results__close')
              .text('\u00d7')
              .on('click', () => {
                $targetSearchInput.val('');
                dismiss($targetSearchInput);
                if (typeof $targetSearchInput.trigger === 'function') {
                  $targetSearchInput.trigger('focus');
                }
              })
          )
      );

      const topOffset = Math.max(
        0,
        ($targetSearchInput.offset()?.top || 0) - ($(window).scrollTop() || 0) + 180
      );
      const $searchResultBody = $('<div>').css({
        maxHeight: `max(160px, calc(100vh - ${topOffset}px))`,
        overflowY: 'auto',
      });
      $box.append($searchResultBody);

      if (results.length === 0) {
        $searchResultBody.append(
          $('<p>').text(`No results found for query "${searchQuery}"`)
        );
      } else {
        const baseHref = $targetSearchInput.data('offline-search-base-href') || $searchInput.data('offline-search-base-href') || '/';
        results.forEach((r, idx) => {
          const doc = resultDetails.get(r.ref);
          if (!doc) return;
          const href = baseHref + r.ref.replace(/^\//, '');

          const $entry = $('<div>')
            .addClass('mt-4 td-offline-search-result')
            .attr({
              id: `${listboxId}-opt-${idx}`,
              role: 'option',
              'aria-selected': 'false',
            });

          $entry.append(
            $('<small>').addClass('d-block text-body-secondary').text(r.ref)
          );

          $entry.append(
            $('<a>')
              .addClass('d-block')
              .css({
                fontSize: '1.2rem',
              })
              .attr('href', href)
              .text(doc.title)
          );

          $entry.append($('<p>').text(doc.excerpt));

          $searchResultBody.append($entry);
        });
      }

      $targetSearchInput.after($box);
    };

    $searchInput.on('focus', (event) => {
      const $target = $(event.target);
      ensureIndex($target);
      // Open results stay as they are: rebuilding them here could replace the
      // result being clicked when the window regains focus.
      if ($target.val() && !resultsIn($target).length) render($target);
    });
  });
})(jQuery);
