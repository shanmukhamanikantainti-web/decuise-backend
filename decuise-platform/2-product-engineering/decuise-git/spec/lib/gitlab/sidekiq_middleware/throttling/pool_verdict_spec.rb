# frozen_string_literal: true

require 'spec_helper'

RSpec.describe Gitlab::SidekiqMiddleware::Throttling::PoolVerdict, :clean_gitlab_redis_shared_state,
  feature_category: :scalability do
  using RSpec::Parameterized::TableSyntax

  let(:pool) { 'gitlabhq_production_sidekiq_urgent' }
  let(:key) { "gitlab:sidekiq_throttling:pool_verdict:main:#{pool}" }

  describe '.from_signal' do
    where(:signal_class, :status, :gauge_value) do
      Gitlab::Database::HealthStatus::Signals::Stop         | 'stop'      | 1
      Gitlab::Database::HealthStatus::Signals::Normal       | 'normal'    | 0
      Gitlab::Database::HealthStatus::Signals::Unknown      | 'no_signal' | -1
      Gitlab::Database::HealthStatus::Signals::NotAvailable | 'no_signal' | -1
    end

    with_them do
      it 'maps the signal to a verdict' do
        verdict = described_class.from_signal(signal_class.new(described_class, reason: 'a reason'))

        expect(verdict.status).to eq(status)
        expect(verdict.reason).to eq('a reason')
        expect(verdict.gauge_value).to eq(gauge_value)
        expect(verdict.stop?).to eq(status == 'stop')
      end
    end
  end

  describe '.write and .read' do
    it 'stores the verdict with a TTL' do
      described_class.write(:main, pool, described_class.new('stop', 'saturated'))

      verdict = described_class.read(:main, pool)

      expect(verdict.status).to eq('stop')
      expect(verdict.reason).to eq('saturated')
      Gitlab::Redis::SharedState.with { |redis| expect(redis.ttl(key)).to be_within(1).of(90) }
    end

    it 'keeps pools and databases apart' do
      described_class.write(:main, pool, described_class.new('stop', 'saturated'))

      expect(described_class.read(:ci, pool).status).to eq('no_signal')
      expect(described_class.read(:main, 'gitlabhq_production_sidekiq').status).to eq('no_signal')
    end

    it 'reads a missing key as no signal' do
      expect(described_class.read(:main, pool)).to have_attributes(status: 'no_signal', stop?: false)
    end

    where(:raw) do
      ['not json', '[1]', '{"status":"panic"}', '{}']
    end

    with_them do
      it 'reads an unexpected value as no signal' do
        Gitlab::Redis::SharedState.with { |redis| redis.set(key, raw) }

        expect(described_class.read(:main, pool).status).to eq('no_signal')
      end
    end
  end
end
