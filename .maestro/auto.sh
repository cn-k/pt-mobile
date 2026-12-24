#!/usr/bin/env bash
# Automatic next workout: restarts the test backend so the job does not take 10 minutes.
cd "$(dirname "$0")"
exec ${RUNNER:-./run.sh} "$PWD/steps/auto-setup.yaml" restart-server "$PWD/steps/auto-check.yaml"
