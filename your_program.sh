#!/bin/sh
#
# Use this script to run your program LOCALLY.
#
# Note: Changing this script WILL NOT affect how CodeCrafters runs your program.
#
# Learn more: https://codecrafters.io/program-interface

set -e # Exit early if any commands fail

# Copied from .codecrafters/run.sh
#
# - Edit this to change how your program runs locally
# - Edit .codecrafters/run.sh to change how your program runs remotely
export OPENROUTER_BASE_URL=http://localhost:11434/v1 
export OPENROUTER_API_KEY=0 
export LOCAL_MODEL=llama3.2:1b
exec bun run "$(dirname "$0")/app/main.ts" "$@"
