import Vue, { nextTick } from 'vue';
import VueApollo from 'vue-apollo';
import { GlAlert, GlKeysetPagination } from '@gitlab/ui';
import { shallowMountExtended } from 'helpers/vue_test_utils_helper';
import { createControlledMockApollo } from 'helpers/mock_apollo_helper';
import { scrollUp } from '~/lib/utils/scroll_utils';
import * as Sentry from '~/sentry/sentry_browser_wrapper';
import IndexLayout from '~/vue_shared/components/index_layout.vue';
import PageHeading from '~/vue_shared/components/page_heading.vue';
import WikiPagesList from '~/wikis/components/wiki_pages_list.vue';
import WikiPagesListEntry from '~/wikis/components/wiki_pages_list_entry.vue';
import wikiPagesQuery from '~/wikis/graphql/wiki_pages.query.graphql';

jest.mock('~/lib/utils/scroll_utils');

Vue.use(VueApollo);

const createPage = (slug, title) => ({
  __typename: 'WikiPage',
  id: `gid://gitlab/WikiPage::Meta/${slug}`,
  slug,
  title,
});

const createResponse = ({ nodes, hasNextPage = false, endCursor = null }) => ({
  data: {
    container: {
      __typename: 'Project',
      id: 'gid://gitlab/Project/1',
      wikiPages: {
        __typename: 'WikiPageConnection',
        nodes,
        pageInfo: { __typename: 'PageInfo', hasNextPage, endCursor },
      },
    },
  },
});

const firstPageResponse = createResponse({
  nodes: [
    createPage('alpha', 'alpha'),
    createPage('docs/setup', 'setup'),
    createPage('docs/usage', 'usage'),
  ],
  hasNextPage: true,
  endCursor: 'MjA=',
});

const secondPageResponse = createResponse({ nodes: [createPage('zulu', 'zulu')] });

