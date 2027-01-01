#!/usr/bin/env bash
# Runs every scenario (or only the given .yaml / .sh files) on one set of servers.
cd "$(dirname "$0")"
tests=("$@"); [ ${#tests[@]} -eq 0 ] && tests=(packages.sh end.sh invite-link.sh series.sh reject.sh unanswered.sh errors.sh gym-setup.sh gym-class.sh gym-full.sh gym-package.sh gym-class-edit.sh gym-manager-class.sh personal.sh nutrition-handover.sh *.yaml workout.sh auto.sh student.sh)
# shots.yaml makes the store screenshots and needs seed:shots; it is not a test.
[ $# -eq 0 ] && for i in "${!tests[@]}"; do [[ "${tests[$i]}" == shots.yaml ]] && unset "tests[$i]"; done
steps=()
for t in "${tests[@]}"; do
  t="$(basename "$t")"
  steps+=("test:$t")
  if [[ "$t" == *.sh ]]; then
    # The script prints its steps instead of running them.
    while IFS= read -r step; do steps+=("$step"); done < <(RUNNER="printf %s\\n" "./$t")
  else
    steps+=("$PWD/$t")
  fi
done
exec ./run.sh "${steps[@]}"
