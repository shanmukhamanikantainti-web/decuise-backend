# frozen_string_literal: true

module Layouts
  # The sidebar that Layouts::StaticPanelComponent renders next to its header and content.
  class PanelSidebarComponent < ViewComponent::Base
    # The widths reach the resizer through data attributes, see app/assets/javascripts/panel_sidebar.js
    # Same as $right-sidebar-width in app/assets/stylesheets/framework/variables.scss
    DEFAULT_WIDTH = 290
    MIN_WIDTH = 200
    MAX_WIDTH = 600

    # @param [String] label names the sidebar landmark
    # @param [String] storage_key prefix of the cookies that remember the width and open state
    # @param [Boolean] resizable
    # @param [String] state_class
    def initialize(label:, storage_key: nil, resizable: true, state_class: nil)
      @label = label
      @storage_key = storage_key
      @resizable = resizable
      @state_class = state_class
    end

    renders_one :actions
    renders_one :body

    private

    attr_reader :label, :resizable, :state_class

    def nav_attributes
      {
        class: state_class,
        style: "--panel-sidebar-width: #{width}px",
        'aria-label': label,
        data: { open_storage_key: open_cookie, testid: 'panel-sidebar' }
      }
    end

    def resizer_data
      {
        storage_key: width_cookie,
        width: width,
        default_width: DEFAULT_WIDTH,
        min_width: MIN_WIDTH,
        max_width: MAX_WIDTH
      }
    end

    def open_cookie
      "#{@storage_key}_open" if @storage_key
    end

    def width_cookie
      "#{@storage_key}_width" if @storage_key
    end

    def width
      return DEFAULT_WIDTH unless resizable && width_cookie

      stored_width = Integer(helpers.cookies[width_cookie].to_s, exception: false)
      return DEFAULT_WIDTH unless stored_width

      stored_width.clamp(MIN_WIDTH, MAX_WIDTH)
    end
  end
end
