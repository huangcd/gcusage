"""
Compare Agile (NRT Pulse) vs Fast Pipeline RL24 DAU for the last 12 hours.
Uses direct HTTP API calls (no dora_client dependency).

Usage:
1. Extract credentials via Playwright (see SKILL.md for credential extraction code)
2. Credentials are automatically saved to .env file
3. Run: python comparison.py [options]
"""
import os
import re
import sys
import argparse
import requests
import random
import json
from datetime import datetime, timedelta, timezone
from pathlib import Path

# Templates directory
TEMPLATES_DIR = Path(__file__).parent / 'templates'

# Load .env file from the same directory as this script
ENV_FILE = Path(__file__).parent / '.env'

def load_env_file():
    """Load credentials from .env file if it exists."""
    if ENV_FILE.exists():
        # Use utf-8-sig to handle BOM from PowerShell's Out-File
        with open(ENV_FILE, 'r', encoding='utf-8-sig') as f:
            for line in f:
                line = line.strip()
                if line and not line.startswith('#') and '=' in line:
                    key, value = line.split('=', 1)
                    # Remove quotes if present
                    value = value.strip().strip('"').strip("'")
                    os.environ.setdefault(key.strip(), value)

# Load .env file before reading credentials
load_env_file()

# ========== CREDENTIALS ==========
# Loaded from .env file or environment variables
# Check both naming conventions for flexibility
SESSION_COOKIE = os.environ.get('SESSION_COOKIE', '') or os.environ.get('DORA_SESSION_COOKIE', '')
CSRF_TOKEN = os.environ.get('CSRF_TOKEN', '') or os.environ.get('DORA_CSRF_TOKEN', '')

if not SESSION_COOKIE or not CSRF_TOKEN:
    print(f"Warning: DORA credentials not found. Please run credential extraction first.")
    print(f"Expected .env file at: {ENV_FILE}")

# API Configuration
API_URL = 'https://dora-dashboards.core.microsoft.com/api/v1/sqllab/execute/'
DATABASE_ID = 209  # ClickHouse WW

HEADERS = {
    'Cookie': f'session={SESSION_COOKIE}',
    'X-CSRFToken': CSRF_TOKEN,
    'Content-Type': 'application/json',
    'Referer': 'https://dora-dashboards.core.microsoft.com/dora/sqllab/'
}

def execute_query(sql: str, client_id: str = 'comparison', editor_id: str = None) -> list:
    """Execute a SQL query via DORA HTTP API."""
    # Use random editor_id to avoid "Multiple rows" error
    if editor_id is None:
        editor_id = str(random.randint(10000, 99999))
    
    payload = {
        'client_id': client_id,
        'database_id': DATABASE_ID,
        'json': True,
        'runAsync': False,
        'sql': sql,
        'sql_editor_id': editor_id,
        'tab': 'Comparison',
        'tmp_table_name': '',
        'select_as_cta': False,
        'ctas_method': 'TABLE',
        'queryLimit': 1000,
        'expand_data': True
    }
    
    response = requests.post(API_URL, json=payload, headers=HEADERS)
    
    if response.status_code != 200:
        raise Exception(f"Query failed: {response.status_code} - {response.text[:500]}")
    
    return response.json().get('data', [])


