#!/usr/bin/env bash
# Package corrections, payment and closing.
cd "$(dirname "$0")"
exec ${RUNNER:-./run.sh} seed:lesson "$PWD/steps/packages.yaml"
