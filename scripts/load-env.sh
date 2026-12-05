# shellcheck shell=bash
# Source the repository's local environment files without echoing any values.
# This file is meant to be sourced, not executed:
#   . ./scripts/load-env.sh
#
# `.env` is for public/non-secret local configuration. `.env.secrets` is for
# credentials and overrides duplicate names in `.env`. Keeping Task's global
# `dotenv:` feature off is deliberate: `task <name> --summary` prints loaded
# environment values, so loading credentials globally turns documentation into
# a secret-disclosure footgun.
#
# BENE_ENV_ROOT exists so tests and subdirectory task commands can identify the
# repository root explicitly. Default to the caller's working directory. Do not
# walk upward: an unrelated parent directory may itself contain a .env file.
if [[ -n "${BENE_ENV_ROOT:-}" ]]; then
  _env_root="$BENE_ENV_ROOT"
else
  _env_root="$PWD"
fi
for _env_file in "$_env_root/.env" "$_env_root/.env.secrets"; do
  if [[ -f "$_env_file" ]]; then
    # Evaluate rather than nested-source the file. Task's embedded shell does
    # not propagate assignments made by a file sourced inside another sourced
    # file back to the caller. This has the same trust boundary as sourcing:
    # local dotenv files are shell input and must never contain untrusted text.
    eval "$(cat "$_env_file")"
    # Task's embedded shell also scopes `set -a` awkwardly, so explicitly
    # export every simple KEY=... name afterwards. Child processes (printenv,
    # node, wrangler, terraform) then see the values in both native shells and
    # Task's shell. Values are never echoed or embedded in this script.
    while IFS= read -r _env_line; do
      case "$_env_line" in
        ''|'#'*) continue ;;
      esac
      _env_key="${_env_line%%=*}"
      [[ "$_env_key" == "$_env_line" ]] && continue
      _env_key="${_env_key#export }"
      case "$_env_key" in
        ''|*[!A-Za-z0-9_]*) continue ;;
      esac
      export "$_env_key"
    done < "$_env_file"
  fi
done
unset _env_line _env_key _env_file _env_root