def parse_args():
    """Parse command line arguments."""
    parser = argparse.ArgumentParser(
        description='Compare Agile vs Fast Pipeline RL24 DAU',
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
  python comparison.py --template agent_au --dimension Platform  # Use template
  python comparison.py --template agent_au --dimension Type      # Different dimension
  python comparison.py --nrtscript "..." --fastscript "..."      # Custom queries
  python comparison.py --list-templates                          # List available templates
        """
    )

    # Get current date for queries (UTC)
    now = datetime.now(timezone.utc) - timedelta(hours=12)  # 12 hours ago
    target_date = now.strftime('%Y-%m-%d')

    def non_empty_string(value: str) -> str:
        if not value.strip():
            raise argparse.ArgumentTypeError("String cannot be empty or whitespace.")
        return value

    parser.add_argument('--template', type=str, default=None,
                        help='Template name to use (e.g., agent_au). See --list-templates for available templates.')
    parser.add_argument('--list-templates', action='store_true',
                        help='List all available query templates')
    parser.add_argument('--type', type=str, default='All', choices=['Work', 'Web', 'All'],
                        help='type to filter (Work, Web, All)')
    parser.add_argument('--endpoint', type=str, default='All',
                        help='Endpoint to filter (e.g., Teams, Edge, Excel, Word, Outlook). Use comma for multiple.')
    parser.add_argument('--platform', type=str, default='All',
                        help='Platform to filter (e.g., Desktop, Mobile, Web)')
    parser.add_argument('--os', type=str, default='All',
                        help='OS to filter (e.g., Windows, Mac, iOS, Android)')
    parser.add_argument('--audience', type=str, default='All',
                        help='Audience to filter (e.g., Commercial, CommercialEducation)')
    parser.add_argument('--customer-segment', type=str, default='All',
                        help='Customer segment (e.g., Enterprise, S500)')
    parser.add_argument('--area', type=str, default='All',
                        help='Area/Region to filter')
    parser.add_argument('--msft-tenant', type=str, default='Exclude', choices=['Include', 'Exclude'],
                        help='MSFT tenant inclusion (Include or Exclude)')
    parser.add_argument('--license-model', type=str, default='All',
                        help='License model to filter (e.g., Paid, Free, All)')
    parser.add_argument('--dimension', type=str, default='Type',
                        help='Dimension to validate (e.g., Type, Endpoint, Platform, Operating System, License Model, Audience, Customer Segment, Area)')
    parser.add_argument('--nrtscript', type=str, help='nrt script content (optional if using --template)')
    parser.add_argument('--fastscript', type=str, help='fast pipeline script content (optional if using --template)')
    parser.add_argument('--date', type=str, default=target_date,
                        help='Target date (YYYY-MM-DD), default is today UTC')
    return parser.parse_args()


def load_template(template_name: str) -> dict:
    """Load a query template from the templates directory."""
    template_file = TEMPLATES_DIR / f'{template_name}.json'
    if not template_file.exists():
        available = list_templates()
        raise FileNotFoundError(
            f"Template '{template_name}' not found.\n"
            f"Available templates: {', '.join(available)}\n"
            f"Templates directory: {TEMPLATES_DIR}"
        )
    with open(template_file, 'r', encoding='utf-8') as f:
        return json.load(f)


def list_templates() -> list[str]:
    """List all available template names."""
    if not TEMPLATES_DIR.exists():
        return []
    return [f.stem for f in TEMPLATES_DIR.glob('*.json')]


def print_templates():
    """Print detailed information about all available templates."""
    templates = list_templates()
    if not templates:
        print("No templates found.")
        print(f"Templates directory: {TEMPLATES_DIR}")
        return
    
    print("\n📋 Available Query Templates:\n")
    for name in sorted(templates):
        try:
            template = load_template(name)
            print(f"  📄 {name}")
            print(f"     Name: {template.get('name', 'N/A')}")
            print(f"     Description: {template.get('description', 'N/A')}")
            dims = template.get('dimensions', [])
            print(f"     Dimensions: {', '.join(dims)}")
            print()
        except Exception as e:
            print(f"  ❌ {name} (error: {e})")
    
    print(f"Usage: python comparison.py --template <name> --dimension <dimension>")
    print(f"Example: python comparison.py --template agent_au --dimension Platform")


def sql_escape(value: str) -> str:
    """Escape single quotes for SQL string literals."""
    return value.replace("'", "''")

def build_query(template: str, mapping: dict[str, str]) -> str:
    PLACEHOLDER_RE = re.compile(r"\{\s*([^}]+?)\s*\}")  # matches "{ Key }"
    
    missing = []

    def repl(m: re.Match) -> str:
        key = m.group(1).strip()
        if key not in mapping:
            missing.append(key)
            return m.group(0)
        return sql_escape(mapping[key])

    rendered = PLACEHOLDER_RE.sub(repl, template)

    if missing:
        missing_sorted = sorted(set(missing))
        raise KeyError("Missing placeholder values for: " + ", ".join(missing_sorted))
    return rendered

def run_comparison(mapping: dict[str, str], nrtscript: str, fastscript: str) -> list[dict]:
    """Run comparison for a single set of filters."""
   
    agile_query = build_query(nrtscript, mapping)
    fast_query = build_query(fastscript, mapping)

    
    print("Querying Agile (NRT Pulse)...", end=" ", flush=True)
    try:
        agile_rows = execute_query(agile_query, 'agile')
        agile_data = {}
        for row in agile_rows:
            vals = list(row.values())
            # The common practice is that the first column is timestamp
            ts = vals[0]
            if isinstance(ts, (int, float)):
                ts = datetime.fromtimestamp(ts, timezone.utc).strftime('%Y-%m-%d %H:%M:%S')
            # The common practice is that the second column is metric value
            agile_data[str(ts)] = vals[1]
        print(f"Got {len(agile_data)} hours")
        
    except Exception as e:
        print(f"Error: {e}")
        agile_data = {}
    
    print("Querying Fast Pipeline...", end=" ", flush=True)
    try:
        fast_rows = execute_query(fast_query, 'fast')
        fast_data = {}
        for row in fast_rows:
            vals = list(row.values())
            # The common practice is that the first column is timestamp
            ts = vals[0]
            if isinstance(ts, (int, float)):
                ts = datetime.fromtimestamp(ts, timezone.utc).strftime('%Y-%m-%d %H:%M:%S')
            # The common practice is that the second column is metric value
            fast_data[str(ts)] = vals[1]
        print(f"Got {len(fast_data)} hours")
    except Exception as e:
        print(f"Error: {e}")
        fast_data = {}
    
    # Combine and compare
    all_hours = sorted(set(agile_data.keys()) | set(fast_data.keys()), reverse=True)
    result_rows = []
    
    for hour in all_hours:
        agile_val = agile_data.get(hour, 0)
        fast_val = fast_data.get(hour, 0)
        diff = agile_val - fast_val
        diff_pct = (diff / fast_val * 100) if fast_val else 0
        result_row = {'hour': hour, 'agile': agile_val, 'fast': fast_val, 'diff': diff, 'diff_pct': diff_pct}
        result_rows.append(result_row)
            
    return result_rows


def run_comparison_by_dimension(dimension: str, mapping: dict[str, str], nrtscript: str, fastscript: str) -> list[dict]:
    dim_mapping: dict[str, list[str]] = {
        "Type": ["All", "Work", "Web"],
        "Endpoint": ["All", "CCM", "Edge", "M365 Copilot App", "Outlook", "Teams", "Excel", "Word", "PowerPoint"],
        "Platform": ["All", "Desktop", "Mobile", "Web"],
        "Operating System": ["All", "Windows", "Mac", "iOS", "Android", "ChromeOS"],
        "License Model": ["All", "M365 Copilot License", "M365 License (no Copilot)"],
        "Audience": ["All", "Commercial", "CommercialEducation"],
        "Customer Segment": ["All", "Enterprise", "EDU", "SME&C Corporate", "SME&C SMB"],
        "Area": ["All", "United States", "India", "Greater China"],
    }
    if dimension not in dim_mapping:
        raise ValueError(f"Unsupported dimension: {dimension}, supported: {list(dim_mapping.keys())}")
    # iterate over dimension values, build mapping and run comparison
    all_results = []
    for dim_value in dim_mapping[dimension]:
        mapping[dimension] = dim_value
        print(f"\n=== Comparing Dimension: {dimension} = {dim_value} ===")
        result = run_comparison(mapping, nrtscript, fastscript)
        # for each result row, add dimension info
        for row in result:
            row[dimension] = dim_value
        all_results.extend(result)
    return all_results


# Parse arguments
args = parse_args()

# Handle --list-templates
if args.list_templates:
    print_templates()
    sys.exit(0)

# Load template or use provided scripts
nrtscript = args.nrtscript
fastscript = args.fastscript

if args.template:
    print(f"📄 Loading template: {args.template}")
    template = load_template(args.template)
    try:
        nrtscript = template['nrt_query']
        fastscript = template['fast_query']
    except KeyError as e:
        print(f"❌ Error: Missing required key in template: {e}")
        print("   Template must contain 'nrt_query' and 'fast_query' keys.")
        sys.exit(1)
    print(f"   Name: {template.get('name', 'N/A')}")
    print(f"   Supported dimensions: {', '.join(template.get('dimensions', []))}")

# Validate that we have scripts
if not nrtscript or not fastscript:
    print("❌ Error: Either --template or both --nrtscript and --fastscript are required.")
    print("   Use --list-templates to see available templates.")
    sys.exit(1)

# Build mapping: Dict[str, str] (single scalar per placeholder)
mapping: dict[str, str] = {
        "Date": args.date,
        "Type": args.type,
        "Endpoint": args.endpoint,
        "Platform": args.platform,
        "Operating System": args.os,
        "License Model": args.license_model,
        "Audience": args.audience,
        "Customer Segment": args.customer_segment,
        "Area": args.area,
        "MSFT Tenant": args.msft_tenant,
    }

# Run comparison
result = run_comparison_by_dimension(args.dimension, mapping, nrtscript, fastscript)

# Print final results
print(result)

# Save results to JSON file for visualization (with dimension name in filename)
import json
import glob

# Sanitize dimension name for filename (replace spaces with underscores, lowercase)
dimension_slug = args.dimension.lower().replace(' ', '_')
output_file = Path(__file__).parent / f'comparison_results.{dimension_slug}.json'
with open(output_file, 'w', encoding='utf-8') as f:
    json.dump(result, f, indent=2, default=str)
print(f"\n✅ Results saved to: {output_file}")

# Update manifest.json with all available result files
manifest_file = Path(__file__).parent / 'manifest.json'
result_files = sorted(Path(__file__).parent.glob('comparison_results.*.json'))
manifest = {
    'files': [f.name for f in result_files],
    'updated': datetime.now().isoformat()
}
with open(manifest_file, 'w', encoding='utf-8') as f:
    json.dump(manifest, f, indent=2)
print(f"📋 Manifest updated with {len(manifest['files'])} result file(s)")
print(f"📊 Open visualize.html to see charts, or generate a custom dashboard using LLM")
