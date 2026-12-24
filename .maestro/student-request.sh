#!/usr/bin/env bash
# The student asks for a lesson.
cd "$(dirname "$0")"
exec ${RUNNER:-./run.sh} seed:pair "$PWD/steps/student-request.yaml"
