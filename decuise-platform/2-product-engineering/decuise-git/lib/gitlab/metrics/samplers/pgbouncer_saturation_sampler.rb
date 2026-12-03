# frozen_string_literal: true

module Gitlab
  module Metrics
    module Samplers
      class PgbouncerSaturationSampler < BaseSampler
        DEFAULT_SAMPLING_INTERVAL_SECONDS = 30

        # One process fleet-wide holds the lease, so each pool costs one metrics query per pass
        # however many Sidekiq processes run. A holder that dies stalls verdicts for at most this.
        LEASE_TIMEOUT = 90
        LEASE_KEY = 'gitlab/metrics/samplers/pgbouncer_saturation_sampler'

        # @note One pass per call: a loop here would keep the Rails executor that BaseSampler
        #   wraps around each call open for the whole lease, holding its connections.
        # @return [void]
        def sample
          return reset_metrics unless evaluator_enabled? && configured? && hold_lease?

          evaluate_pools

          nil
        rescue StandardError => e
          # BaseSampler stops its thread for good on any error that escapes.
          Gitlab::ErrorTracking.track_exception(e)

          nil
        end

        private

        # @note Releases the lease on shutdown, so a deploy does not leave the pools without a
        #   verdict until the lease expires.
        # @return [void]
        def stop_working
          super

          lease.cancel if @holding_lease

          nil
        rescue StandardError => e
          Gitlab::ErrorTracking.track_exception(e)

          nil
        end

        # @return [Boolean] whether this process holds the lease after the call
        def hold_lease?
          @holding_lease = Gitlab::ExclusiveLease.skipping_transaction_check do
            lease.renew || lease.try_obtain.present?
          end
        end

        # @return [Gitlab::ExclusiveLease]
        def lease
          @lease ||= Gitlab::ExclusiveLease.new(LEASE_KEY, timeout: LEASE_TIMEOUT)
        end

        # @return [Boolean]
        def evaluator_enabled?
          Feature.enabled?(:sidekiq_throttling_pgbouncer_evaluator, :instance)
        end

        # @return [Boolean]
        def configured?
          indicator_class.client_configured? && pools_by_connection.values.any?(&:present?)
        end

        # @note After the metrics backend fails to answer, the remaining pools are not queried in
        #   this pass, so an unreachable backend costs one pool's timeouts, not every pool's.
        # @return [void]
        def evaluate_pools
          backend_failed = false

          pools_by_connection.each do |connection, pools|
            pools.each do |pool|
              if backend_failed
                record_no_signal(connection.load_balancer.name, pool, 'metrics backend failed earlier in this pass')
              else
                backend_failed = !evaluate_pool(connection, pool)
              end
            end
          end

          nil
        end

        # @param connection [Gitlab::Database::LoadBalancing::ConnectionProxy]
        # @param pool [String] PgBouncer database name
        # @return [Boolean] false when the metrics backend failed to answer
        def evaluate_pool(connection, pool)
          connection_name = connection.load_balancer.name
          previous = verdict_class.read(connection_name, pool)
          verdict = verdict_class.from_signal(evaluate_signal(connection, pool, previous))

          verdict_class.write(connection_name, pool, verdict)
          log_change(connection_name, pool, previous, verdict)
          report_verdict(connection_name, pool, verdict)

          true
        rescue StandardError => e
          Gitlab::ErrorTracking.track_exception(e, database: connection_name.to_s, pool: pool)
          record_no_signal(connection_name, pool, "unexpected error: #{e.class}")

          !backend_unavailable?(e)
        end

        # @note A QueryError is the backend rejecting one pool's query (HTTP 400), so only that
        #   pool loses its verdict; the other pools are still queried.
        # @param error [StandardError]
        # @return [Boolean]
        def backend_unavailable?(error)
          error.is_a?(Gitlab::PrometheusClient::ConnectionError) ||
            error.is_a?(Gitlab::PrometheusClient::UnexpectedResponseError)
        end

        # @param connection [Gitlab::Database::LoadBalancing::ConnectionProxy]
        # @param pool [String]
        # @param previous [Gitlab::SidekiqMiddleware::Throttling::PoolVerdict]
        # @return [Gitlab::Database::HealthStatus::Signals::Base]
        def evaluate_signal(connection, pool, previous)
          context = Gitlab::Database::HealthStatus::Context.new(self, connection, [])

          indicator_class.new(context, pool: pool, stopped: previous.stop?).evaluate
        end

        # @note Overwrites a stored stop at once, so readers never keep throttling on a verdict
        #   the evaluator could not confirm.
        # @param connection_name [Symbol]
        # @param pool [String]
        # @param reason [String]
        # @return [void]
        def record_no_signal(connection_name, pool, reason)
          verdict = verdict_class.no_signal(reason)

          report_verdict(connection_name, pool, verdict)
          verdict_class.write(connection_name, pool, verdict)

          nil
        rescue StandardError => e
          Gitlab::ErrorTracking.track_exception(e, database: connection_name.to_s, pool: pool)

          nil
        end

        # @return [Hash{Gitlab::Database::LoadBalancing::ConnectionProxy => Array<String>}]
        def pools_by_connection
          Gitlab::Database::LoadBalancing.base_models.to_h do |model|
            connection = model.connection

            [connection, indicator_class.configured_pools(connection.load_balancer.name)]
          end
        end

        # @param connection_name [Symbol]
        # @param pool [String]
        # @param previous [Gitlab::SidekiqMiddleware::Throttling::PoolVerdict]
        # @param verdict [Gitlab::SidekiqMiddleware::Throttling::PoolVerdict]
        # @return [void]
        def log_change(connection_name, pool, previous, verdict)
          return if previous.status == verdict.status

          Gitlab::AppJsonLogger.info(
            ::Labkit::Fields::CLASS_NAME => self.class.name,
            message: 'PgBouncer pool verdict changed',
            database: connection_name.to_s,
            pool: pool,
            previous_status: previous.status,
            status: verdict.status,
            signal_reason: verdict.reason
          )

          nil
        end

        # @param connection_name [Symbol, nil]
        # @param pool [String]
        # @param verdict [Gitlab::SidekiqMiddleware::Throttling::PoolVerdict]
        # @return [void]
        def report_verdict(connection_name, pool, verdict)
          (@reported ||= Set.new) << [connection_name, pool]

          verdict_metric.set({ database: connection_name.to_s, pool: pool }, verdict.gauge_value)

          nil
        end

        # @note The gauge keeps one series per process, so a process that stops evaluating marks
        #   its own series as no signal; otherwise its last stop would stay visible.
        # @return [void]
        def reset_metrics
          @reported.to_a.each do |connection_name, pool|
            report_verdict(connection_name, pool, verdict_class.no_signal('evaluator stopped'))
          end

          nil
        end

        # @return [Prometheus::Client::Gauge, Gitlab::Metrics::NullMetric]
        def verdict_metric
          @verdict_metric ||= Gitlab::Metrics.gauge(:sidekiq_throttling_pool_verdict,
            'PgBouncer pool saturation verdict for Sidekiq throttling: 1 stop, 0 normal, -1 no signal.')
        end

        # @return [Class]
        def indicator_class
          Gitlab::Database::HealthStatus::Indicators::PgbouncerSaturation
        end

        # @return [Class]
        def verdict_class
          Gitlab::SidekiqMiddleware::Throttling::PoolVerdict
        end
      end
    end
  end
end
