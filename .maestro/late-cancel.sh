#!/usr/bin/env bash
# A late cancel burns the credit.
cd "$(dirname "$0")"
exec ${RUNNER:-./run.sh} seed:lesson "$PWD/sql/lesson-soon.sql" "$PWD/steps/late-cancel.yaml"
