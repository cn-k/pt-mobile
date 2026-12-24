#!/usr/bin/env bash
# Wrong invite code and unreachable server.
cd "$(dirname "$0")"
exec ${RUNNER:-./run.sh} seed:invite "$PWD/steps/errors.yaml" stop-server "$PWD/steps/server-down.yaml"