describe('WikiPagesList', () => {
  let wrapper;
  let queryHandler;
  let resolveQuery;
  let rejectQuery;

  const createComponent = ({ sortDirection = 'asc', scopedSlots = {}, attachTo } = {}) => {
    queryHandler = jest
      .fn()
      .mockImplementation(({ after }) => (after ? secondPageResponse : firstPageResponse));

    const mockApollo = createControlledMockApollo([[wikiPagesQuery, queryHandler]]);
    ({ resolveQuery, rejectQuery } = mockApollo);

    wrapper = shallowMountExtended(WikiPagesList, {
      apolloProvider: mockApollo.apolloProvider,
      propsData: { heading: 'Wiki pages', filter: 'PAGES', sortDirection },
      provide: {
        wikiPagesQuery,
        containerFullPath: 'group/project',
        wikiBasePath: '/group/project/-/wikis',
      },
      scopedSlots,
      stubs: { IndexLayout, PageHeading },
      attachTo,
    });
  };

  const findLayout = () => wrapper.findComponent(IndexLayout);
  const findAlert = () => wrapper.findComponent(GlAlert);
  const findPagination = () => wrapper.findComponent(GlKeysetPagination);
  const findList = () => wrapper.findByTestId('wiki-pages-list');
  const findEntries = () => wrapper.findAllComponents(WikiPagesListEntry);
  const entrySlugs = () => findEntries().wrappers.map((entry) => entry.props('page').slug);

  describe('while loading', () => {
    beforeEach(() => {
      createComponent();
    });

    it('renders the layout in its loading state', () => {
      expect(findLayout().props()).toMatchObject({ heading: 'Wiki pages', loading: true });
      expect(findEntries()).toHaveLength(0);
    });

    it('queries the first page with the filter and ascending path sort', () => {
      expect(queryHandler).toHaveBeenCalledWith({
        fullPath: 'group/project',
        sort: 'PATH_ASC',
        filter: 'PAGES',
        first: 20,
        after: null,
      });
    });
  });

  describe('when the query succeeds', () => {
    beforeEach(async () => {
      createComponent();
      await resolveQuery(wikiPagesQuery);
    });

    it('ends the loading state of the layout', () => {
      expect(findLayout().props('loading')).toBe(false);
    });

    it('renders the pages as a tree', () => {
      expect(entrySlugs()).toEqual(['alpha', 'docs']);
      expect(findEntries().at(1).props('page')).toEqual({
        slug: 'docs',
        path: '/group/project/-/wikis/docs',
        title: 'docs',
        children: [
          {
            slug: 'docs/setup',
            path: '/group/project/-/wikis/docs/setup',
            title: 'setup',
            children: [],
          },
          {
            slug: 'docs/usage',
            path: '/group/project/-/wikis/docs/usage',
            title: 'usage',
            children: [],
          },
        ],
      });
    });

    it('renders pagination without a previous page', () => {
      expect(findPagination().props()).toMatchObject({
        hasPreviousPage: false,
        hasNextPage: true,
      });
    });

    describe('while the next page is loading', () => {
      beforeEach(async () => {
        findPagination().vm.$emit('next');
        await nextTick();
      });

      it('keeps the current page and pagination rendered', () => {
        expect(findLayout().props('loading')).toBe(false);
        expect(entrySlugs()).toEqual(['alpha', 'docs']);
        expect(findPagination().exists()).toBe(true);
      });

      it('ignores further next clicks', async () => {
        findPagination().vm.$emit('next');
        await nextTick();

        expect(queryHandler).toHaveBeenCalledTimes(2);
        expect(scrollUp).toHaveBeenCalledTimes(1);
      });
    });

    describe('when going to the next page', () => {
      beforeEach(async () => {
        findPagination().vm.$emit('next');
        await nextTick();
        await resolveQuery(wikiPagesQuery);
      });

      it('queries with the end cursor', () => {
        expect(queryHandler).toHaveBeenLastCalledWith(expect.objectContaining({ after: 'MjA=' }));
      });

      it('scrolls to the top of the list', () => {
        expect(scrollUp).toHaveBeenCalledWith(wrapper.element);
      });

      it('renders the next page', () => {
        expect(entrySlugs()).toEqual(['zulu']);
        expect(findPagination().props()).toMatchObject({
          hasPreviousPage: true,
          hasNextPage: false,
        });
      });

      describe('when going back to the previous page', () => {
        beforeEach(async () => {
          findPagination().vm.$emit('prev');
          await nextTick();
          await resolveQuery(wikiPagesQuery);
        });

        it('renders the first page again', () => {
          expect(entrySlugs()).toEqual(['alpha', 'docs']);
          expect(findPagination().props('hasPreviousPage')).toBe(false);
        });

        it('scrolls to the top of the list again', () => {
          expect(scrollUp).toHaveBeenCalledTimes(2);
        });
      });

      describe('when the sort direction changes', () => {
        beforeEach(async () => {
          await wrapper.setProps({ sortDirection: 'desc' });
          await resolveQuery(wikiPagesQuery);
        });

        it('queries the first page again', () => {
          expect(queryHandler).toHaveBeenLastCalledWith(
            expect.objectContaining({ sort: 'PATH_DESC', after: null }),
          );
          expect(findPagination().props('hasPreviousPage')).toBe(false);
        });
      });
    });
  });

  describe('when the next page loads', () => {
    beforeEach(async () => {
      createComponent({ attachTo: document.body });
      await resolveQuery(wikiPagesQuery);
      findPagination().vm.$emit('next');
      await nextTick();
      await resolveQuery(wikiPagesQuery);
      await nextTick();
    });

    it('moves focus to the list', () => {
      expect(document.activeElement).toBe(findList().element);
    });
  });

  describe('when the next page fails to load', () => {
    beforeEach(async () => {
      createComponent({ attachTo: document.body });
      await resolveQuery(wikiPagesQuery);
      findPagination().vm.$emit('next');
      await nextTick();
      await rejectQuery(wikiPagesQuery, new Error('Network error'));
    });

    it('shows an error alert in the layout alerts and keeps the current page', () => {
      expect(wrapper.findByTestId('base-layout-alerts').findComponent(GlAlert).exists()).toBe(true);
      expect(entrySlugs()).toEqual(['alpha', 'docs']);
    });

    it('keeps the pagination of the current page', () => {
      expect(findPagination().props()).toMatchObject({
        hasPreviousPage: false,
        hasNextPage: true,
      });
    });

    describe.each`
      action          | trigger
      ${'Try again'}  | ${() => findAlert().vm.$emit('primaryAction')}
      ${'Next again'} | ${() => findPagination().vm.$emit('next')}
    `('when selecting $action', ({ trigger }) => {
      beforeEach(async () => {
        trigger();
        await nextTick();
        await resolveQuery(wikiPagesQuery);
        await nextTick();
      });

      it('loads the same page again and hides the alert', () => {
        expect(queryHandler).toHaveBeenLastCalledWith(expect.objectContaining({ after: 'MjA=' }));
        expect(findAlert().exists()).toBe(false);
        expect(entrySlugs()).toEqual(['zulu']);
        expect(findPagination().props('hasPreviousPage')).toBe(true);
      });

      it('moves focus to the list', () => {
        expect(document.activeElement).toBe(findList().element);
      });
    });
  });

  describe('with an actions slot', () => {
    beforeEach(() => {
      createComponent({ scopedSlots: { actions: '<button data-testid="custom-action" />' } });
    });

    it('renders the actions in the layout heading', () => {
      expect(
        wrapper.findByTestId('page-heading-actions').find('[data-testid="custom-action"]').exists(),
      ).toBe(true);
    });
  });

  describe('with a row slot', () => {
    beforeEach(async () => {
      createComponent({
        scopedSlots: {
          row: '<li data-testid="custom-row">{{ props.entry.slug }}</li>',
        },
      });
      await resolveQuery(wikiPagesQuery);
    });

    it('renders the slot for each top-level entry instead of the default rows', () => {
      expect(findEntries()).toHaveLength(0);
      expect(wrapper.findAllByTestId('custom-row').wrappers.map((row) => row.text())).toEqual([
        'alpha',
        'docs',
      ]);
    });
  });

  describe('when there are no pages', () => {
    beforeEach(async () => {
      createComponent({ scopedSlots: { empty: '<p data-testid="custom-empty">Empty</p>' } });
      await resolveQuery(wikiPagesQuery, createResponse({ nodes: [] }));
    });

    it('renders the empty slot instead of the list', () => {
      expect(wrapper.findByTestId('custom-empty').exists()).toBe(true);
      expect(wrapper.findByTestId('wiki-pages-list').exists()).toBe(false);
    });
  });

  describe('when sorted in descending order', () => {
    beforeEach(async () => {
      createComponent({ sortDirection: 'desc' });
      await resolveQuery(
        wikiPagesQuery,
        createResponse({
          nodes: [
            createPage('docs/usage', 'usage'),
            createPage('docs/setup', 'setup'),
            createPage('alpha', 'alpha'),
          ],
        }),
      );
    });

    it('queries with the descending path sort', () => {
      expect(queryHandler).toHaveBeenCalledWith(expect.objectContaining({ sort: 'PATH_DESC' }));
    });

    it('renders the tree in the order the server returns', () => {
      expect(entrySlugs()).toEqual(['docs', 'alpha']);
      expect(
        findEntries()
          .at(0)
          .props('page')
          .children.map(({ slug }) => slug),
      ).toEqual(['docs/usage', 'docs/setup']);
    });
  });

  describe('when the server order differs from the natural sort order', () => {
    beforeEach(async () => {
      createComponent();
      await resolveQuery(
        wikiPagesQuery,
        createResponse({
          nodes: [createPage('page-10', 'page 10'), createPage('page-2', 'page 2')],
        }),
      );
    });

    it('keeps the server order', () => {
      expect(entrySlugs()).toEqual(['page-10', 'page-2']);
    });
  });

  describe('when a directory without its own page has a non-ASCII name', () => {
    beforeEach(async () => {
      createComponent();
      await resolveQuery(
        wikiPagesQuery,
        createResponse({ nodes: [createPage('ñandú/setup', 'setup'), createPage('zulu', 'zulu')] }),
      );
    });

    it('builds the directory path from the wiki base path', () => {
      expect(findEntries().at(0).props('page')).toMatchObject({
        slug: 'ñandú',
        path: '/group/project/-/wikis/%C3%B1and%C3%BA',
      });
    });
  });

  describe('when there is only one page of results', () => {
    beforeEach(async () => {
      createComponent();
      await resolveQuery(wikiPagesQuery, secondPageResponse);
    });

    it('does not render pagination', () => {
      expect(findPagination().exists()).toBe(false);
    });
  });

  describe('when the query fails', () => {
    const error = new Error('Network error');

    beforeEach(async () => {
      jest.spyOn(Sentry, 'captureException');
      createComponent({ scopedSlots: { empty: '<p data-testid="custom-empty">Empty</p>' } });
      await rejectQuery(wikiPagesQuery, error);
    });

    it('reports the error to Sentry', () => {
      expect(Sentry.captureException).toHaveBeenCalledWith(
        expect.objectContaining({ message: expect.stringContaining('Network error') }),
      );
    });

    it('shows an error alert with a Try again action', () => {
      expect(findAlert().text()).toBe('Could not load the wiki pages.');
      expect(findAlert().props('primaryButtonText')).toBe('Try again');
      expect(findEntries()).toHaveLength(0);
    });

    it('does not render the empty slot', () => {
      expect(wrapper.findByTestId('custom-empty').exists()).toBe(false);
    });
  });
});
