import { GlAlert, GlSprintf } from '@gitlab/ui';
import { nextTick } from 'vue';
import { createWrapper as createRootWrapper } from '@vue/test-utils';
import WikiApp from '~/wikis/app.vue';
import DetailLayout from '~/vue_shared/components/detail_layout.vue';
import TimeAgo from '~/vue_shared/components/time_ago_tooltip.vue';
import WikiAlert from '~/wikis/components/wiki_alert.vue';
import TableOfContents from '~/wikis/components/table_of_contents.vue';
import WikiHeader from '~/wikis/components/wiki_header.vue';
import WikiContent from '~/wikis/components/wiki_content.vue';
import WikiForm from '~/wikis/components/wiki_form.vue';
import WikiNotesApp from '~/wikis/wiki_notes/components/wiki_notes_app.vue';
import { shallowMountExtended } from 'helpers/vue_test_utils_helper';
import { stubComponent, RENDER_ALL_SLOTS_TEMPLATE } from 'helpers/stub_component';
import setWindowLocation from 'helpers/set_window_location_helper';

describe('WikiApp', () => {
  let wrapper;

  const createComponent = (provide = {}) => {
    wrapper = shallowMountExtended(WikiApp, {
      provide: {
        pageHeading: 'Wiki page heading',
        wikiUrl: 'foo/bar',
        historyUrl: 'foo/history',
        ...provide,
      },
      stubs: {
        DetailLayout: stubComponent(DetailLayout, { template: RENDER_ALL_SLOTS_TEMPLATE }),
        GlSprintf,
        TimeAgo,
      },
    });
  };

  const findDetailLayout = () => wrapper.findComponent(DetailLayout);
  const findLastVersion = () => wrapper.findByTestId('wiki-page-last-version');

  const expectEditingInterface = () => {
    it('does not show the wiki content', () => {
      expect(wrapper.findComponent(WikiContent).exists()).toBe(false);
    });

    it('does show the wiki edit form', () => {
      expect(wrapper.findComponent(WikiForm).exists()).toBe(true);
    });

    it('does not show the wiki header', () => {
      expect(wrapper.findComponent(WikiHeader).exists()).toBe(false);
    });

    it('hides the page heading and content inset for the edit form', () => {
      expect(findDetailLayout().props('hidePageHeading')).toBe(true);
      expect(findDetailLayout().classes()).not.toContain('gl-px-5');
      expect(findDetailLayout().classes()).not.toContain('container-limited');
    });

    it('keeps the editor at the limited wiki width', () => {
      expect(findDetailLayout().classes()).toContain('wiki-editor-limited-width');
    });
  };

  describe('with default settings', () => {
    beforeEach(() => {
      createComponent();
    });

    it('renders without error', () => {
      expect(wrapper.exists()).toBe(true);
    });

    it('does not show any alert', () => {
      expect(wrapper.findComponent(GlAlert).exists()).toBe(false);
      expect(wrapper.findComponent(WikiAlert).exists()).toBe(false);
    });

    it('renders the page heading in the detail layout', () => {
      expect(findDetailLayout().props()).toMatchObject({
        heading: 'Wiki page heading',
        hidePageHeading: false,
      });
      expect(wrapper.findByTestId('slot-heading').text()).toBe('Wiki page heading');
      expect(wrapper.findByTestId('slot-heading').find('span').classes()).toContain(
        'gl-wrap-anywhere',
      );
      expect(findDetailLayout().classes()).toContain('gl-px-5');
    });

    it('limits the page width like other detail pages', () => {
      expect(findDetailLayout().classes()).toEqual(
        expect.arrayContaining(['container-limited', 'gl-mx-auto']),
      );
    });

    it('does show the wiki header', () => {
      expect(wrapper.findComponent(WikiHeader).exists()).toBe(true);
    });

    it('does show the wiki content', () => {
      expect(wrapper.findComponent(WikiContent).exists()).toBe(true);
    });

    it('does not show the wiki edit form', () => {
      expect(wrapper.findComponent(WikiForm).exists()).toBe(false);
    });

    it('does show the wiki notes in the activity slot, inset by the layout', () => {
      const notes = wrapper.findByTestId('slot-activity').findComponent(WikiNotesApp);

      expect(notes.exists()).toBe(true);
      expect(notes.classes()).not.toContain('gl-px-5');
    });

    it('does not render the alerts slot', () => {
      expect(wrapper.findByTestId('slot-alerts').exists()).toBe(false);
    });

    it('toggles editing state', async () => {
      expect(wrapper.findComponent(WikiContent).exists()).toBe(true);
      expect(wrapper.findComponent(WikiForm).exists()).toBe(false);

      wrapper.getComponent(WikiHeader).vm.$emit('is-editing', true);
      await nextTick();

      expect(wrapper.findComponent(WikiContent).exists()).toBe(false);
      expect(wrapper.findComponent(WikiForm).exists()).toBe(true);

      wrapper.getComponent(WikiForm).vm.$emit('is-editing', false);
      await nextTick();

      expect(wrapper.findComponent(WikiContent).exists()).toBe(true);
      expect(wrapper.findComponent(WikiForm).exists()).toBe(false);
    });
  });

  describe('when creating a new page', () => {
    beforeEach(() => {
      setWindowLocation('?view=create');
      createComponent({ pagePersisted: false });
    });

    expectEditingInterface();

    it('does not show the wiki notes', () => {
      expect(wrapper.findComponent(WikiNotesApp).exists()).toBe(false);
    });
  });

  describe('when opening an edit URL on an existing page', () => {
    beforeEach(() => {
      setWindowLocation('?edit=true');
      createComponent({ pagePersisted: true });
    });

    expectEditingInterface();

    it('does show the wiki notes with their own inset', () => {
      expect(wrapper.findComponent(WikiNotesApp).classes()).toContain('gl-px-5');
    });
  });

  describe('when editing the custom sidebar', () => {
    beforeEach(() => {
      setWindowLocation('?edit=true');
      createComponent({ pagePersisted: true, wikiUrl: '_sidebar' });
    });

    expectEditingInterface();

    it('does not show the wiki notes', () => {
      expect(wrapper.findComponent(WikiNotesApp).exists()).toBe(false);
    });
  });

  describe('when editing a saved wiki page', () => {
    beforeEach(() => {
      setWindowLocation('?edit=true');
      createComponent({ pagePersisted: true });
    });

    it('does show the wiki notes', () => {
      expect(wrapper.findComponent(WikiNotesApp).exists()).toBe(true);
    });
  });

  describe('table of contents', () => {
    const headings = [{ text: 'First', href: '#first', subHeadings: [] }];
    const findTableOfContents = () =>
      wrapper.findByTestId('slot-sidebar').findComponent(TableOfContents);

    beforeEach(() => {
      createComponent();
    });

    it('does not render the sidebar before the content reports headings', () => {
      expect(wrapper.findByTestId('slot-sidebar').exists()).toBe(false);
    });

    it('renders the headings from the content in the layout sidebar', async () => {
      wrapper.getComponent(WikiContent).vm.$emit('headings', headings);
      await nextTick();

      expect(findTableOfContents().props('headings')).toEqual(headings);
      expect(findDetailLayout().props()).toMatchObject({
        sidebarLabel: 'On this page',
        sidebarFirst: true,
      });
    });

    it('does not render the sidebar when the content has no headings', async () => {
      wrapper.getComponent(WikiContent).vm.$emit('headings', []);
      await nextTick();

      expect(wrapper.findByTestId('slot-sidebar').exists()).toBe(false);
    });

    it('hides the sidebar while editing', async () => {
      wrapper.getComponent(WikiContent).vm.$emit('headings', headings);
      await nextTick();
      wrapper.getComponent(WikiHeader).vm.$emit('is-editing', true);
      await nextTick();

      expect(wrapper.findByTestId('slot-sidebar').exists()).toBe(false);
    });

    it('waits for the reloaded content to report headings after editing', async () => {
      wrapper.getComponent(WikiContent).vm.$emit('headings', headings);
      await nextTick();
      wrapper.getComponent(WikiHeader).vm.$emit('is-editing', true);
      await nextTick();
      wrapper.getComponent(WikiForm).vm.$emit('is-editing', false);
      await nextTick();

      expect(wrapper.findByTestId('slot-sidebar').exists()).toBe(false);

      wrapper.getComponent(WikiContent).vm.$emit('headings', headings);
      await nextTick();

      expect(wrapper.findByTestId('slot-sidebar').exists()).toBe(true);
    });

    it('hides the sidebar while printing', async () => {
      wrapper.getComponent(WikiContent).vm.$emit('headings', headings);
      await nextTick();

      window.dispatchEvent(new Event('beforeprint'));
      await nextTick();
      expect(wrapper.findByTestId('slot-sidebar').exists()).toBe(false);

      window.dispatchEvent(new Event('afterprint'));
      await nextTick();
      expect(wrapper.findByTestId('slot-sidebar').exists()).toBe(true);
    });
  });

  describe('with the fluid layout', () => {
    it('does not limit the page width', () => {
      createComponent({ fluidLayout: true });

      expect(findDetailLayout().classes()).not.toContain('container-limited');
    });

    it('does not limit the editor width', async () => {
      setWindowLocation('?edit=true');
      createComponent({ fluidLayout: true, pagePersisted: true });
      await nextTick();

      expect(findDetailLayout().classes()).not.toContain('wiki-editor-limited-width');
    });

    it('keeps the layout-fluid class around the editor', async () => {
      setWindowLocation('?edit=true');
      createComponent({ fluidLayout: true, pagePersisted: true });
      await nextTick();

      expect(findDetailLayout().classes()).toContain('layout-fluid');
    });
  });

  describe('last version information', () => {
    const lastVersionProvide = {
      lastVersion: '2024-06-03T01:53:28.000Z',
      pageVersion: { author_name: 'Test author', authored_date: '2024-06-03T01:53:28.000Z' },
      authorUrl: 'http://author.url',
    };

    it('renders it as the page description', () => {
      createComponent(lastVersionProvide);

      expect(wrapper.findByTestId('slot-description').text()).toBe(
        'Last edited by Test author Jun 3, 2024',
      );
    });

    it('does not render it without a last version', () => {
      createComponent();

      expect(findLastVersion().exists()).toBe(false);
    });

    it('does not render it while editing', async () => {
      setWindowLocation('?edit=true');
      createComponent({ ...lastVersionProvide, pagePersisted: true });
      await nextTick();

      expect(findLastVersion().exists()).toBe(false);
    });
  });

  describe('when viewing a historical page', () => {
    beforeEach(() => {
      createComponent({ isPageHistorical: true });
    });

    it('does show a notification', () => {
      const alert = wrapper.findByTestId('slot-alerts').getComponent(GlAlert);
      expect(alert.text()).toContain('This is an old version of this page.');
      expect(alert.props('primaryButtonText')).toBe('Go to most recent version');
      expect(alert.props('primaryButtonLink')).toBe('foo/bar');
      expect(alert.props('secondaryButtonText')).toBe('Browse history');
      expect(alert.props('secondaryButtonLink')).toBe('foo/history');
    });
  });

  describe('when the page has an error', () => {
    beforeEach(() => {
      createComponent({
        error: 'Some Error',
      });
    });

    it('does show a notification', () => {
      const alert = wrapper.findByTestId('slot-alerts').getComponent(WikiAlert);
      expect(alert.props('error')).toBe('Some Error');
    });

    it('enters edit mode', () => {
      expect(wrapper.findComponent(WikiForm).exists()).toBe(true);
      expect(wrapper.findComponent(WikiContent).exists()).toBe(false);
    });

    it('does not show the wiki header', () => {
      expect(wrapper.findComponent(WikiHeader).exists()).toBe(false);
    });
  });

  describe('when the page has an error on a new page', () => {
    beforeEach(() => {
      createComponent({
        error: 'Validation failed',
        pagePersisted: false,
      });
    });

    it('enters edit mode', () => {
      expect(wrapper.findComponent(WikiForm).exists()).toBe(true);
      expect(wrapper.findComponent(WikiContent).exists()).toBe(false);
    });

    it('does show the error notification', () => {
      const alert = wrapper.getComponent(WikiAlert);
      expect(alert.props('error')).toBe('Validation failed');
    });

    it('does not show the wiki notes', () => {
      expect(wrapper.findComponent(WikiNotesApp).exists()).toBe(false);
    });
  });

  describe('when the page has an error on an existing page', () => {
    beforeEach(() => {
      createComponent({
        error: 'Validation failed',
        pagePersisted: true,
      });
    });

    it('enters edit mode', () => {
      expect(wrapper.findComponent(WikiForm).exists()).toBe(true);
      expect(wrapper.findComponent(WikiContent).exists()).toBe(false);
    });

    it('does show the wiki notes', () => {
      expect(wrapper.findComponent(WikiNotesApp).exists()).toBe(true);
    });
  });

  describe('when the last save failed because someone else edited the page', () => {
    beforeEach(() => {
      setWindowLocation('?edit=true');
      createComponent({ pagePersisted: true, pageChanged: true });
    });

    it('tells the edit form', () => {
      expect(wrapper.getComponent(WikiForm).props('pageChanged')).toBe(true);
    });

    it('does not tell a form opened after leaving edit mode', async () => {
      wrapper.getComponent(WikiForm).vm.$emit('is-editing', false);
      await nextTick();
      wrapper.getComponent(WikiHeader).vm.$emit('is-editing', true);
      await nextTick();

      expect(wrapper.getComponent(WikiForm).props('pageChanged')).toBe(false);
    });
  });

  describe('saved drafts', () => {
    const pageInfo = {
      persisted: true,
      title: 'My page',
      content: 'My page content',
      format: 'markdown',
      path: '/wikis/my-page',
      createPath: '/wikis/new',
    };

    const seedDraft = (path, { title = 'My page', content = 'My page content' } = {}) => {
      localStorage.setItem(`autosave/${path}/title`, title);
      localStorage.setItem(`autosave/${path}/content`, content);
      localStorage.setItem(`autosave/${path}/commit`, 'Update My page');
      localStorage.setItem(`autosave/${path}/collaboration`, 'retained session proof');
      localStorage.setItem(`autosave/${path}/collaboration/lockVersion`, 'saved-version');
    };

    const draftExists = (path) => localStorage.getItem(`autosave/${path}/content`) !== null;

    afterEach(() => {
      localStorage.clear();
    });

    describe.each`
      scenario               | path
      ${'the page'}          | ${'/wikis/my-page'}
      ${'a new page create'} | ${'/wikis/new'}
    `('when a draft for $scenario matches the shown page', ({ path }) => {
      beforeEach(() => {
        seedDraft(path, { content: 'My page content\n' });
        createComponent({ pageInfo });
      });

      it('clears the draft', () => {
        expect(draftExists(path)).toBe(false);
        expect(localStorage.getItem(`autosave/${path}/commit`)).toBeNull();
        expect(localStorage.getItem(`autosave/${path}/collaboration`)).toBeNull();
        expect(localStorage.getItem(`autosave/${path}/collaboration/lockVersion`)).toBeNull();
      });
    });

    describe('when the page was saved with CRLF line endings', () => {
      const crlfPageInfo = { ...pageInfo, content: 'First line\r\n\r\nSecond line\r\n' };

      it('clears a matching LF draft', () => {
        seedDraft('/wikis/my-page', { content: 'First line\n\nSecond line\n' });
        createComponent({ pageInfo: crlfPageInfo });

        expect(draftExists('/wikis/my-page')).toBe(false);
      });

      it('keeps a different LF draft', () => {
        seedDraft('/wikis/my-page', { content: 'First line\n\nChanged second line\n' });
        createComponent({ pageInfo: crlfPageInfo });

        expect(draftExists('/wikis/my-page')).toBe(true);
      });
    });

    describe('when the draft differs from the shown page', () => {
      beforeEach(() => {
        seedDraft('/wikis/my-page', { content: 'unsaved changes' });
        createComponent({ pageInfo });
      });

      it('keeps the draft', () => {
        expect(draftExists('/wikis/my-page')).toBe(true);
        expect(localStorage.getItem('autosave//wikis/my-page/collaboration')).toBe(
          'retained session proof',
        );
      });
    });

    describe('when the edit form is shown', () => {
      beforeEach(() => {
        seedDraft('/wikis/my-page');
        setWindowLocation('?edit=true');
        createComponent({ pageInfo, pagePersisted: true });
      });

      it('keeps the draft', () => {
        expect(draftExists('/wikis/my-page')).toBe(true);
      });
    });
  });

  describe('when URL has view=create param', () => {
    beforeEach(() => {
      setWindowLocation('?view=create');
      createComponent();
    });

    it('enters edit mode', () => {
      expect(wrapper.findComponent(WikiForm).exists()).toBe(true);
      expect(wrapper.findComponent(WikiContent).exists()).toBe(false);
    });
  });

  describe('when exiting edit mode', () => {
    let pushStateSpy;

    beforeEach(async () => {
      setWindowLocation('?edit=true&view=create');
      pushStateSpy = jest.spyOn(window.history, 'pushState').mockImplementation(() => {});
      createComponent();
      await nextTick();

      wrapper.getComponent(WikiForm).vm.$emit('is-editing', false);
      await nextTick();
    });

    afterEach(() => {
      pushStateSpy.mockRestore();
    });

    it('removes both edit and view params from URL', () => {
      expect(pushStateSpy).toHaveBeenCalled();
      const pushedUrl = pushStateSpy.mock.calls[0][2];
      expect(pushedUrl).not.toContain('edit=');
      expect(pushedUrl).not.toContain('view=');
    });
  });

  describe('when URL has open_clone_modal param', () => {
    let replaceStateSpy;

    beforeEach(() => {
      setWindowLocation('?open_clone_modal=true');
      replaceStateSpy = jest.spyOn(window.history, 'replaceState').mockImplementation(() => {});
      createComponent();
    });

    afterEach(() => {
      replaceStateSpy.mockRestore();
    });

    it('removes the open_clone_modal param from the URL', () => {
      expect(replaceStateSpy).toHaveBeenCalled();
      const replacedUrl = replaceStateSpy.mock.calls[0][2].toString();
      expect(replacedUrl).not.toContain('open_clone_modal');
    });

    it('emits BV_SHOW_MODAL to open the clone modal', () => {
      const emitted = createRootWrapper(wrapper.vm.$root).emitted('bv::show::modal');
      expect(emitted).toHaveLength(1);
      expect(emitted[0]).toContain('clone-wiki-modal');
    });
  });
});
