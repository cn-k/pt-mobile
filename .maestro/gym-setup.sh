#!/usr/bin/env bash
# The manager opens a second branch and invites a trainer and a member to it.
cd "$(dirname "$0")"
exec ${RUNNER:-./run.sh} seed:gym "$PWD/steps/gym-setup.yaml"
