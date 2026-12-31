#!/usr/bin/env bash
# The manager opens a group class and picks its trainer.
cd "$(dirname "$0")"
exec ${RUNNER:-./run.sh} seed:gymclass "$PWD/steps/gym-manager-class.yaml"
