#!/usr/bin/env bash
# The student's own workout: add, mark done, share with the trainer.
cd "$(dirname "$0")"
exec ${RUNNER:-./run.sh} seed:pair "$PWD/steps/personal.yaml"
