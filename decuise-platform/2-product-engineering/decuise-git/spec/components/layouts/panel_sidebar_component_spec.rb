# frozen_string_literal: true

require 'spec_helper'

RSpec.describe Layouts::PanelSidebarComponent, feature_category: :design_system do
  using RSpec::Parameterized::TableSyntax

  let(:options) { { label: 'Docs' } }

  def render_sidebar(with_actions: false)
    render_inline(described_class.new(**options)) do |c|
      c.with_body { 'Sidebar content' }
      c.with_actions { 'Sidebar actions' } if with_actions
    end
  end

  it 'renders the sidebar as a nav labeled with the label, in the panel sidebar region' do
    render_sidebar

    expect(page).to have_css('.panel-sidebar > nav.js-panel-sidebar[aria-label="Docs"]')
  end

  it 'requires a label' do
    expect { described_class.new(storage_key: 'docs') }.to raise_error(ArgumentError, /label/)
  end

  it 'renders the body in a scrollable region' do
    render_sidebar

    expect(page).to have_css('.js-panel-sidebar-body.gl-overflow-y-auto', text: 'Sidebar content')
  end

  it 'renders the close button' do
    render_sidebar

    expect(page).to have_css('.js-panel-sidebar .js-panel-sidebar-close[aria-label="Close sidebar"]')
  end

  it 'renders the actions next to the close button' do
    render_sidebar(with_actions: true)

    expect(page).to have_css('.js-panel-sidebar-close + .js-panel-sidebar-actions', text: 'Sidebar actions')
  end

  it 'renders an empty actions region without actions, for Vue pages to fill' do
    render_sidebar

    expect(page).to have_css('.js-panel-sidebar-actions', text: '', exact_text: true)
  end

  context 'with a state class' do
    let(:options) { { label: 'Docs', state_class: 'panel-sidebar-collapsed' } }

    it 'adds it to the nav' do
      render_sidebar

      expect(page).to have_css('nav.js-panel-sidebar.panel-sidebar-collapsed')
    end
  end

  it 'makes the sidebar resizable at the default width' do
    render_sidebar

    expect(page).to have_css('.js-panel-sidebar[style="--panel-sidebar-width: 290px"]')
    expect(page).to have_css(
      '.js-panel-sidebar-resizer[data-width="290"][data-default-width="290"][data-min-width="200"]' \
        '[data-max-width="600"]'
    )
    expect(page).to have_no_css('.js-panel-sidebar-resizer[data-storage-key]')
    expect(page).to have_no_css('.js-panel-sidebar[data-open-storage-key]')
  end

  context 'with a storage key' do
    let(:options) { { label: 'Docs', storage_key: 'docs_sidebar' } }

    it 'passes the cookie names to the toggle and the resizer' do
      render_sidebar

      expect(page).to have_css('.js-panel-sidebar[data-open-storage-key="docs_sidebar_open"]')
      expect(page).to have_css('.js-panel-sidebar-resizer[data-storage-key="docs_sidebar_width"]')
    end

    context 'with a remembered width' do
      where(:cookie, :width) do
        '300' | 300
        '100' | 200
        '900' | 600
        'abc' | 290
      end

      with_them do
        it 'renders the sidebar at the remembered width, within the limits' do
          vc_test_controller.request.cookies['docs_sidebar_width'] = cookie

          render_sidebar

          expect(page).to have_css(".js-panel-sidebar[style=\"--panel-sidebar-width: #{width}px\"]")
          expect(page).to have_css(".js-panel-sidebar-resizer[data-width=\"#{width}\"]")
        end
      end
    end
  end

  context 'when the sidebar is not resizable' do
    let(:options) { { label: 'Docs', storage_key: 'docs_sidebar', resizable: false } }

    it 'renders no resizer, at the default width despite a remembered width' do
      vc_test_controller.request.cookies['docs_sidebar_width'] = '300'

      render_sidebar

      expect(page).to have_css('.js-panel-sidebar[style="--panel-sidebar-width: 290px"]')
      expect(page).to have_no_css('.js-panel-sidebar-resizer')
    end
  end
end
