import { nextTick } from 'vue';
import { shallowMountExtended } from 'helpers/vue_test_utils_helper';
import WikiSidebarHeader from '~/wikis/components/wiki_sidebar_header.vue';

describe('WikiSidebar', () => {
  let wrapper;

  const defaultProps = {};
  const defaultProvide = {
    hasCustomSidebar: false,
  };

  const createComponent = (props = {}, provide = {}) => {
    wrapper = shallowMountExtended(WikiSidebarHeader, {
      propsData: {
        ...defaultProps,
        ...props,
      },
      provide: {
        ...defaultProvide,
        ...provide,
      },
    });
  };

  describe('default rendering', () => {
    beforeEach(() => {
      createComponent();
    });

    it('renders without error', () => {
      expect(wrapper.exists()).toBe(true);
    });

    it('displays the title', () => {
      expect(wrapper.text()).toContain('Wiki Pages');
    });

    it('does not show the pages list toggle', () => {
      expect(wrapper.findByTestId('expand-pages-list').exists()).toBe(false);
    });

    it('does not emit a toggle event when the title is clicked', () => {
      wrapper.findByTestId('wiki-sidebar-title').trigger('click');

      expect(wrapper.emitted('toggle-pages-list')).toBeUndefined();
    });
  });

  describe('custom sidebar', () => {
    describe('default state', () => {
      beforeEach(() => {
        createComponent(
          {},
          {
            hasCustomSidebar: true,
          },
        );
      });

      it('shows the pages list toggle', () => {
        expect(wrapper.findByTestId('expand-pages-list').exists()).toBe(true);
      });

      it('shows the pages list toggle with chevron-right icon', () => {
        expect(wrapper.findComponentByTestId('expand-pages-list').props('icon')).toBe(
          'chevron-right',
        );
      });

      it('emits the toggle event when the pages list toggle is clicked', () => {
        wrapper.findByTestId('expand-pages-list').trigger('click');

        expect(wrapper.emitted('toggle-pages-list')).toHaveLength(1);
      });

      it('emits the toggle event when the title is clicked', () => {
        wrapper.findByTestId('wiki-sidebar-title').trigger('click');

        expect(wrapper.emitted('toggle-pages-list')).toHaveLength(1);
      });
    });

    describe('expanded state', () => {
      beforeEach(async () => {
        createComponent({ pagesListExpanded: true }, { hasCustomSidebar: true });
        await nextTick();
      });

      it('shows the pages list toggle with chevron-down icon', () => {
        expect(wrapper.findComponentByTestId('expand-pages-list').props('icon')).toBe(
          'chevron-down',
        );
      });
    });
  });
});
