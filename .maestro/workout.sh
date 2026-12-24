#!/usr/bin/env bash
# Set entry, progress and the no-show rule: these need a lesson that is running or over.
cd "$(dirname "$0")"
exec ${RUNNER:-./run.sh} "$PWD/program.yaml" "$PWD/sql/lesson-in-progress.sql" "$PWD/steps/log-sets.yaml" \
  "$PWD/sql/lesson-over.sql" "$PWD/steps/no-show.yaml"
