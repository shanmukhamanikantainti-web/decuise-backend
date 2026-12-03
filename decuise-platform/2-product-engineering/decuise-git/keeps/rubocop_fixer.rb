# frozen_string_literal: true

require 'yaml'
require 'gitlab/housekeeper/gitlab_client'

require_relative 'helpers/rubocop_fixer/file_helper'
require_relative 'helpers/rubocop_fixer/config_helper'
require_relative 'helpers/code_owner_approvers'
require_relative 'helpers/reviewer_roulette'

module Keeps
  class RubocopFixer < ::Gitlab::Housekeeper::Keep
    LIMIT_FIXES = 20
    RUBOCOP_TODO_DIR_PATTERN = ".rubocop_todo/**/*.yml"
    APPROVAL_RULES_ATTEMPTS = 7
    REVIEWERS_DOC_URL = 'https://docs.gitlab.com/development/rubocop_development_guide/#automatically-fixing-rubocop-offenses'

    def recreate_when_closed?
      true
    end

    # @note Sets the fewest code owners who can approve the MR as its reviewers. Leaves the reviewers alone when
    #   the MR has some, or when a person removed them.
    def after_merge_request(change, merge_request)
      return unless change.update_required?(:reviewers) && merge_request['reviewers'].blank?

      reviewers = ::Keeps::Helpers::CodeOwnerApprovers.new(
        code_owner_rules(merge_request),
        available: ->(username) { roulette.reviewer_available?(username) },
        seed: change.identifiers.join
      ).pick
      return if reviewers.empty?

      gitlab_client.update_merge_request_reviewers(
        target_project_id: merge_request['project_id'],
        iid: merge_request['iid'],
        reviewer_ids: reviewers.map { |user| user.fetch('id') }
      )
    end

    def each_identified_change
      each_allowed_rubocop_rule do |rule, rule_file_path, violating_files|
        logger.puts "RubopCop rule #{rule}"

        limited_violating_files = if violating_files.count > LIMIT_FIXES
                                    violating_files.first(LIMIT_FIXES)
                                  else
                                    violating_files
                                  end

        remove_allow_rule = violating_files.count <= LIMIT_FIXES

        change = ::Gitlab::Housekeeper::Change.new
        change.identifiers = [self.class.name, rule]
        change.context = {
          rule: rule,
          rule_file_path: rule_file_path,
          violating_files: limited_violating_files,
          remove_allow_rule: remove_allow_rule
        }
        yield(change)
      end
    end

    def make_change!(change)
      rule = change.context[:rule]
      rule_file_path = change.context[:rule_file_path]
      violating_files = change.context[:violating_files]
      remove_allow_rule = change.context[:remove_allow_rule]

      change.title = "Fix #{violating_files.count} rubocop violations for #{rule}"
      change.labels = %w[backend type::maintenance maintenance::refactor]
      change.description = <<~MARKDOWN
        Fixes the #{violating_files.count} violations for the rubocop rule `#{rule}`
        that were previously excluded in `#{rule_file_path}`.
        The exclusions have now been removed.

        ## Reviewers

        Housekeeper sets as reviewers the fewest available code owners who can approve this MR.
        To pick someone else, change the reviewers, and Housekeeper leaves them alone.
        See the [RuboCop development guide](#{REVIEWERS_DOC_URL}).

        ## Stopping this MR from being recreated

        This MR is regenerated on every run, so closing it will not prevent it from coming back.
        If you find this cop's autocorrect is not safe or not desirable, add `AutoCorrect: false`
        (or `SafeAutoCorrect: false`) under this cop in
        [`.rubocop.yml`](https://gitlab.com/gitlab-org/gitlab/-/blob/master/.rubocop.yml).
        Housekeeper will then stop recreating this MR on the next run.
      MARKDOWN

      if remove_allow_rule
        FileUtils.rm(rule_file_path)
      else
        file_helper.remove_first_exclusions(rule_file_path, violating_files.count)
      end

      unless Gitlab::Housekeeper::Shell.rubocop_autocorrect(violating_files, logger: logger)
        logger.warn "Failed to autocorrect files. Reverting"
        # Ignore when it cannot be automatically fixed. But we need to checkout any files we might have updated.
        ::Gitlab::Housekeeper::Shell.execute('git', 'checkout', rule_file_path, *violating_files)
        return
      end

      change.changed_files = [rule_file_path, *violating_files]
      change
    end

    private

    def config_helper
      @config_helper ||= ::Keeps::Helpers::RubocopFixer::ConfigHelper.new
    end

    def file_helper
      @file_helper ||= ::Keeps::Helpers::RubocopFixer::FileHelper.new
    end

    def roulette
      ::Keeps::Helpers::ReviewerRoulette.instance
    end

    def gitlab_client
      @gitlab_client ||= ::Gitlab::Housekeeper::GitlabClient.new
    end

    # @note GitLab creates code owner rules in a background job after a push, usually within seconds but sometimes
    #   minutes later, so retry with backoff for about a minute. An MR with no matching code owners never gets any,
    #   and the next run tries again.
    def code_owner_rules(merge_request)
      APPROVAL_RULES_ATTEMPTS.times do |attempt|
        sleep(2**(attempt - 1)) if attempt > 0

        state = gitlab_client.approval_state(target_project_id: merge_request['project_id'], iid: merge_request['iid'])
        rules = Array(state['rules']).select { |rule| rule['rule_type'] == 'code_owner' }
        return rules if rules.any?
      end

      []
    end

    def each_allowed_rubocop_rule
      Dir.glob(RUBOCOP_TODO_DIR_PATTERN).each do |file|
        content = File.read(file)
        next unless content.include?('Cop supports --autocorrect')

        data = YAML.safe_load(content)

        # Assume one per file since that's how it is in gitlab-org/gitlab
        next unless data.keys.count == 1

        rule = data.keys[0]
        next unless config_helper.can_autocorrect?(rule)

        violating_files = data[rule]['Exclude']
        next unless violating_files&.count&.positive?

        yield rule, file, violating_files
      end
    end
  end
end
