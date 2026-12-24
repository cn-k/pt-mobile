#!/usr/bin/env bash
# Invite link while signed out.
cd "$(dirname "$0")"
exec ${RUNNER:-./run.sh} seed:invite "$PWD/steps/invite-link.yaml"
