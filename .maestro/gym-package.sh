#!/usr/bin/env bash
# The gym sells a package: the manager adds it and records the payment, a finished lesson uses a credit.
# The job that completes ended lessons runs a minute after the server starts, so restart it.
cd "$(dirname "$0")"
exec ${RUNNER:-./run.sh} seed:gympack "$PWD/steps/gym-package.yaml" \
  "$PWD/sql/lesson-over.sql" restart-server "$PWD/steps/gym-package-used.yaml"
