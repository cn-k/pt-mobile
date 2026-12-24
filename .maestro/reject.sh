#!/usr/bin/env bash
# Rejecting a lesson request.
cd "$(dirname "$0")"
exec ${RUNNER:-./run.sh} seed:request "$PWD/steps/reject.yaml"
