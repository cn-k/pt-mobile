#!/usr/bin/env bash
# A request nobody answered in time.
cd "$(dirname "$0")"
exec ${RUNNER:-./run.sh} seed:request "$PWD/sql/request-expired.sql" "$PWD/steps/unanswered.yaml"
