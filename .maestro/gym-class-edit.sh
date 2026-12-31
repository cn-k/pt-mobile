#!/usr/bin/env bash
# Weekly group class: edit and cancel one week or the following ones.
cd "$(dirname "$0")"
exec ${RUNNER:-./run.sh} seed:gymseries "$PWD/steps/gym-class-edit.yaml"
