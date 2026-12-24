#!/usr/bin/env bash
# Weekly lesson series.
cd "$(dirname "$0")"
exec ${RUNNER:-./run.sh} seed:pair "$PWD/steps/series.yaml"
