#!/usr/bin/env bash
# A full gym class cannot be joined; after a seat opens the member joins and attendance is taken.
cd "$(dirname "$0")"
exec ${RUNNER:-./run.sh} seed:gymfull "$PWD/steps/gym-full.yaml" \
  "$PWD/sql/lesson-in-progress.sql" "$PWD/steps/gym-attendance.yaml"
