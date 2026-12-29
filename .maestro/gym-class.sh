#!/usr/bin/env bash
# A trainer opens a gym class, a member joins, leaves and joins again.
cd "$(dirname "$0")"
exec ${RUNNER:-./run.sh} seed:gymclass "$PWD/steps/gym-class.yaml"
