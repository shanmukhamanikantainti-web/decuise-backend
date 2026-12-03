# frozen_string_literal: true

module Gitlab
  module SidekiqMiddleware
    module Throttling
      class PoolVerdict
        STOP = 'stop'
        NORMAL = 'normal'
        NO_SIGNAL = 'no_signal'
        GAUGE_VALUES = { STOP => 1, NORMAL => 0, NO_SIGNAL => -1 }.freeze

        # Three evaluator runs. If the evaluator dies, its verdicts expire and readers see
        # no signal, which can only stop throttling, never start it.
        TTL = 90.seconds

        attr_reader :status, :reason

        class << self
          # @param signal [Gitlab::Database::HealthStatus::Signals::Base]
          # @return [PoolVerdict]
          def from_signal(signal)
            status = case signal
                     when Gitlab::Database::HealthStatus::Signals::Stop then STOP
                     when Gitlab::Database::HealthStatus::Signals::Normal then NORMAL
                     else NO_SIGNAL
                     end

            new(status, signal.reason)
          end

          # @param reason [String]
          # @return [PoolVerdict]
          def no_signal(reason)
            new(NO_SIGNAL, reason)
          end

          # @param connection_name [Symbol, String] load balancer name, for example :main
          # @param pool [String] PgBouncer database name
          # @return [PoolVerdict] no signal when the key is missing, expired or unreadable
          def read(connection_name, pool)
            raw = with_redis { |redis| redis.get(key(connection_name, pool)) }
            data = raw ? Gitlab::Json::SafeParser.parse(raw) : nil

            return no_signal('no verdict stored') unless data.is_a?(Hash) && GAUGE_VALUES.key?(data['status'])

            new(data['status'], data['reason'].to_s)
          rescue JSON::ParserError
            no_signal('stored verdict is unreadable')
          end

          # @param connection_name [Symbol, String]
          # @param pool [String]
          # @param verdict [PoolVerdict]
          # @return [void]
          def write(connection_name, pool, verdict)
            payload = Gitlab::Json.dump({ status: verdict.status, reason: verdict.reason })

            with_redis { |redis| redis.set(key(connection_name, pool), payload, ex: TTL.to_i) }

            nil
          end

          private

          def key(connection_name, pool)
            "gitlab:sidekiq_throttling:pool_verdict:#{connection_name}:#{pool}"
          end

          def with_redis
            Gitlab::Redis::SharedState.with { |redis| yield redis }
          end
        end

        # @param status [String] one of STOP, NORMAL, NO_SIGNAL
        # @param reason [String]
        def initialize(status, reason)
          @status = status
          @reason = reason
        end

        # @return [Boolean]
        def stop?
          status == STOP
        end

        # @return [Integer] 1 for stop, 0 for normal, -1 for no signal
        def gauge_value
          GAUGE_VALUES.fetch(status)
        end
      end
    end
  end
end
