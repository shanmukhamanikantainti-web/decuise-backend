<script>
import { GlAlert, GlKeysetPagination } from '@gitlab/ui';
import { scrollUp } from '~/lib/utils/scroll_utils';
import { glSlotsMixin } from '~/lib/utils/vue3compat/gl_slots_mixin';
import { escapeFileUrl, joinPaths } from '~/lib/utils/url_utility';
import * as Sentry from '~/sentry/sentry_browser_wrapper';
import IndexLayout from '~/vue_shared/components/index_layout.vue';
import {
  WIKI_PAGES_PER_PAGE,
  WIKI_PAGES_SORT_DIRECTION_ASC,
  WIKI_PAGES_SORT_DIRECTION_DESC,
} from '../constants';
import { sidebarEntriesToTree } from '../utils';
import WikiPagesListEntry from './wiki_pages_list_entry.vue';

export default {
  name: 'WikiPagesList',
  components: {
    GlAlert,
    GlKeysetPagination,
    IndexLayout,
    WikiPagesListEntry,
  },
  mixins: [glSlotsMixin],
  inject: ['wikiPagesQuery', 'containerFullPath', 'wikiBasePath'],
  props: {
    heading: {
      type: String,
      required: true,
    },
    filter: {
      type: String,
      required: true,
    },
    sortDirection: {
      type: String,
      required: true,
      validator: (value) =>
        [WIKI_PAGES_SORT_DIRECTION_ASC, WIKI_PAGES_SORT_DIRECTION_DESC].includes(value),
    },
  },
  data() {
    return {
      wikiPages: { nodes: [], pageInfo: {} },
      after: null,
      previousCursors: [],
      hasError: false,
      shouldFocusList: false,
      pendingPage: null,
      failedPage: null,
    };
  },
  apollo: {
    wikiPages: {
      query() {
        return this.wikiPagesQuery;
      },
      variables() {
        return {
          fullPath: this.containerFullPath,
          sort: this.isDescending ? 'PATH_DESC' : 'PATH_ASC',
          filter: this.filter,
          first: WIKI_PAGES_PER_PAGE,
          after: this.after,
        };
      },
      update(data) {
        return data.container?.wikiPages ?? { nodes: [], pageInfo: {} };
      },
      result() {
        if (this.hasError) return;

        this.pendingPage = null;
        if (!this.shouldFocusList) return;

        this.shouldFocusList = false;
        this.$nextTick(() => this.$refs.list?.focus({ preventScroll: true }));
      },
      error(error) {
        this.hasError = true;
        this.shouldFocusList = false;
        Sentry.captureException(error);

        if (!this.pendingPage) return;

        this.failedPage = { after: this.after, previousCursors: this.previousCursors };
        ({ after: this.after, previousCursors: this.previousCursors } = this.pendingPage);
        this.pendingPage = null;
      },
    },
  },
  computed: {
    isDescending() {
      return this.sortDirection === WIKI_PAGES_SORT_DIRECTION_DESC;
    },
    isInitialLoading() {
      return this.$apollo.queries.wikiPages.loading && !this.wikiPages.nodes.length;
    },
    entries() {
      return sidebarEntriesToTree(
        this.wikiPages.nodes.map(({ slug, title }) => ({ slug, title, path: this.pagePath(slug) })),
        { sort: false, getPath: this.pagePath },
      );
    },
    hasPreviousPage() {
      return this.previousCursors.length > 0;
    },
    hasNextPage() {
      return Boolean(this.wikiPages.pageInfo?.hasNextPage);
    },
  },
  watch: {
    filter: 'resetPagination',
    sortDirection: 'resetPagination',
  },
  methods: {
    pagePath(slug) {
      return joinPaths(this.wikiBasePath, escapeFileUrl(slug));
    },
    resetPagination() {
      this.after = null;
      this.previousCursors = [];
      this.pendingPage = null;
      this.failedPage = null;
    },
    changePage({ after, previousCursors }) {
      this.hasError = false;
      this.failedPage = null;
      this.shouldFocusList = true;
      this.pendingPage = { after: this.after, previousCursors: this.previousCursors };
      this.after = after;
      this.previousCursors = previousCursors;
      scrollUp(this.$el);
    },
    nextPage() {
      if (this.$apollo.queries.wikiPages.loading) return;

      this.changePage({
        after: this.wikiPages.pageInfo.endCursor,
        previousCursors: [...this.previousCursors, this.after],
      });
    },
    previousPage() {
      if (this.$apollo.queries.wikiPages.loading) return;

      this.changePage({
        after: this.previousCursors.at(-1),
        previousCursors: this.previousCursors.slice(0, -1),
      });
    },
    retry() {
      if (this.failedPage) {
        this.changePage(this.failedPage);
        return;
      }

      this.hasError = false;
      this.shouldFocusList = true;
      this.$apollo.queries.wikiPages.refetch();
    },
  },
};
</script>

<template>
  <index-layout :heading="heading" :loading="isInitialLoading">
    <template v-if="glSlots().actions" #actions>
      <slot name="actions" />
    </template>
    <template v-if="hasError" #alerts>
      <gl-alert
        variant="danger"
        :dismissible="false"
        :primary-button-text="__('Try again')"
        @primary-action="retry"
      >
        {{ s__('Wiki|Could not load the wiki pages.') }}
      </gl-alert>
    </template>
    <slot v-if="!entries.length && !hasError" name="empty" />
    <ul
      v-else-if="entries.length"
      ref="list"
      tabindex="-1"
      class="wiki-pages-list content-list"
      data-testid="wiki-pages-list"
    >
      <template v-for="entry in entries">
        <slot name="row" :entry="entry">
          <wiki-pages-list-entry :key="entry.slug" :page="entry" />
        </slot>
      </template>
    </ul>
    <gl-keyset-pagination
      v-if="hasPreviousPage || hasNextPage"
      class="gl-mt-5 gl-flex gl-justify-center"
      :has-previous-page="hasPreviousPage"
      :has-next-page="hasNextPage"
      @prev="previousPage"
      @next="nextPage"
    />
  </index-layout>
</template>
