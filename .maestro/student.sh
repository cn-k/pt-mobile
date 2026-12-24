#!/usr/bin/env bash
# The three student scenarios with one server start.
cd "$(dirname "$0")"
exec ${RUNNER:-./run.sh} seed:pair "$PWD/steps/student-request.yaml" \
  seed:lesson "$PWD/sql/lesson-in-progress.sql" "$PWD/steps/student-sets.yaml" \
  seed:lesson "$PWD/sql/lesson-soon.sql" "$PWD/steps/late-cancel.yaml"
