#!/usr/bin/env bash
# Ending a relationship.
cd "$(dirname "$0")"
exec ${RUNNER:-./run.sh} seed:lesson "$PWD/steps/end.yaml"
