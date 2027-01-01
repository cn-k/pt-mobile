#!/usr/bin/env bash
# A target set by an earlier trainer: after a weight change the new trainer, or the student without one, can keep it.
cd "$(dirname "$0")"
exec ${RUNNER:-./run.sh} seed:nutrition "$PWD/steps/nutrition-handover.yaml"
