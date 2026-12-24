#!/usr/bin/env bash
# The student logs sets, then loses the permission.
cd "$(dirname "$0")"
exec ${RUNNER:-./run.sh} seed:lesson "$PWD/sql/lesson-in-progress.sql" "$PWD/steps/student-sets.yaml"
