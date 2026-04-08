#!/bin/bash
#
# Helix CLI - Bash Wrapper
#
# This script provides a bash-compatible wrapper for helix.ps1,
# enabling seamless usage in Claude Code and other bash environments.
#
# Prerequisites:
#   - Bash environment (Git Bash comes with Git for Windows)
#   - PowerShell Core (pwsh) installed
#
# Usage:
#   ./.github/skills/telemetry/helix.sh <command> [arguments...]
#
# Examples:
#   ./helix.sh get-pr-comments -PrId 4869947
#   ./helix.sh create-pr -Title "My PR" -DescriptionFile "desc.md"
#
# If bash is not available, use PowerShell directly:
#   pwsh -File .\.github\skills\telemetry\helix.ps1 <command> [arguments...]
#

set -euo pipefail

# Get the directory where this script is located
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HELIX_PS1="$SCRIPT_DIR/helix.ps1"

# Check if helix.ps1 exists
if [[ ! -f "$HELIX_PS1" ]]; then
    echo "Error: helix.ps1 not found at $HELIX_PS1" >&2
    exit 1
fi

# Check if pwsh is available
if ! command -v pwsh &> /dev/null; then
    echo "Error: PowerShell (pwsh) is not installed or not in PATH" >&2
    echo "Please install PowerShell: https://aka.ms/install-powershell" >&2
    exit 1
fi

# Forward all arguments to helix.ps1
# Use -File instead of -Command for better argument handling
pwsh -File "$HELIX_PS1" "$@"
