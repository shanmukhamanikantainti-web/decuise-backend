<script>
import { GlAlert, GlLink, GlSprintf } from '@gitlab/ui';
import { BV_SHOW_MODAL } from '~/lib/utils/constants';
import DetailLayout from '~/vue_shared/components/detail_layout.vue';
import TimeAgo from '~/vue_shared/components/time_ago_tooltip.vue';
import { draftMatchesPage, clearDraftsAt } from './utils';
import WikiHeader from './components/wiki_header.vue';
import WikiContent from './components/wiki_content.vue';
import WikiForm from './components/wiki_form.vue';
import WikiAlert from './components/wiki_alert.vue';
import TableOfContents from './components/table_of_contents.vue';
import WikiNotesApp from './wiki_notes/components/wiki_notes_app.vue';

export default {
  name: 'WikisApp',
  components: {
    GlAlert,
    GlLink,
    GlSprintf,
    DetailLayout,
    TimeAgo,
    WikiHeader,
    WikiContent,
    WikiForm,
    WikiAlert,
    TableOfContents,
    WikiNotesApp,
  },
  inject: {
    isFluidLayout: { from: 'fluidLayout', default: () => window.gon?.fluid_layout ?? false },
    pageHeading: { default: null },
    lastVersion: { default: null },
    pageVersion: { default: null },
    authorUrl: { default: null },
    isPageHistorical: { default: null },
    wikiUrl: { default: null },
    historyUrl: { default: null },
    error: { default: null },
    pagePersisted: { default: false },
    pageInfo: { default: null },
    pageChanged: { default: false },
  },
  data() {
    return {
      isEditing: false,
      // Only the form the failed save redirected to reports it, not one opened later.
      showPageChanged: this.pageChanged,
      headings: [],
      isPrinting: false,
    };
  },
  computed: {
    showWikiNotes() {
      return !this.isCustomSidebar && (!this.isEditing || this.pagePersisted);
    },
    showTableOfContents() {
      return !this.isEditing && !this.isPrinting && this.headings.length > 0;
    },
    showAlerts() {
      return Boolean(this.isPageHistorical || this.error);
    },
    isCustomSidebar() {
      return this.wikiUrl.endsWith('_sidebar');
    },
  },
  watch: {
    isEditing() {
      // sync the mode with the URL to ensure the state survives a page reload
      const url = new URL(window.location);

      if (this.isEditing) {
        url.searchParams.set('edit', 'true');
      } else {
        url.searchParams.delete('edit');
        url.searchParams.delete('view');
      }

      window.history.pushState({}, '', url);
    },
  },
  mounted() {
    this.checkEditingMode();
    this.clearSavedDrafts();
    this.checkOpenCloneModal();
    window.addEventListener('popstate', this.checkEditingMode);
    window.addEventListener('beforeprint', this.onBeforePrint);
    window.addEventListener('afterprint', this.onAfterPrint);
  },
  beforeUnmount() {
    window.removeEventListener('popstate', this.checkEditingMode);
    window.removeEventListener('beforeprint', this.onBeforePrint);
    window.removeEventListener('afterprint', this.onAfterPrint);
  },
  methods: {
    onBeforePrint() {
      this.isPrinting = true;
    },
    onAfterPrint() {
      this.isPrinting = false;
    },
    setEditingMode(value) {
      this.isEditing = value;
      if (!value) this.showPageChanged = false;
      if (value) this.headings = [];
    },
    checkEditingMode() {
      const url = new URL(window.location);

      if (url.searchParams.has('edit') || url.searchParams.get('view') === 'create' || this.error) {
        this.setEditingMode(true);
      } else {
        this.setEditingMode(false);
      }
    },
    clearSavedDrafts() {
      if (this.isEditing || !this.pageInfo?.persisted) return;

      // A new page's draft is stored under createPath, so check that too.
      [this.pageInfo.path, this.pageInfo.createPath]
        .filter((path) => draftMatchesPage(path, this.pageInfo))
        .forEach((path) => clearDraftsAt(path));
    },
    checkOpenCloneModal() {
      const url = new URL(window.location);

      if (url.searchParams.has('open_clone_modal')) {
        url.searchParams.delete('open_clone_modal');
        window.history.replaceState({}, '', url);
        this.$root.$emit(BV_SHOW_MODAL, 'clone-wiki-modal');
      }
    },
  },
};
</script>

<template>
  <detail-layout
    :heading="pageHeading"
    :hide-page-heading="isEditing"
    :sidebar-label="__('On this page')"
    :class="{
      'gl-px-5': !isEditing,
      'container-limited gl-mx-auto': !isEditing && !isFluidLayout,
      'wiki-editor-limited-width': isEditing && !isFluidLayout,
      'layout-fluid': isFluidLayout,
    }"
    sidebar-first
  >
    <template #heading>
      <span class="gl-wrap-anywhere">{{ pageHeading }}</span>
    </template>
    <template v-if="lastVersion && !isEditing" #description>
      <div class="wiki-last-version gl-leading-20" data-testid="wiki-page-last-version">
        <gl-sprintf :message="s__('Wiki|Last edited by %{author} %{timeago}')">
          <template #author>
            <gl-link :href="authorUrl" class="gl-font-bold gl-text-default">{{
              pageVersion.author_name
            }}</gl-link>
          </template>
          <template #timeago>
            <time-ago :time="pageVersion.authored_date" target="wiki-last-version" />
          </template>
        </gl-sprintf>
      </div>
    </template>
    <template v-if="showAlerts" #alerts>
      <gl-alert
        v-if="isPageHistorical"
        :dismissible="false"
        variant="warning"
        :primary-button-text="s__('WikiHistoricalPage|Go to most recent version')"
        :primary-button-link="wikiUrl"
        :secondary-button-text="s__('WikiHistoricalPage|Browse history')"
        :secondary-button-link="historyUrl"
      >
        {{ s__('WikiHistoricalPage|This is an old version of this page.') }}
      </gl-alert>
      <wiki-alert v-if="error" :error="error" />
    </template>
    <wiki-form v-if="isEditing" :page-changed="showPageChanged" @is-editing="setEditingMode" />
    <template v-else>
      <wiki-header @is-editing="setEditingMode" />
      <wiki-content :is-editing="isEditing" @headings="headings = $event" />
    </template>
    <template v-if="showTableOfContents" #sidebar>
      <table-of-contents :headings="headings" />
    </template>
    <template v-if="showWikiNotes" #activity>
      <wiki-notes-app :class="{ 'gl-px-5': isEditing }" />
    </template>
  </detail-layout>
</template>
